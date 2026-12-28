// A narrator for release videos, made with your own ElevenLabs account. Off unless you pass a voice and a key.
//
// Each scene's caption is read aloud, one clip per scene. A scene that is shorter than its line gets longer, so the voice
// is never cut off or sped up. Only the captions are sent, to api.elevenlabs.io and nowhere else. The key is read from the
// environment and sent as a header. It is never printed or written to a file.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIMITS } from '../engine/compose.js';

// Eleven v4 is offered through this endpoint, also for a single speaker: https://elevenlabs.io/docs/overview/models
const API = 'https://api.elevenlabs.io/v1/text-to-dialogue', LEAD = 0.35, TAIL = 0.4, MAX_CHARS = 4000;
// measured: speech is 8 to 12 dB above the music and effects, against 2 to 9 dB with the usual levels
const SPEECH_MIX = { music: 0.4, sfx: 0.4, voice: 1.2 };
export const VOICE_MODEL = 'eleven_v4';
export const isVoiceId = (id) => /^[A-Za-z0-9]{12,40}$/.test(String(id || ''));

/** "XplainVid=Explain Vid, SQL=sequel": how to say names that are spelled in an unusual way. */
export function readSay(text) {
  const pairs = String(text || '').split(/[,\n]/).map((p) => p.trim()).filter(Boolean).map((p) => p.split('=').map((s) => s.trim()));
  if (pairs.length > 40 || pairs.some((p) => p.length !== 2 || !p[0] || !p[1] || p[0].length > 60 || p[1].length > 120)) return null;
  return pairs;
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A caption the way a person would read it out. The caption on the screen stays as it is. */
export function spoken(text, say = []) {
  let s = ` ${String(text || '').replace(/\s+/g, ' ')} `;
  s = s.replace(/\bat (?:https?:\/\/)?(?:www\.)?github\.com(?:\/[^\s,;)]*[^\s,;).])?/gi, 'on GitHub').replace(/(?:https?:\/\/)?(?:www\.)?github\.com(?:\/[^\s,;)]*[^\s,;).])?/gi, 'GitHub');
  s = s.replace(/https?:\/\/(?:www\.)?/gi, '').replace(/\b((?:[a-z0-9-]+\.)+[a-z]{2,})\/[^\s,;)]*[^\s,;).]/gi, '$1');
  for (const [from, to] of say) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(from)}(?![\\p{L}\\p{N}])`, 'giu'), () => to);
  s = s.replace(/(?<![\w.])v(\d+(?:\.\d+)*)/gi, 'version $1').replace(/\bversion version\b/gi, 'version').replace(/\b(\d+):(\d+)\b/g, '$1 by $2').replace(/(\d)x\b/g, '$1 times');
  return s.replace(/[`*_<>[\]{}#|]/g, ' ').replace(/\s+/g, ' ').trim();
}

async function clip(text, { voice, key, seed, fetch, wait }) {
  for (let attempt = 0; ; attempt++) {
    let res = null;
    try {
      res = await fetch(`${API}?output_format=mp3_44100_128`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60_000), headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ inputs: [{ text, voice_id: voice }], model_id: VOICE_MODEL, seed }) });
      if (res.ok) { const bytes = Buffer.from(await res.arrayBuffer()); if (bytes.length > 500) return bytes; throw new Error('ElevenLabs sent back an empty recording.'); }
    } catch (e) { if (attempt || res) throw new Error(res ? e.message : 'ElevenLabs could not be reached.'); }
    // a busy or failing service gets one more try, a refusal does not
    if (res && (attempt || !(res.status === 429 || res.status >= 500))) throw new Error({ 401: 'ElevenLabs refused the key. Check that it is valid and may use text to speech.', 402: 'The ElevenLabs account has no credits left for this.', 404: 'ElevenLabs does not know this voice.', 422: 'ElevenLabs did not accept the voice or the text.' }[res.status] || `ElevenLabs answered with error ${res.status}.`);
    await wait(3000);
  }
}
const ffmpeg = (args) => { const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.error || r.status) throw new Error('ffmpeg could not read the recording.'); return r.stderr; };

/**
 * Record a narration for a validated project and write it to `out` as one WAV that starts with the video.
 * Returns the project with scenes long enough for their lines. Throws, with a plain message, when anything goes wrong.
 */
export async function narrate(project, { voice, key, say = [], out, fetch = globalThis.fetch, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  if (!isVoiceId(voice)) throw new Error('That is not an ElevenLabs voice ID.');
  const lines = project.scenes.map((s) => spoken(s.caption, say)), chars = lines.join('').length;
  if (!chars) throw new Error('No scene has a caption to read.');
  if (chars > MAX_CHARS) throw new Error(`The captions are longer than ${MAX_CHARS} characters.`);
  const dir = mkdtempSync(join(tmpdir(), 'xplainvid-voice-'));
  try {
    const clips = [];
    for (const [i, text] of lines.entries()) {
      if (!text) { clips.push(null); continue; }
      const raw = join(dir, `${i}.mp3`), wav = join(dir, `${i}.wav`); writeFileSync(raw, await clip(text, { voice, key, seed: 1000 + i, fetch, wait }));
      ffmpeg(['-i', raw, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', wav]);
      const m = /time=(\d+):(\d+):([\d.]+)(?![\s\S]*time=)/.exec(ffmpeg(['-i', wav, '-f', 'null', '-'])); if (!m) throw new Error('ffmpeg could not read the recording.');
      clips.push({ wav, length: m[1] * 3600 + m[2] * 60 + Number(m[3]) });
    }
    const scenes = project.scenes.map((s, i) => (clips[i] ? { ...s, duration: Math.max(s.duration, Math.ceil((LEAD + clips[i].length + TAIL) * 10) / 10) } : s));
    if (scenes.some((s) => s.duration > LIMITS.maxDur)) throw new Error(`A line takes longer to read than the ${LIMITS.maxDur} seconds a scene can last.`);
    const inputs = [], parts = []; let at = 0;
    scenes.forEach((s, i) => { if (clips[i]) { parts.push(`[${inputs.length / 2}]adelay=${Math.round((at + LEAD) * 1000)}[c${parts.length}]`); inputs.push('-i', clips[i].wav); } at += s.duration; });
    const mix = parts.length > 1 ? `${parts.map((_, i) => `[c${i}]`).join('')}amix=${parts.length}:normalize=0:duration=longest[all]` : '[c0]anull[all]';
    ffmpeg([...inputs, '-filter_complex', `${parts.join(';')};${mix};[all]loudnorm=I=-16:TP=-2:LRA=11,aresample=48000,apad=whole_len=${Math.round(at * 48000)},atrim=end_sample=${Math.round(at * 48000)}[out]`, '-map', '[out]', '-ac', '1', '-c:a', 'pcm_s16le', out]);
    return { project: { ...project, scenes, audio: { ...project.audio, ...SPEECH_MIX } }, chars, lines };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
