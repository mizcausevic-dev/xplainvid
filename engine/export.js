// XplainVid export: frame-exact, offline MP4 encoding in the browser.
// Every frame is rendered at exactly t = i / fps (never real-time capture), encoded with WebCodecs and muxed
// into MP4 with the vendored mp4-muxer. H.264 is preferred, then VP9, then AV1, with AAC or Opus audio.
// If WebCodecs is missing, it falls back to MediaRecorder WebM (real-time, best effort).

import { Muxer, ArrayBufferTarget, FileSystemWritableFileStreamTarget } from '../vendor/mp4-muxer/mp4-muxer.mjs';

const hasVE = () => typeof globalThis.VideoEncoder === 'function' && typeof globalThis.VideoFrame === 'function';
const hasAE = () => typeof globalThis.AudioEncoder === 'function' && typeof globalThis.AudioData === 'function';
const hasMR = () => typeof globalThis.MediaRecorder === 'function' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;

let probed = null; // filled by probeExport()

/** H.264 codec strings ordered best-first, with a level high enough for the frame size and rate. */
function avcCandidates(width, height, fps) {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16), rate = mbs * fps;
  // level -> [max frame MBs, max MB/s]
  const levels = [['1f', 3600, 108000], ['28', 8192, 245760], ['2a', 8704, 522240], ['32', 22080, 589824], ['33', 36864, 983040], ['34', 36864, 2073600]];
  const ok = levels.filter(([, f, r]) => mbs <= f && rate <= r).map(([l]) => l);
  const lvl = ok[0] || '34';
  const list = [`avc1.6400${lvl}`, `avc1.4d00${lvl}`, `avc1.4200${lvl}`];
  for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f']) if (!list.includes(c)) list.push(c);
  return list;
}
const VIDEO_FALLBACKS = [['vp9', 'vp09.00.10.08'], ['vp9', 'vp09.00.40.08'], ['av1', 'av01.0.08M.08'], ['av1', 'av01.0.12M.08']];

/** Find the best supported video + audio encoder configs for a size/fps. */
export async function pickConfig({ width, height, fps = 30, bitrate, prefer = null } = {}) {
  const br = bitrate || defaultBitrate(width, height, fps);
  let video = null;
  if (hasVE()) {
    const cands = [...avcCandidates(width, height, fps).map((c) => ['avc', c]), ...VIDEO_FALLBACKS];
    const order = prefer ? [...cands.filter(([k]) => k === prefer), ...cands.filter(([k]) => k !== prefer)] : cands;
    for (const [kind, codec] of order) {
      const cfg = { codec, width, height, bitrate: br, framerate: fps, latencyMode: 'quality', hardwareAcceleration: 'no-preference' };
      if (kind === 'avc') cfg.avc = { format: 'avc' };
      try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) { video = { kind, codec, config: s.config || cfg }; break; } } catch { /* try next */ }
    }
  }
  let audio = null;
  if (hasAE()) {
    for (const [kind, codec] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]) {
      const cfg = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 };
      try { const s = await AudioEncoder.isConfigSupported(cfg); if (s.supported) { audio = { kind, codec, config: s.config || cfg }; break; } } catch { /* try next */ }
    }
  }
  return { video, audio, bitrate: br };
}

/** Probe once (async) so exportCapabilities() can answer accurately. Returns the capabilities object. */
export async function probeExport({ width = 1920, height = 1080, fps = 30 } = {}) {
  const c = await pickConfig({ width, height, fps });
  let uhd = false;
  if (hasVE()) { const u = await pickConfig({ width: 3840, height: 2160, fps: 30 }); uhd = !!u.video; }
  probed = { mp4: !!c.video, webm: hasMR() && MediaRecorder.isTypeSupported?.('video/webm'), codec: c.video?.kind || null, codecString: c.video?.codec || null, audio: c.audio?.kind || null, uhd, offline: !!c.video };
  return exportCapabilities();
}

