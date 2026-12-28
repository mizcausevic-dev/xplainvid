#!/usr/bin/env node
// Look at finished release videos the way a careful person would before posting them: right size, right length, a picture
// that changes, a sound that is there and not clipped. Usage: node tools/check-video.mjs <folder> <project.json>
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [dir, file = join(dir || '.', 'project.json')] = process.argv.slice(2);
if (!dir || !existsSync(file)) { console.error('Usage: node tools/check-video.mjs <folder> [project.json]'); process.exit(2); }
const project = JSON.parse(readFileSync(file, 'utf8')), want = project.scenes.reduce((a, s) => a + s.duration, 0), SIZE = { '16x9': [1920, 1080], '9x16': [1080, 1920], '1x1': [1080, 1080] };
const run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1e8 }); return `${r.stdout || ''}${r.stderr || ''}`; };
let bad = 0; const videos = readdirSync(dir).filter((f) => /^video-.*\.mp4$/.test(f));
if (!videos.length) { console.error('No videos found.'); process.exit(1); }
for (const f of videos) {
  const path = join(dir, f), info = JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]) || '{}'), v = info.streams?.find((s) => s.codec_type === 'video'), a = info.streams?.find((s) => s.codec_type === 'audio');
  const [w, h] = SIZE[f.slice(6, -4)] || [], sound = run('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']), tail = sound.slice(sound.lastIndexOf('Summary:'));
  const loud = Number(/I:\s+(-?[\d.]+) LUFS/.exec(tail)?.[1]), peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(tail)?.[1]);
  const looks = new Set(project.scenes.map((s, i) => project.scenes.slice(0, i).reduce((x, y) => x + y.duration, 0) + s.duration * 0.6).map((t) => run('ffmpeg', ['-v', 'error', '-ss', t.toFixed(2), '-i', path, '-frames:v', '1', '-vf', 'scale=64:64', '-f', 'framemd5', '-']).split(',').pop().trim())).size;
  const faults = [!v && 'no picture', !a && 'no sound', v && w && (v.width !== w || v.height !== h) && `size ${v.width}x${v.height}`, !(Math.abs(Number(info.format?.duration) - want) < 0.2) && `length ${info.format?.duration} s, planned ${want} s`, looks < project.scenes.length && `only ${looks} different pictures in ${project.scenes.length} scenes`, !(loud > -30 && loud < -8) && `loudness ${loud} LUFS`, !(peak <= 0) && `peak ${peak} dBFS`].filter(Boolean);
  bad += faults.length; console.log(`${faults.length ? 'FAIL' : 'ok  '} ${f}  ${v?.width}x${v?.height}  ${Number(info.format?.duration).toFixed(2)} s  ${loud} LUFS, peak ${peak} dBFS  ${looks} scenes look different${faults.length ? `  <- ${faults.join('; ')}` : ''}`);
}
process.exit(bad ? 1 : 0);
