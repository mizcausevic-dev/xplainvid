#!/usr/bin/env node
// Measure how long one fixed video takes to render on this machine, so a speed claim always has a machine and a method.
//
//   node tools/benchmark.mjs [--runs 3]
//
// The video is the first sample on the home page (app/samples.js): 1080p, 30 fps, with sound. Every run is a full command
// line render, browser start and MP4 encoding included. Prints every run, the median and a row for BENCHMARK.md.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, platform, release, tmpdir, totalmem } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLES, sampleSeconds } from '../app/samples.js';

const i = process.argv.indexOf('--runs'), runs = i > 0 ? Number(process.argv[i + 1]) : 3;
if (!Number.isInteger(runs) || runs < 1 || runs > 20) { console.error('error: --runs takes a whole number from 1 to 20.'); process.exit(2); }
const dir = mkdtempSync(join(tmpdir(), 'xv-bench-')), video = sampleSeconds(SAMPLES[0]), times = [];
try {
  writeFileSync(join(dir, 'p.json'), JSON.stringify(SAMPLES[0].project));
  for (let n = 1; n <= runs; n++) {
    const t0 = performance.now(), r = spawnSync(process.execPath, [fileURLToPath(new URL('./render.mjs', import.meta.url)), '--project', join(dir, 'p.json'), '--out', join(dir, 'v.mp4')], { encoding: 'utf8' });
    if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
    times.push((performance.now() - t0) / 1000); console.log(`run ${n}: ${times.at(-1).toFixed(1)} s`);
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
const s = [...times].sort((a, b) => a - b), mid = s.length >> 1, median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
console.log(`\n${video} s of 1080p30 video with sound. Median of ${runs}: ${median.toFixed(1)} s (${(video / median).toFixed(2)}x real time).`);
console.log(`\n| ${new Date().toISOString().slice(0, 10)} | ${cpus()[0]?.model.trim() || 'unknown processor'}, ${cpus().length} threads, ${Math.round(totalmem() / 2 ** 30)} GB | ${platform()} ${release()}, Node ${process.versions.node} | command line | ${times.map((x) => x.toFixed(1)).join(', ')} | ${median.toFixed(1)} s |`);