/** { mp4, webm, codec: 'avc'|'vp9'|'av1'|null, audio: 'aac'|'opus'|null, uhd, offline }. Accurate after probeExport(). */
export function exportCapabilities() {
  if (probed) return { ...probed };
  const ve = hasVE(), ae = hasAE();
  return { mp4: ve, webm: hasMR(), codec: ve ? 'avc' : null, audio: ae ? 'aac' : null, uhd: false, offline: ve, probed: false };
}

export function defaultBitrate(width, height, fps) {
  return Math.round(Math.min(60e6, Math.max(1.2e6, width * height * fps * 0.11)));
}

/**
 * Largest estimated file the in-memory path will attempt. That path keeps every encoded chunk and then the whole
 * MP4 in one ArrayBuffer, so peak memory is a multiple of the file size; past this a long 4K or 60 fps render would
 * crash the tab at the very end with nothing saved. Bigger exports must stream to disk (`fileStream`).
 */
export const MAX_IN_MEMORY_BYTES = 1.5e9;

/** Estimated output size in bytes at `bitrate` (default: defaultBitrate for the size) plus 160 kbps audio if `audio`. */
export function estimateExportBytes({ width, height, fps = 30, duration, bitrate, audio = false } = {}) {
  const br = bitrate || defaultBitrate(width, height, fps);
  return Math.round(((br + (audio ? 160000 : 0)) * Math.max(0, Number(duration) || 0)) / 8);
}

function tooLargeError(bytes) {
  const gb = (n) => `${(n / 1e9).toFixed(1)} GB`;
  const e = new Error(`This video would be about ${gb(bytes)}, more than a browser tab can safely hold in memory (${gb(MAX_IN_MEMORY_BYTES)}). Choose a lower resolution or frame rate, or shorten the project`);
  e.name = 'ExportTooLargeError'; e.code = 'too-large'; e.bytes = bytes;
  return e;
}

const abortError = () => new DOMException('Export cancelled', 'AbortError');
const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * Render and encode. `render(t)` draws the frame for time t into `canvas` (it may return a Promise).
 * Pass `fileStream` (a FileSystemWritableFileStream, e.g. from showSaveFilePicker) to stream the MP4 to disk instead
 * of memory; it is closed on success and aborted on failure, and the result then has `blob: null, savedToFile: true`.
 * Without it, exports estimated above MAX_IN_MEMORY_BYTES are refused up front with an ExportTooLargeError.
 * @returns {Promise<{ blob: Blob|null, mime: string, ext: string, codec: string, audioCodec: string|null, frames: number, seconds: number }>}
 */
export async function exportVideo({ render, canvas, duration, fps = 30, audio = null, bitrate, onProgress, signal, prefer = null, forceFallback = false, fileStream = null } = {}) {
  if (typeof render !== 'function' || !canvas) throw new TypeError('exportVideo needs render() and canvas');
  const dur = Math.max(1 / fps, Number(duration) || 0);
  const streaming = !!fileStream && !forceFallback && hasVE();
  const estimate = estimateExportBytes({ width: canvas.width, height: canvas.height, fps, duration: dur, bitrate, audio: !!audio });
  if (!streaming && estimate > MAX_IN_MEMORY_BYTES) throw tooLargeError(estimate);
  if (signal?.aborted) throw abortError();
  if (!forceFallback && hasVE()) {
    const width = canvas.width - (canvas.width % 2), height = canvas.height - (canvas.height % 2);
    const cfg = await pickConfig({ width, height, fps, bitrate, prefer });
    if (cfg.video) return encodeWebCodecs({ render, canvas, width, height, dur, fps, audio, cfg, onProgress, signal, fileStream: streaming ? fileStream : null });
    if (streaming && estimate > MAX_IN_MEMORY_BYTES) throw tooLargeError(estimate); // the WebM fallback cannot stream
  }
  if (hasMR()) return recordRealtime({ render, canvas, dur, fps, audio, bitrate, onProgress, signal });
  throw new Error('This browser cannot encode video. Try a recent Chrome, Edge or Safari.');
}

