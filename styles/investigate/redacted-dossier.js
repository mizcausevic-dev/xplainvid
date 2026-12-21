// Redacted Dossier: an open case file on a dark desk under a swinging lamp. A CLASSIFIED stamp slams
// the cover sheet, typed findings clatter onto the report page, black redaction bars wipe across names
// and numbers, a second stamp lands, then one bar lifts away to expose the line that matters.
import { makeStamp, drawStamp, paperSpeckle, flicker, filmDamage, person, mipChain, pickMip } from './_shared.js';

export default {
  id: 'redacted-dossier',
  title: 'Redacted Dossier',
  tagline: 'Typed findings fill a noir case file, redaction bars wipe in, stamps slam, and one bar lifts to expose the key line.',
  tech: '2d',
  duration: 13,
  mood: 'noir',
  poster: 12.2,
  palette: ['#0c0d0f', '#1d1f23', '#d8d0bf', '#101010', '#c8323a'],
  tags: ['investigation', 'classified', 'dossier', 'redacted', 'noir', 'leak', 'documents'],
  bestFor: ['Leaked-document and cover-up stories', 'Declassified history explainers', 'Whistleblower and audit reveals'],
  fields: [
    { key: 'agency', label: 'Agency / header', type: 'text', max: 40 },
    { key: 'fileNo', label: 'File number', type: 'text', max: 16 },
    { key: 'subject', label: 'Subject', type: 'text', max: 32 },
    { key: 'lines', label: 'Findings (typed)', type: 'list', max: 6, maxLen: 64 },
    { key: 'reveal', label: 'Exposed line', type: 'text', max: 44 },
    { key: 'stamp', label: 'Cover stamp', type: 'text', max: 14 },
    { key: 'stamp2', label: 'Second stamp', type: 'text', max: 14 },
    { key: 'accent', label: 'Stamp ink', type: 'color' },
  ],
  defaults: {
    agency: 'Bureau of Internal Review',
    fileNo: 'FILE 0937-K',
    subject: 'Operation Nightglass',
    lines: [
      'Subject was seen at the harbor office on 14 May at 23:40.',
      'Payments were routed through three holding firms.',
      'The only witness withdrew her statement two days later.',
      'An internal memo ordered every copy destroyed.',
      'Auditors flagged 2.3 million in unexplained transfers.',
    ],
    reveal: 'The audit was signed by the director',
    stamp: 'CLASSIFIED',
    stamp2: 'EYES ONLY',
    accent: '#c8323a',
  },
  prompt: 'Make a 13-second Redacted Dossier video for "{subject}" ({fileNo}, {agency}): stamp the cover {stamp}, type the findings with redaction bars, stamp {stamp2}, then lift one bar to expose "{reveal}".',
  sfx: (p) => {
    const n = Math.max(1, (p.lines || []).length), per = Math.min(1.6, Math.max(0.8, 5.4 / n));
    const out = [{ t: 0.2, id: 'click' }, { t: 0.55, id: 'thud' }];
    for (let i = 0; i < (p.lines || []).length; i++) { out.push({ t: 2.1 + i * per, id: 'type' }); out.push({ t: 2.0 + i * per + per * 0.8, id: 'tick' }); }
    const tS2 = Math.max(6, 2 + n * per + 0.3);
    out.push({ t: tS2, id: 'thud' }, { t: 9.6, id: 'riser' }, { t: 10.2, id: 'glitch' }, { t: 10.5, id: 'impact' });
    return out;
  },

  setup({ W, H, portrait, p, lib }) {
    const { ease, seg, clamp, lerp, text, font, rgba, makeCanvas, rng, hashString, wobble, TAU, noise1 } = lib;
    const A = p.accent;
    const INK = '#1a1916', PAPER = '#ddd5c4', BAR = '#0e0e0f';
    const R = 2;
    const body = (p.lines || []).map((s) => String(s ?? '').trim());
    const n = body.length;

    // ---------- page geometry (world units) ----------
    // landscape: open spread (cover left, report right); portrait: one tall page with everything.
    const PW = portrait ? 940 : 780;
    const gap = 26;
    const M = portrait ? 66 : 58; // page margin

    // ---------- typed body layout (mono, char grid) ----------
    const fs = portrait ? 33 : 28, lh = fs * 1.62;
    const probe = makeCanvas(8, 8).getContext('2d');
    probe.font = font(400, fs, 'mono');
    const cw = probe.measureText('M').width;
    const bodyTop = portrait ? 790 : 196;
    const textX = M + fs * 1.6, textW = PW - textX - M;
    const cols = Math.max(8, Math.floor(textW / cw));
    const wrap = (str) => {
      const words = str.split(/\s+/).filter(Boolean), rows = []; let cur = '';
      for (let w of words) {
        while (w.length > cols) { if (cur) { rows.push(cur); cur = ''; } rows.push(w.slice(0, cols)); w = w.slice(cols); }
        if (!w) continue;
        if (!cur) cur = w; else if (cur.length + 1 + w.length <= cols) cur += ' ' + w; else { rows.push(cur); cur = w; }
      }
      if (cur) rows.push(cur);
      return rows.length ? rows : [''];
    };
    // rows: { s, y, line, start(char offset in line) }, redactions per row: [{c0, c1}]
    const per = Math.min(1.6, Math.max(0.8, 5.4 / Math.max(1, n)));
    const t0 = 2.0;
    const tS2 = Math.max(6, t0 + n * per + 0.3);
    const tRev0 = tS2 + 0.5, tLift = Math.max(tRev0 + 1.6, 9.9);
    const maxRows = portrait ? 12 : 12;
    let y = bodyTop, rowCount = 0;
    const lines = body.map((ln, i) => {
      const rows = wrap(ln).slice(0, 3);
      const r = rng(hashString(ln) + i * 17);
      // choose redacted word spans across the whole line (in char offsets of the joined rows)
      const joined = rows.join(' ');
      const words = []; let m; const re = /\S+/g;
      while ((m = re.exec(joined))) words.push([m.index, m.index + m[0].length]);
      const spans = [];
      if (words.length >= 3) {
        const k = words.length >= 7 ? 2 : 1;
        const used = new Set();
        for (let s = 0; s < k; s++) {
          const len = Math.min(words.length - 2, r.int(1, words.length >= 6 ? 3 : 2));
          let st = r.int(1, Math.max(1, words.length - len)), tries = 0;
          while (tries++ < 8 && [...Array(len).keys()].some((q) => used.has(st + q) || used.has(st + q - 1) || used.has(st + q + 1))) st = r.int(1, Math.max(1, words.length - len));
          if ([...Array(len).keys()].some((q) => used.has(st + q))) continue;
          for (let q = 0; q < len; q++) used.add(st + q);
          spans.push([words[st][0], words[Math.min(words.length - 1, st + len - 1)][1]]);
        }
      } else if (words.length === 2) spans.push(words[1]);
      const out = { rows: [], i, start: t0 + i * per, typeDur: per * 0.72 };
      let off = 0;
      rows.forEach((s) => {
        if (rowCount >= maxRows) return;
        const bars = spans.map(([a, b]) => [Math.max(a, off) - off, Math.min(b, off + s.length) - off]).filter(([a, b]) => b > a);
        out.rows.push({ s, y, off, bars });
        off += s.length + 1; y += lh; rowCount++;
      });
      out.total = Math.max(1, joined.length);
      y += lh * 0.32;
      return out;
    });
    const stamp2 = makeStamp(p.stamp2, A, portrait ? 84 : 78, { maxW: PW * 0.6, seed: 47 });
    const revealY = y + lh * 0.45;
    const revealBox = { x: M, y: revealY, w: PW - M * 2, h: portrait ? 190 : 168 };
    const PH = Math.max(portrait ? 1500 : 1040, revealY + revealBox.h + stamp2.h + (portrait ? 70 : 120));
    const cover = portrait ? { x: -PW / 2, y: -PH / 2 } : { x: -PW - gap / 2, y: -PH / 2 };
    const report = portrait ? cover : { x: gap / 2, y: -PH / 2 };

    // ---------- static page art ----------
    const subjectPhoto = (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8d8b86'); gr.addColorStop(1, '#5c5b58');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(20,20,20,0.35)'; g.lineWidth = 1.5;
      for (let k = 1; k < 9; k++) { g.beginPath(); g.moveTo(0, (h * k) / 9); g.lineTo(w * 0.14, (h * k) / 9); g.stroke(); g.beginPath(); g.moveTo(w * 0.86, (h * k) / 9); g.lineTo(w, (h * k) / 9); g.stroke(); }
      const lg = g.createRadialGradient(w * 0.35, h * 0.3, 0, w * 0.5, h * 0.5, w * 0.8);
      lg.addColorStop(0, 'rgba(255,255,255,0.25)'); lg.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
      person(g, w / 2, h * 1.02, h * 0.92, '#1b1c1e');
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(w * 0.44, h * 0.3, w * 0.07, h * 0.09, -0.3, 0, TAU); g.fill();
      const r = rng(5); for (let i = 0; i < (w * h) / 30; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.08)'; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    };
    const pageBase = (g, seed) => {
      g.fillStyle = PAPER; g.fillRect(0, 0, PW, PH);
      paperSpeckle(g, 0, 0, PW, PH, seed, 1.4, '#3d3324');
      // age: darker edges
      const e = g.createRadialGradient(PW / 2, PH / 2, PH * 0.3, PW / 2, PH / 2, PH * 0.78);
      e.addColorStop(0, 'rgba(80,60,30,0)'); e.addColorStop(1, 'rgba(80,60,30,0.28)'); g.fillStyle = e; g.fillRect(0, 0, PW, PH);
      // punch holes
      for (const k of [0.2, 0.5, 0.8]) { g.fillStyle = '#16171a'; g.beginPath(); g.arc(24, PH * k, 10, 0, TAU); g.fill(); }
      // fold crease
      g.fillStyle = 'rgba(60,45,25,0.12)'; g.fillRect(0, PH * 0.48, PW, 2); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, PH * 0.48 + 2, PW, 2);
    };
    const header = (g) => {
      // seal + agency + file number
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(M + 34, 66, 30, 0, TAU); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.arc(M + 34, 66, 22, 0, TAU); g.stroke();
      lib.star(g, M + 34, 66, 12, 5, 5); g.fillStyle = INK; g.fill();
      text(g, p.agency.toUpperCase(), M + 82, 60, { size: portrait ? 26 : 22, weight: 800, color: INK, tracking: 3, maxW: PW - M * 2 - 82 });
      text(g, p.fileNo, M + 82, 92, { size: portrait ? 24 : 20, weight: 700, family: 'mono', color: '#4a4436', maxW: PW - M * 2 - 82 });
      g.fillStyle = INK; g.fillRect(M, 118, PW - M * 2, 4); g.fillRect(M, 127, PW - M * 2, 1.5);
    };
    const pages = (() => {
      const mk = (paint) => { const c = makeCanvas(PW * R, PH * R), g = c.getContext('2d'); g.scale(R, R); paint(g); return c; };
      const coverC = mk((g) => {
        pageBase(g, 11); header(g);
        // subject + photo block
        const subY = portrait ? 170 : 168;
        const photoW = portrait ? 300 : 300, photoH = photoW * 1.22;
        const px = PW - M - photoW, py = subY;
        const subW = (portrait ? px : px) - M - 30;
        const fp = lib.fitParagraph(g, p.subject.toUpperCase(), subW, portrait ? 300 : 260, portrait ? 120 : 104, 30, 400, 'bebas', 0.98, 3);
        fp.lines.forEach((l, i) => text(g, l, M, subY + fp.size * 0.84 + i * fp.lineHeight, { size: fp.size, weight: 400, family: 'bebas', color: INK, maxW: subW, tracking: 1 }));
        // field rows (decorative bars and codes)
        const fy0 = subY + Math.max(fp.lines.length * fp.lineHeight, 120) + 30;
        const r = rng(4);
        for (let k = 0; k < 4; k++) {
          const yy = fy0 + k * 46;
          if (yy > py + photoH - 10) break;
          g.fillStyle = 'rgba(26,25,22,0.75)'; g.fillRect(M, yy, 70, 8);
          g.fillStyle = 'rgba(26,25,22,0.3)'; g.fillRect(M + 84, yy + 14, subW - 84, 1.5);
          if (k % 2 === 0) { g.fillStyle = BAR; g.fillRect(M + 84, yy - 10, (subW - 84) * r.range(0.4, 0.85), 26); }
          else text(g, `${r.int(10, 99)}-${r.int(100, 999)}`, M + 86, yy + 8, { size: 22, weight: 400, family: 'mono', color: '#2b2822' });
        }
        // photo with paper clip + eye bar
        g.save(); g.translate(px + photoW / 2, py + photoH / 2); g.rotate(0.035);
        g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = '#f2efe8'; g.fillRect(-photoW / 2 - 12, -photoH / 2 - 12, photoW + 24, photoH + 24); g.shadowColor = 'transparent';
        g.translate(-photoW / 2, -photoH / 2); subjectPhoto(g, photoW, photoH);
        g.fillStyle = BAR; g.fillRect(photoW * 0.22, photoH * 0.22, photoW * 0.56, photoH * 0.09);
        g.restore();
        g.save(); g.strokeStyle = '#9a9ea4'; g.lineWidth = 5; g.lineCap = 'round';
        const cx = px + photoW * 0.25, cy = py - 22;
        g.beginPath(); g.moveTo(cx, cy + 70); g.lineTo(cx, cy + 6); g.arc(cx + 14, cy + 6, 14, Math.PI, 0); g.lineTo(cx + 28, cy + 90); g.arc(cx + 18, cy + 90, 10, 0, Math.PI); g.lineTo(cx + 8, cy + 20); g.stroke();
        g.restore();
        // lower half: dense typed block of pre-redacted text (texture)
        const by = Math.max(py + photoH + 50, fy0 + 4 * 46 + 20);
        if (!portrait) {
          const r2 = rng(9);
          for (let yy = by; yy < PH - 120; yy += 30) {
            let x = M;
            while (x < PW - M - 40) { const w = r2.range(30, 120); if (x + w > PW - M) break; g.fillStyle = r2() < 0.28 ? BAR : 'rgba(30,28,24,0.42)'; g.fillRect(x, yy, w, r2() < 0.28 ? 20 : 9); x += w + 14; }
          }
          // barcode + page index
          for (let k = 0, x = M; x < M + 260; k++) { const w = 2 + (hashString('b' + k) % 4); g.fillStyle = INK; g.fillRect(x, PH - 88, w, 46); x += w + 2 + (k % 3); }
          text(g, '1 / 2', PW - M, PH - 52, { size: 20, weight: 400, family: 'mono', color: '#4a4436', align: 'right' });
        }
      });
      const reportC = portrait ? coverC : mk((g) => {
        pageBase(g, 23); header(g);
        text(g, '2 / 2', M, PH - 44, { size: 20, weight: 400, family: 'mono', color: '#4a4436' });
      });
      return { coverC, reportC, mips: new Map([[coverC, mipChain(coverC, R)], [reportC, mipChain(reportC, R)]]) };
    })();

    // stamps
    const stamp1 = makeStamp(p.stamp, A, portrait ? 120 : 110, { maxW: PW * 0.8, seed: 31 });
    const has1 = !!String(p.stamp || '').trim(), has2 = !!String(p.stamp2 || '').trim();
    const st1Pos = portrait ? { x: cover.x + PW * 0.5, y: cover.y + 640, r: -0.1 } : { x: cover.x + PW * 0.5, y: cover.y + PH * 0.66, r: -0.2 };
    const st2Pos = { x: report.x + PW - M - stamp2.w / 2 - 10, y: report.y + revealBox.y + revealBox.h + stamp2.h * 0.55, r: portrait ? -0.06 : -0.08 };

    // ---------- camera (world space, origin at spread centre) ----------
    const coverFocus = { x: cover.x + PW * 0.5, y: cover.y + (portrait ? 420 : 360), z: portrait ? 1.06 : 1.45 };
    const overview = { x: 0, y: 0, z: portrait ? Math.min(0.98, (H * 0.88) / PH) : Math.min(1.0, (H * 0.95) / PH, (W * 0.94) / (PW * 2 + gap)) };
    const rowsAll = lines.flatMap((l) => l.rows);
    const midBody = rowsAll.length ? (rowsAll[0].y + rowsAll[rowsAll.length - 1].y) / 2 : bodyTop;
    const reportFocus = { x: report.x + PW / 2, y: report.y + (portrait ? midBody : (bodyTop + revealBox.y) / 2), z: portrait ? 1.08 : 1.12 };
    const revealFocus = portrait
      ? { x: report.x + PW / 2, y: report.y + PH - (H * 0.36) / 1.22, z: 1.22 }
      : { x: report.x + PW / 2, y: report.y + revealBox.y + revealBox.h * 0.5 + stamp2.h * 0.25 - 40, z: 1.6 };
    const keys = [
      { t: 0, ...coverFocus, z: coverFocus.z * 1.08 },
      { t: 1.5, ...coverFocus },
      { t: 2.6, ...overview },
      { t: 3.6, ...overview, z: overview.z * 1.04 },
      { t: tS2 - 0.6, ...reportFocus },
      { t: tLift - 0.6, ...reportFocus, z: reportFocus.z * 1.04 },
      { t: tLift + 0.9, ...revealFocus },
      { t: 13, ...revealFocus, z: revealFocus.z * 1.04 },
    ];
    const cam = (t) => {
      let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
      const f = a === b ? 0 : ease.inOutCubic(clamp((t - a.t) / Math.max(1e-6, b.t - a.t)));
      return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), f)) };
    };

    // rough-edged redaction bar
    const barPath = (g, x, y, w, h, seed) => {
      const r = rng(seed); g.beginPath(); g.moveTo(x, y + r.range(-1, 1));
      const steps = Math.max(2, Math.round(w / 18));
      for (let k = 1; k <= steps; k++) g.lineTo(x + (w * k) / steps, y + r.range(-1.6, 1.2));
      g.lineTo(x + w + r.range(0, 3), y + h * 0.5);
      for (let k = steps; k >= 0; k--) g.lineTo(x + (w * k) / steps, y + h + r.range(-1.2, 1.6));
      g.lineTo(x - r.range(0, 3), y + h * 0.5); g.closePath();
    };

    // desk texture (static)
    const desk = (() => {
      const c = makeCanvas(W / 2, H / 2), g = c.getContext('2d'), w = W / 2, h = H / 2, r = rng(77);
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#191714'); gr.addColorStop(1, '#0d0c0b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 140; k++) { const yy = r() * h; g.strokeStyle = `rgba(${r() < 0.5 ? '60,48,36' : '0,0,0'},${r.range(0.08, 0.25)})`; g.lineWidth = r.range(0.5, 2); g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= w; x += 40) g.lineTo(x, yy + Math.sin(x * 0.01 + k) * 4 + noise1(x * 0.02, k) * 6); g.stroke(); }
      return c;
    })();

    return {
      draw(g, t) {
        const c = cam(t);
        const lampOn = seg(t, 0.12, 0.3);
        const fl = flicker(t, 0.08, 4) * lampOn * (t < 0.5 ? (Math.floor(t * 30) % 3 ? 1 : 0.35) : 1);
        const swing = Math.sin(t * 0.9) * 0.6 + wobble(t, 0.3, 8) * 0.2;
        const shk = lib.shake(t, 0.55, 16, 0.45, 3), shk2 = lib.shake(t, tS2, 8, 0.35, 6), shk3 = lib.shake(t, tLift + 0.2, 6, 0.4, 9);
        const weave = [wobble(t * 7, 1, 1) * 1.2, wobble(t * 7, 1, 2) * 1.2];
        g.fillStyle = '#060607'; g.fillRect(0, 0, W, H);
        g.save();
        g.translate(shk[0] + shk2[0] + shk3[0] + weave[0], shk[1] + shk2[1] + shk3[1] + weave[1]);
        g.drawImage(desk, 0, 0, W, H);
        lib.camera2d(g, W, H, { x: c.x, y: c.y, zoom: c.z, rot: -0.012 });
        // folder under the pages
        g.save(); g.rotate(portrait ? 0.02 : 0.012);
        const fx = portrait ? cover.x - 40 : cover.x - 46, fw = portrait ? PW + 80 : PW * 2 + gap + 92;
        g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 60; g.shadowOffsetY = 26;
        g.fillStyle = '#6e6348'; g.fillRect(fx, -PH / 2 - 34, fw, PH + 68);
        g.shadowColor = 'transparent';
        g.fillStyle = '#7d7153'; g.fillRect(fx + 30, -PH / 2 - 70, 260, 50);
        if (!portrait) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-6, -PH / 2 - 34, 12, PH + 68); }
        g.restore();
        // pages
        const drawPage = (cv, o, rot) => {
          g.save(); g.translate(o.x + PW / 2, o.y + PH / 2); g.rotate(rot);
          g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
          g.drawImage(pickMip(g, pages.mips.get(cv)), -PW / 2, -PH / 2, PW, PH); g.restore();
        };
        if (!portrait) drawPage(pages.coverC, cover, -0.006);
        drawPage(pages.reportC, report, portrait ? 0 : 0.004);

        // typed body on the report page
        g.save(); g.translate(report.x, report.y);
        lines.forEach((L) => {
          const typed = Math.floor(L.total * seg(t, L.start, L.start + L.typeDur));
          if (t < L.start) return;
          // line number in margin
          text(g, String(L.i + 1).padStart(2, '0'), M, L.rows[0]?.y ?? 0, { size: fs * 0.72, weight: 700, family: 'mono', color: '#7a705c' });
          L.rows.forEach((row, ri) => {
            const vis = clamp(typed - row.off, 0, row.s.length);
            if (vis <= 0) return;
            const ink = 0.82 + 0.18 * noise1(L.i * 7 + ri, 3);
            text(g, row.s.slice(0, vis), textX, row.y, { size: fs, weight: 400, family: 'mono', color: rgba(INK, ink) });
            // cursor
            if (vis < row.s.length && t < L.start + L.typeDur) { g.fillStyle = rgba(INK, 0.8); g.fillRect(textX + vis * cw + 2, row.y - fs * 0.8, cw * 0.9, fs * 1.0); }
            row.bars.forEach(([a, b], bi) => {
              const bt = L.start + L.typeDur + 0.08 + bi * 0.12 + ri * 0.05;
              const k = seg(t, bt, bt + 0.24, ease.outCubic);
              if (k <= 0) return;
              const x0 = textX + a * cw - 6, w = (b - a) * cw + 12;
              barPath(g, x0, row.y - fs * 0.86, w * k, fs * 1.12, L.i * 31 + ri * 7 + bi); g.fillStyle = BAR; g.fill();
            });
          });
        });
        // reveal block
        const rb = revealBox, rk = seg(t, tRev0, tRev0 + 0.4, ease.outCubic);
        if (rk > 0) {
          g.save(); g.globalAlpha *= rk;
          g.fillStyle = INK; g.fillRect(rb.x, rb.y, rb.w, 3);
          text(g, '\u00a7', rb.x, rb.y + 52, { size: 40, weight: 700, family: 'mono', color: A });
          g.restore();
          const tx = rb.x + 46, tw = rb.w - 46;
          const fp = lib.fitParagraph(g, p.reveal, tw, rb.h - 40, portrait ? 52 : 46, 18, 700, 'mono', 1.22, 3);
          const ty = rb.y + 28;
          const lift = seg(t, tLift, tLift + 0.7, ease.inOutCubic);
          // highlighted text (under the bar)
          fp.lines.forEach((ln, i) => {
            const yy = ty + fp.size * 0.95 + i * fp.lineHeight;
            g.save(); g.font = font(700, fp.size, 'mono'); const lw = Math.min(tw, g.measureText(ln).width); g.restore();
            const hk = seg(t, tLift + 0.35 + i * 0.12, tLift + 0.75 + i * 0.12, ease.outCubic);
            if (hk > 0) { g.fillStyle = rgba(A, 0.22); g.fillRect(tx - 6, yy - fp.size * 0.86, (lw + 12) * hk, fp.size * 1.15); g.fillStyle = A; g.fillRect(tx - 6, yy + fp.size * 0.26, (lw + 12) * hk, 4); }
            text(g, ln, tx, yy, { size: fp.size, weight: 700, family: 'mono', color: '#16130f', maxW: tw, alpha: rk });
          });
          // covering bar (wipes in, then peels off up and right)
          const cover1 = seg(t, tRev0 + 0.15, tRev0 + 0.6, ease.outCubic);
          if (cover1 > 0 && lift < 1) {
            const bh = fp.lines.length * fp.lineHeight + 16;
            g.save();
            g.translate(tx - 10 + lift * 160, ty + 4 - lift * 260); g.rotate(-lift * 0.35);
            g.globalAlpha *= 1 - seg(lift, 0.55, 1);
            if (lift > 0) { g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 30 * lift; g.shadowOffsetY = 30 * lift; }
            barPath(g, 0, 0, (tw + 20) * cover1, bh, 999); g.fillStyle = BAR; g.fill();
            g.restore();
          }
        }
        g.restore();
        // stamps (world space)
        if (has1) drawStamp(g, stamp1, st1Pos.x, st1Pos.y, st1Pos.r, seg(t, 0.4, 0.58), 0.88);
        if (has2) drawStamp(g, stamp2, st2Pos.x, st2Pos.y, st2Pos.r, seg(t, tS2 - 0.16, tS2), 0.88);
        g.restore();

        // swinging lamp light pool + flicker darkness
        const lx = W * (0.5 + swing * 0.22), ly = H * (portrait ? 0.42 : 0.38);
        const pool = g.createRadialGradient(lx, ly, Math.min(W, H) * 0.1, lx, ly, Math.hypot(W, H) * 0.6);
        pool.addColorStop(0, 'rgba(255,236,200,0.06)'); pool.addColorStop(0.5, 'rgba(10,10,14,0.2)'); pool.addColorStop(1, 'rgba(4,4,6,0.86)');
        g.fillStyle = pool; g.fillRect(0, 0, W, H);
        // cool shadows / warm highlights split-tone
        g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(40,70,90,0.35)'; g.fillRect(0, 0, W, H); g.restore();
        g.fillStyle = `rgba(0,0,0,${clamp(1 - fl, 0, 1)})`; g.fillRect(0, 0, W, H);
        const flash = (t > 0.55 ? 1 - seg(t, 0.55, 0.85) : 0) * 0.5;
        if (flash > 0) { g.fillStyle = `rgba(255,245,230,${flash})`; g.fillRect(0, 0, W, H); }
        filmDamage(g, W, H, t, 1);
        lib.vignette(g, W, H, 0.5);
        lib.grain(g, W, H, t, 0.13);
        // letterbox for landscape, thin frame for portrait
        if (!portrait) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H * 0.045); g.fillRect(0, H * 0.955, W, H * 0.045); }
      },
    };
  },
};
