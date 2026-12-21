// Domino Scale: a chain of dominoes where each one is 1.5x taller than the last. A wide reveal shows the
// whole chain, the camera dives to the tiny first tile, then tracks the toppling wave as it grows. Every fall
// is analytic (per-domino angle from t, no physics state). A HUD counts the size multiplier.
import { balanceWords } from './_shared.js';

export default {
  id: 'domino-scale',
  title: 'Domino Scale',
  tagline: 'Each domino is 1.5x bigger than the last: a tiny flick snowballs into a giant fall while a counter tracks the growth.',
  tech: '3d',
  duration: 14,
  mood: 'uplift',
  poster: 13.2,
  palette: ['#f3e3d3', '#e0785a', '#fbf6ee', '#1d1b22', '#2a9d8f'],
  tags: ['exponential', 'growth', 'compounding', 'physics', 'dominoes', 'chain reaction', '3d', 'math'],
  bestFor: ['Exponential growth explainers', 'Compounding and network-effect stories', 'Small-habit / big-result motivation pieces'],
  three: { shadows: true, exposure: 1.0 },
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'count', label: 'Number of dominoes', type: 'number', min: 6, max: 14 },
    { key: 'startSize', label: 'First domino height (mm)', type: 'number', min: 1, max: 1000 },
    { key: 'finalLine', label: 'Closing line', type: 'text', max: 60 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'Small push. Giant fall.',
    count: 12,
    startSize: 5,
    finalLine: 'Each domino can topple one 1.5x its size.',
    accent: '#2a9d8f',
  },
  prompt: 'Make a 14-second Domino Scale video titled "{title}": {count} dominoes, each 1.5x bigger, starting at {startSize} mm, topple in a growing wave; end on the total multiplier and "{finalLine}".',
  sfx: (p) => {
    const out = [{ t: 0.2, id: 'swell' }, { t: 1.3, id: 'whoosh' }, { t: 2.0, id: 'click' }];
    const n = Math.round(Math.min(14, Math.max(6, Number(p?.count) || 12)));
    const r = Math.sqrt(1.5); let sum = 0; for (let i = 0; i < n - 1; i++) sum += Math.pow(r, i);
    const d0 = (10.4 - 2.0) / sum; let s = 2.0;
    for (let i = 0; i < n - 1; i++) { s += d0 * Math.pow(r, i); out.push({ t: +s.toFixed(2), id: i < n - 2 ? 'tick' : 'thud' }); }
    out.push({ t: 11.6, id: 'impact' }, { t: 12.4, id: 'ding' });
    return out;
  },

  setup({ W, H, portrait, p, lib, safe, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, TAU } = lib;
    const A = p.accent, INK = '#1d1b22', SWEEP = '#e0785a';
    const N = Math.round(clamp(Number(p.count) || 12, 6, 14));
    const S0 = clamp(Number(p.startSize) || 5, 1, 1000);
    const R = 1.5, h0 = 0.05;

    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.55);
    scene.background = new THREE.Color('#ebc3aa');
    const L = kit.studio(scene, { bg: null, floor: false, key: 2.8, fill: 0.55, rim: 1.0, shadowSize: 3, keyPos: [3, 6, 4], warm: '#fff0e2' });
    L.hemi.color.set('#fff6ee'); L.hemi.groundColor.set('#c9826a');
    scene.add(L.key.target);
    const floorMat = kit.matte('#f4dccb', { roughness: 0.8 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    scene.fog = new THREE.Fog('#ebc3aa', 20, 60);
    const camera = kit.makeCamera(W, H, 30);

    // ---------- dominoes ----------
    const pipFace = (a, b) => kit.canvasTexture(128, 256, (g, w, h) => {
      g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a262c'; g.fillRect(14, h / 2 - 3, w - 28, 6);
      lib.circle(g, w / 2, h / 2, 7, '#b9a27a');
      const spots = { 1: [[0.5, 0.5]], 2: [[0.28, 0.28], [0.72, 0.72]], 3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]], 5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]], 6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]] };
      [[a, 0], [b, h / 2]].forEach(([n, y0]) => (spots[n] || []).forEach(([u, v]) => { lib.circle(g, u * w, y0 + v * (h / 2), 11, '#1d1b22'); lib.circle(g, u * w - 3, y0 + v * (h / 2) - 3, 3, 'rgba(255,255,255,.25)'); }));
    });
    const faces = [[6, 3], [5, 2], [4, 4], [1, 6], [3, 5], [2, 1]].map(([a, b]) => pipFace(a, b));
    const edgeMat = kit.plastic('#f6efe4', { roughness: 0.3 });
    const faceMats = faces.map((f) => kit.plastic('#ffffff', { map: f.texture, roughness: 0.28 }));
    const accentEdge = kit.plastic(A, { roughness: 0.3 });
    const D = [];
    let x = 0;
    for (let i = 0; i < N; i++) {
      const h = h0 * Math.pow(R, i), th = h * 0.18, w = h * 0.5, gap = h * 0.6;
      const pivot = new THREE.Group(); pivot.position.set(x + th, 0, 0); scene.add(pivot);
      const fm = faceMats[i % faceMats.length], em = i === N - 1 ? accentEdge : edgeMat;
      const m = kit.mesh(new THREE.BoxGeometry(th, h, w), [fm, fm, em, em, em, em]);
      m.position.set(-th / 2, h / 2, 0); pivot.add(m);
      D.push({ h, th, w, back: x, front: x + th, pivot, mesh: m });
      x += th + gap;
    }
    const chainEnd = D[N - 1].front;
    // contact angle where domino i's top reaches domino i+1, and its resting lean on the fallen neighbour
    const phiC = Math.asin(0.6), rest = (72 * Math.PI) / 180, flat = Math.PI / 2;
    const rr = Math.sqrt(R);
    let sum = 0; for (let i = 0; i < N - 1; i++) sum += Math.pow(rr, i);
    const T0 = 2.0, d0 = (10.4 - T0) / sum;
    D.forEach((d, i) => { d.start = T0 + d0 * (Math.pow(rr, i) - 1) / (rr - 1); d.dur = d0 * Math.pow(rr, i); });
    const last = D[N - 1]; last.dur = Math.max(0.5, d0 * Math.pow(rr, N - 1) * 0.55);
    const endT = last.start + last.dur;
    const angles = (t) => {
      const a = new Array(N).fill(0);
      // last domino falls flat with a small settle
      const lk = seg(t, last.start, last.start + last.dur, ease.inQuad);
      a[N - 1] = flat * lk - (lk >= 1 ? 0.05 * Math.exp(-(t - endT) * 7) * Math.sin((t - endT) * 30) : 0);
      for (let i = N - 2; i >= 0; i--) {
        const d = D[i];
        a[i] = t <= d.start + d.dur ? phiC * ease.inQuad(seg(t, d.start, d.start + d.dur)) : phiC + (rest - phiC) * clamp(a[i + 1] / rest);
      }
      return a;
    };
    // focus = continuous index of the domino currently falling
    const focusAt = (t) => {
      if (t <= T0) return 0;
      for (let i = 0; i < N; i++) { const d = D[i]; if (t < d.start + d.dur) return i + clamp((t - d.start) / d.dur) * (i < N - 1 ? 1 : 0); }
      return N - 1;
    };
    const lerpD = (f, key) => { const i = Math.min(N - 1, Math.floor(f)), j = Math.min(N - 1, i + 1), k = f - i; return lerp(D[i][key], D[j][key], k); };

    // ---------- camera ----------
    const sq = !portrait && W / H < 1.2;   // 1:1 frames the finale like portrait so the number sits below the fallen tile
    const wideH = D[N - 1].h, wideMid = chainEnd * 0.55;
    const wide = portrait
      ? { pos: new THREE.Vector3(wideMid + wideH * 0.4, wideH * 1.5, wideH * 3.6), look: new THREE.Vector3(wideMid + wideH * 0.2, wideH * 0.3, 0) }
      : { pos: new THREE.Vector3(wideMid - wideH * 0.3, wideH * 0.95, wideH * 2.7), look: new THREE.Vector3(wideMid + wideH * 0.25, wideH * 0.28, 0) };
    const span = chainEnd + wideH;
    const endWide = portrait || sq
      ? { pos: new THREE.Vector3(span + wideH * 0.7, wideH * 2.6, wideH * 2.4), look: new THREE.Vector3(span * 0.62, -wideH * 0.8, 0) }
      : { pos: new THREE.Vector3(span + wideH * 1.1, wideH * 1.6, wideH * 2.3), look: new THREE.Vector3(span * 0.5, -wideH * 0.12, -wideH * 0.35) };
    const cp = new THREE.Vector3(), cl = new THREE.Vector3(), tp = new THREE.Vector3(), tl = new THREE.Vector3();
    const track = (f) => {
      const h = h0 * Math.pow(R, f), fx = lerpD(f, 'front');
      const k = portrait ? 1.35 : 1;
      tp.set(fx - h * 1.2 * k, h * 1.0 * k, h * 3.2 * k); tl.set(fx + h * 0.55, h * (portrait ? 0.32 : 0.42), 0);
    };
    const pose = (t) => {
      track(focusAt(t));
      const dive = seg(t, 1.1, 2.0, ease.inOutCubic), out = seg(t, endT - 0.1, endT + 1.3, ease.inOutCubic);
      cp.copy(wide.pos).lerp(tp, dive); cl.copy(wide.look).lerp(tl, dive);
      cp.lerp(endWide.pos, out); cl.lerp(endWide.look, out);
      const sh = lib.shake(t, endT, wideH * 0.02, 0.5, 5);
      camera.position.set(cp.x + sh[0], cp.y + sh[1], cp.z); camera.lookAt(cl);
      const dist = camera.position.distanceTo(cl);
      camera.near = Math.max(0.002, dist * 0.02); camera.far = dist * 40; camera.updateProjectionMatrix();
      scene.fog.near = dist * 1.6; scene.fog.far = dist * 5.5;
      // shadow frustum follows the action
      const sz = Math.max(0.2, dist * 0.7), kc = L.key.shadow.camera;
      kc.left = -sz; kc.right = sz; kc.top = sz; kc.bottom = -sz; kc.near = 0.01; kc.far = sz * 8; kc.updateProjectionMatrix();
      L.key.target.position.copy(cl); L.key.position.set(cl.x + sz * 1.2, sz * 3, cl.z + sz * 1.6);
    };

    // ---------- overlay ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const head = fitParagraph(mg, p.title, portrait ? safe.w : W * 0.5, portrait ? 240 : 190, portrait ? 104 : 96, 28, 900, 'sans', 1.0, 2);
    // re-wrap at the narrowest width that keeps the line count, so no word is left alone on the last line
    if (head.lines.length > 1) { mg.font = lib.font(900, head.size, 'sans'); head.lines = balanceWords(lib, mg, head.lines, portrait ? safe.w : W * 0.5); }
    mg.font = lib.font(900, head.size, 'sans'); const headW = Math.max(0, ...head.lines.map((ln) => mg.measureText(ln).width));
    const PLATE = '#fbf6ee';
    const fin = fitParagraph(mg, p.finalLine, portrait ? safe.w : W * 0.5, portrait ? 130 : 100, portrait ? 44 : 38, 16, 600, 'sans', 1.2, 2);
    const fmtSize = (mm) => (mm >= 1000 ? `${(mm / 1000).toFixed(mm >= 10000 ? 0 : 2)} m` : mm >= 10 ? `${(mm / 10).toFixed(mm >= 100 ? 0 : 1)} cm` : `${mm.toFixed(1)} mm`);
    const mult = (i) => Math.pow(R, i);
    const fmtMult = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(1) : v.toFixed(2).replace(/0$/, ''));

    return {
      scene, camera,
      update(t) {
        const a = angles(t);
        D.forEach((d, i) => { d.pivot.rotation.z = -a[i]; });
        pose(t);
      },
      draw(g, t) {
        const f = focusAt(t), cur = Math.min(N - 1, Math.floor(f + 0.02)), fk = seg(t, endT + 0.3, endT + 1.2, ease.outCubic);
        // ---------- title ----------
        const tk = Math.max(seg(t, 0.05, 0.7, ease.outCubic) * (1 - seg(t, 1.9, 2.4)), fk);
        // soft plate behind the title so it never sits directly on a domino face
        if (tk > 0) {
          const pw = headW + 56, ph = head.lines.length * head.lineHeight + 40;
          g.save(); g.globalAlpha = tk * 0.82; g.shadowColor = 'rgba(90,42,24,.12)'; g.shadowBlur = 30;
          lib.fillRoundRect(g, safe.x - 28, safe.y - 14, pw, ph, 22, PLATE); g.restore();
        }
        head.lines.forEach((ln, i) => {
          const k = clamp(tk * 1.2 - i * 0.2);
          text(g, ln, safe.x, safe.y + head.size * 0.86 + i * head.lineHeight + (1 - k) * 20, { size: head.size, weight: 900, color: INK, tracking: -head.size * 0.035, alpha: k });
        });

        // ---------- HUD: domino index, multiplier, size ----------
        const hk = seg(t, 2.3, 2.9, ease.outCubic) * (1 - fk);
        if (hk > 0) {
          const v = mult(Math.min(f, N - 1)), size = S0 * v;
          const x0 = safe.x, y0 = portrait ? H * 0.66 : safe.y + 24;
          g.save(); g.globalAlpha = hk;
          {
            // solid plate under the HUD: the 3D dominoes can pass behind it in any aspect
            const ms0 = portrait ? 150 : 140;
            g.font = lib.font(900, ms0, 'sans'); const nw = g.measureText(fmtMult(v)).width * 0.97;
            g.font = lib.font(900, ms0 * 0.6, 'sans'); const xw = g.measureText('×').width;
            const pw = Math.max(xw + 6 + nw, portrait ? 300 : 260, portrait ? 330 : 280) + 48, ph = ms0 * 1.2 + (portrait ? 58 : 50) + (portrait ? 60 : 54);
            g.save(); g.shadowColor = 'rgba(90,42,24,.16)'; g.shadowBlur = 30; g.shadowOffsetY = 8;
            lib.fillRoundRect(g, x0 - 24, y0 - (portrait ? 44 : 40), pw, ph, 22, rgba(PLATE, 0.94)); g.restore();
          }
          text(g, `DOMINO ${String(cur + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`, x0, y0, { size: portrait ? 30 : 24, weight: 700, family: 'mono', color: rgba(INK, 0.75), tracking: 3 });
          const ms = portrait ? 150 : 140;
          const w1 = text(g, '×', x0, y0 + ms * 0.95, { size: ms * 0.6, weight: 900, color: A });
          text(g, fmtMult(v), x0 + w1 + 6, y0 + ms * 0.95, { size: ms, weight: 900, color: INK, tracking: -ms * 0.04 });
          lib.fillRoundRect(g, x0, y0 + ms * 1.2, portrait ? 300 : 260, portrait ? 58 : 50, 25, INK);
          text(g, fmtSize(size) + ' tall', x0 + 22, y0 + ms * 1.2 + (portrait ? 29 : 25), { size: portrait ? 30 : 25, weight: 700, family: 'mono', color: '#fbf6ee', baseline: 'middle', maxW: (portrait ? 300 : 260) - 44 });
          g.restore();
        }
        // growth bars (exponential mini-chart)
        const bk = seg(t, 0.4, 1.2, ease.outCubic) * (portrait ? 1 : 1 - fk);
        if (bk > 0) {
          const bw = portrait ? safe.w : W * 0.3, bh = portrait ? 150 : 130, bx0 = portrait ? safe.x : W - safe.x - bw, by0 = portrait ? H * 0.82 : H - safe.y;
          const step = bw / N, bwid = Math.max(4, step * 0.62);
          g.save(); g.globalAlpha = bk;
          for (let i = 0; i < N; i++) {
            const hh = Math.max(3, (bh * mult(i)) / mult(N - 1)) * seg(t, 0.4 + i * 0.05, 1.0 + i * 0.05, ease.outCubic);
            const fallen = t > D[i].start + D[i].dur * 0.5, on = i === cur && t > T0 && fk <= 0;
            lib.fillRoundRect(g, bx0 + i * step, by0 - hh, bwid, hh, Math.min(4, bwid / 2), on ? A : fallen ? INK : rgba(INK, 0.22));
          }
          g.fillStyle = rgba(INK, 0.5); g.fillRect(bx0, by0 + 6, bw - step + bwid, 2);
          text(g, '×1.5 EACH', bx0, by0 + (portrait ? 40 : 34), { size: portrait ? 22 : 18, weight: 700, family: 'mono', color: rgba(INK, 0.6), tracking: 3 });
          g.restore();
        }

        // ---------- finale ----------
        if (fk > 0) {
          const v = mult(N - 1), ms = portrait ? 220 : 210;
          const y0 = portrait ? H * 0.58 : sq ? H * 0.64 : H * 0.62;
          g.save(); g.globalAlpha = fk; g.translate(0, (1 - fk) * 30);
          const vs = `×${fmtMult(v * seg(t, endT + 0.3, endT + 1.4, ease.outCubic) + 1 * (1 - seg(t, endT + 0.3, endT + 1.4)))}`;
          text(g, vs, safe.x, y0, { size: ms, weight: 900, color: INK, tracking: -ms * 0.045 });
          text(g, `${fmtSize(S0)}  →  ${fmtSize(S0 * v)}`, safe.x + 6, y0 + (portrait ? 70 : 62), { size: portrait ? 38 : 32, weight: 700, family: 'mono', color: shade(A, -0.2) });
          fin.lines.forEach((ln, i) => text(g, ln, safe.x + 4, y0 + (portrait ? 140 : 120) + i * fin.lineHeight, { size: fin.size, weight: 600, color: rgba(INK, 0.85) }));
          g.restore();
        }
        lib.vignette(g, W, H, 0.25, '#5a2a18');
        lib.grain(g, W, H, t, 0.04);
      },
    };
  },
};