async function encodeWebCodecs({ render, canvas, width, height, dur, fps, audio, cfg, onProgress, signal, fileStream = null }) {
  const frames = Math.max(1, Math.round(dur * fps));
  const started = performance.now();
  const hasAudio = !!(audio && cfg.audio && audio.length > 0);
  // Streaming writes chunks straight to disk (moov at the end); in-memory puts moov first for instant web playback.
  const target = fileStream ? new FileSystemWritableFileStreamTarget(fileStream) : new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: cfg.video.kind, width, height, frameRate: fps },
    ...(hasAudio ? { audio: { codec: cfg.audio.kind, sampleRate: 48000, numberOfChannels: 2 } } : {}),
    fastStart: fileStream ? false : 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let failure = null;
  const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e; } });
  venc.configure({ ...cfg.video.config, width, height, framerate: fps });
  let aenc = null;
  const closeAll = () => { for (const e of [venc, aenc]) { try { if (e && e.state !== 'closed') e.close(); } catch { /* ignore */ } } };
  const report = (i, phase) => {
    const el = (performance.now() - started) / 1000, p = i / frames;
    onProgress?.(Math.min(1, p * 0.98 + (phase === 'done' ? 0.02 : 0)), { frame: i, frames, phase, elapsed: el, eta: p > 0.01 ? (el / p) * (1 - p) : null, speed: el > 0 ? (i / fps) / el : 0, codec: cfg.video.codec, audioCodec: hasAudio ? cfg.audio.codec : null });
  };
  try {
    // ---- audio first: it is fast and lets the muxer interleave
    if (hasAudio) {
      aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { failure = e; } });
      aenc.configure(cfg.audio.config);
      const buf = await toStereo48k(audio, dur);
      const L = buf.getChannelData(0), R = buf.getChannelData(1), block = 4800;
      for (let off = 0; off < buf.length; off += block) {
        const n = Math.min(block, buf.length - off), data = new Float32Array(n * 2);
        data.set(L.subarray(off, off + n), 0); data.set(R.subarray(off, off + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((off / 48000) * 1e6), data });
        aenc.encode(ad); ad.close();
        if (aenc.encodeQueueSize > 32) await tick();
      }
      await aenc.flush();
    }
    // ---- video: exact frame times, keyframe every 2 s, bounded encoder queue
    const src = (canvas.width === width && canvas.height === height) ? canvas : null;
    const crop = src ? null : (() => { const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height }); return c; })();
    const gop = Math.max(1, Math.round(fps * 2)), frameDur = Math.round(1e6 / fps);
    for (let i = 0; i < frames; i++) {
      if (signal?.aborted) throw abortError();
      if (failure) throw failure;
      await render(i / fps);
      let source = canvas;
      if (crop) { crop.getContext('2d').drawImage(canvas, 0, 0, width, height, 0, 0, width, height); source = crop; }
      const vf = new VideoFrame(source, { timestamp: Math.round((i * 1e6) / fps), duration: frameDur });
      venc.encode(vf, { keyFrame: i % gop === 0 });
      vf.close();
      while (venc.encodeQueueSize > 6) {
        if (signal?.aborted) throw abortError();
        await new Promise((r) => { const done = () => { clearTimeout(to); r(); }; const to = setTimeout(done, 50); venc.addEventListener?.('dequeue', done, { once: true }); });
      }
      if (i % 4 === 0) { report(i + 1, 'video'); await tick(); }
    }
    report(frames, 'finishing');
    await venc.flush();
    if (failure) throw failure;
    muxer.finalize();
    closeAll();
    if (fileStream) await fileStream.close();
    const blob = fileStream ? null : new Blob([target.buffer], { type: 'video/mp4' });
    report(frames, 'done');
    return { blob, savedToFile: !!fileStream, mime: 'video/mp4', ext: 'mp4', codec: cfg.video.codec, audioCodec: hasAudio ? cfg.audio.codec : null, frames, seconds: (performance.now() - started) / 1000, width, height };
  } catch (e) {
    closeAll();
    if (fileStream) { try { await fileStream.abort(); } catch { /* already closed */ } }
    throw e;
  }
}

/** Ensure a 48 kHz stereo AudioBuffer exactly `dur` seconds long (resampled offline if needed). */
async function toStereo48k(buffer, dur) {
  const len = Math.max(1, Math.round(dur * 48000));
  if (buffer.sampleRate === 48000 && buffer.numberOfChannels === 2 && buffer.length === len) return buffer;
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: len, sampleRate: 48000 });
  const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(ctx.destination); s.start(0);
  return ctx.startRendering();
}

/** Real-time fallback (no WebCodecs): plays the timeline into MediaRecorder. Frame timing is best effort. */
async function recordRealtime({ render, canvas, dur, fps, audio, bitrate, onProgress, signal }) {
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('The WebM fallback needs an on-page canvas.');
  const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mime = types.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';
  const stream = canvas.captureStream(0), vtrack = stream.getVideoTracks()[0];
  let actx = null, asrc = null;
  if (audio) {
    actx = new AudioContext({ sampleRate: audio.sampleRate });
    await actx.resume().catch(() => {});
    const dest = actx.createMediaStreamDestination();
    asrc = actx.createBufferSource(); asrc.buffer = audio; asrc.connect(dest);
    for (const t of dest.stream.getAudioTracks()) stream.addTrack(t);
  }
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate || defaultBitrate(canvas.width, canvas.height, fps) });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  const stopped = new Promise((r) => { rec.onstop = r; });
  const frames = Math.max(1, Math.round(dur * fps)), started = performance.now();
  await render(0); vtrack.requestFrame?.();
  rec.start(250);
  asrc?.start();
  const t0 = performance.now();
  let drawn = 0;
  try {
    // Follow the wall clock (drop frames if rendering is slow) so the picture stays in sync with the audio.
    for (;;) {
      if (signal?.aborted) throw abortError();
      const el = (performance.now() - t0) / 1000;
      if (el >= dur) break;
      const t = Math.min(dur, Math.floor(el * fps) / fps);
      await render(t); vtrack.requestFrame?.(); drawn++;
      const p = el / dur;
      if (drawn % 3 === 0) onProgress?.(p * 0.98, { frame: Math.round(t * fps), frames, phase: 'recording', elapsed: (performance.now() - started) / 1000, eta: dur - el, speed: 1, codec: mime, audioCodec: audio ? 'opus' : null });
      const next = t0 + (Math.floor(el * fps) + 1) * 1000 / fps, wait = next - performance.now();
      await new Promise((r) => setTimeout(r, Math.max(0, wait)));
    }
    await render(dur); vtrack.requestFrame?.();
    await new Promise((r) => setTimeout(r, 1000 / fps + 60));
  } finally {
    if (rec.state !== 'inactive') rec.stop();
    try { asrc?.stop(); } catch { /* ignore */ }
    await stopped;
    actx?.close().catch(() => {});
    for (const t of stream.getTracks()) t.stop();
  }
  if (signal?.aborted) throw abortError();
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  onProgress?.(1, { frame: frames, frames, phase: 'done', elapsed: (performance.now() - started) / 1000, eta: 0, speed: 1, codec: mime });
  return { blob, mime: 'video/webm', ext: 'webm', codec: mime, audioCodec: audio ? 'opus' : null, frames: drawn, realtime: true, seconds: (performance.now() - started) / 1000, width: canvas.width, height: canvas.height };
}

/** Save a Blob as a file via a temporary object URL (revoked afterwards). */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = String(filename || 'xplainvid').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 120);
  a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
