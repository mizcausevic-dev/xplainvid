// Isometric Architecture: service blocks (client, API, queue, workers, DB, cache) drop onto a blueprint
// table, pipes connect them, and request packets start flowing. One component overheats into a red
// bottleneck while the backlog grows; then the fix lands (a cache drops in, or workers scale out),
// packets reroute, the node cools to green, and a before/after latency card closes the story.

export default {
  id: 'iso-architecture',
  title: 'Isometric Architecture',
  tagline: 'Isometric service blocks assemble, packets flow through the system, a bottleneck glows red, and the fix lands.',
  tech: '2d',
  duration: 14,
  mood: 'playful',
  palette: ['#eef1f7', '#1d2333', '#6d6bff', '#ffb547', '#2ec4a6', '#ff5a4f'],
  tags: ['architecture', 'system design', 'isometric', 'backend', 'scaling', 'diagram', 'infrastructure'],
  bestFor: ['System design explainers', 'Incident and postmortem summaries', 'Scaling and performance stories'],
  poster: 12.4,
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 36 },
    { key: 'subtitle', label: 'Subtitle', type: 'text', max: 64 },
    { key: 'client', label: 'Client', type: 'text', max: 14 },
    { key: 'api', label: 'API', type: 'text', max: 14 },
    { key: 'queue', label: 'Queue', type: 'text', max: 14 },
    { key: 'workers', label: 'Workers', type: 'text', max: 14 },
    { key: 'db', label: 'Database', type: 'text', max: 14 },
    { key: 'cache', label: 'Cache', type: 'text', max: 14 },
    { key: 'fixMode', label: 'The fix', type: 'select', options: [{ value: 'cache', label: 'DB overloads, a cache drops in' }, { value: 'scale', label: 'Workers overload, they scale out' }] },
    { key: 'problem', label: 'Problem callout', type: 'text', max: 28 },
    { key: 'fix', label: 'Fix callout', type: 'text', max: 32 },
    { key: 'metricLabel', label: 'Metric name', type: 'text', max: 20 },
    { key: 'before', label: 'Before metric', type: 'text', max: 14 },
    { key: 'after', label: 'After metric', type: 'text', max: 14 },
    { key: 'accent', label: 'Packet accent', type: 'color' },
  ],
  defaults: {
    title: 'Anatomy of a slow checkout',
    subtitle: 'Follow one request through the stack, then fix the bottleneck.',
    client: 'Web app',
    api: 'API gateway',
    queue: 'Order queue',
    workers: 'Workers',
    db: 'Orders DB',
    cache: 'Read cache',
    fixMode: 'cache',
    problem: 'DB pinned at 97% CPU',
    fix: 'Cache absorbs 80% of reads',
    metricLabel: 'p95 checkout latency',
    before: '840 ms',
    after: '95 ms',
    accent: '#3a5cff',
  },
  prompt: 'Make a 14-second Isometric Architecture video titled "{title}": {client}, {api}, {queue}, {workers}, {db} and {cache} assemble as isometric blocks, packets flow, the bottleneck shows "{problem}", the fix "{fix}" lands ({fixMode}), and latency drops from {before} to {after}.',
  sfx: () => [{ t: 0.15, id: 'whoosh' }, { t: 0.75, id: 'thud' }, { t: 1.2, id: 'thud' }, { t: 1.65, id: 'thud' }, { t: 2.1, id: 'thud' }, { t: 2.55, id: 'thud' }, { t: 3.6, id: 'click' }, { t: 6.4, id: 'glitch' }, { t: 9.0, id: 'impact' }, { t: 10.2, id: 'ding' }, { t: 10.9, id: 'swell' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fillRoundRect, roundRect, rgba, mixColor, shade, fitText, fitParagraph, TAU } = lib;
    const A = p.accent, INK = '#1d2333', RED = '#ff4b4b', GREEN = '#22c38e';
    const str = (v) => String(v ?? '');
    const mode = p.fixMode === 'scale' ? 'scale' : 'cache';

    // ---------- timeline ----------
    const T = { drop0: 0.3, dropGap: 0.45, pipes: 3.4, flow: 4.2, heat: [6.0, 7.2], problem: 6.6, fix: 9.0, cool: [9.4, 10.6], fixNote: 9.6, metric: 10.6 };

    // ---------- nodes (layout in screen-ish cell units) ----------
    const P = portrait
      ? { client: [-1.7, -2.35], api: [1.7, -2.35], queue: [1.7, 0], workers: [-1.7, 0], db: [-1.7, 2.35], cache: [1.7, 2.35] }
      : { client: [-4.6, 0.5], api: [-2.35, -0.55], queue: [-0.1, 0.5], workers: [2.15, -0.55], db: [4.5, 0.5], cache: [3.0, 1.75] };
    const KIND = {
      client: { col: '#5fb4ff', h: 0.55 }, api: { col: '#6d6bff', h: 0.8 }, queue: { col: '#ffb547', h: 0.42, long: true },
      workers: { col: '#2ec4a6', h: 0.7 }, db: { col: '#ff8a6b', h: 0.95, cyl: true }, cache: { col: '#9ad94a', h: 0.5 },
    };
    const order = ['client', 'api', 'queue', 'workers', 'db', 'cache'];
    const nodes = {};
    order.forEach((k, i) => {
      const fixNode = (mode === 'cache' && k === 'cache');
      nodes[k] = { k, label: str(p[k]), ...KIND[k], sx: P[k][0], sy: P[k][1], drop: fixNode ? T.fix : T.drop0 + i * T.dropGap, fixNode };
    });
    // scale mode: two extra worker replicas drop in at the fix
    const replicas = mode === 'scale'
      ? (portrait ? [[-2.75, -0.8], [-0.65, -0.8]] : [[1.15, -1.75], [3.25, -1.75]]).map(([sx, sy], i) => ({ k: 'workers', ...KIND.workers, sx, sy, drop: T.fix + i * 0.22, replica: true, label: '' }))
      : [];
    const bottleneck = mode === 'cache' ? 'db' : 'workers';

    // text fits
    const mc = lib.makeCanvas(8, 8).getContext('2d');
    // 1:1 stacks like portrait: full-width title row, then the latency card, then the diagram
    const square = !portrait && W / H < 1.2, stacked = portrait || square;
    const titleFit = fitParagraph(mc, str(p.title), stacked ? safe.w : safe.w - 700, portrait ? 180 : 150, portrait ? 80 : square ? 72 : 74, 28, 800, 'round', 1.05, square ? 1 : 2);
    const subFit = fitParagraph(mc, str(p.subtitle), stacked ? safe.w : safe.w - 700, stacked ? 84 : 50, portrait ? 34 : 30, 16, 600, 'round', 1.2, stacked ? 2 : 1);
    const headH = titleFit.lines.length * titleFit.lineHeight + 12 + subFit.lines.length * subFit.lineHeight + (portrait ? 80 : square ? 30 : 46);
    const MC = portrait ? { x: safe.x, y: safe.y + safe.h - 210, w: safe.w, h: 210 }
      : square ? { x: safe.x, y: safe.y + headH, w: safe.w, h: 150 }
        : { x: safe.x + safe.w - 640, y: safe.y - 6, w: 640, h: 168 };
    // ---------- fit the diagram into its area ----------
    const area = portrait
      ? { x: safe.x, y: safe.y + headH, w: safe.w, h: safe.h - headH - 240 }
      : square ? { x: safe.x, y: MC.y + MC.h + 24, w: safe.w, h: safe.y + safe.h - (MC.y + MC.h + 24) }
        : { x: safe.x, y: safe.y + Math.max(190, headH), w: safe.w, h: safe.h - Math.max(190, headH) - 10 };
    const all = [...order.map((k) => nodes[k]), ...replicas];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    all.forEach((n) => { x0 = Math.min(x0, n.sx - 1.05); x1 = Math.max(x1, n.sx + 1.05); y0 = Math.min(y0, n.sy - 1.62); y1 = Math.max(y1, n.sy + (n.k === 'cache' ? 1.2 : 0.6)); });
    // the CPU gauge sits right of the bottleneck node: make room for it when it would leave the area
    const gaugeR = portrait ? 46 : 40, gaugeOff = portrait ? 70 : 64;
    const bnNode = nodes[mode === 'cache' ? 'db' : 'workers'];
    const fitU = () => Math.min(area.w / (x1 - x0), area.h / (y1 - y0), 190);
    let u = fitU();
    for (let it = 0; it < 4; it++) {
      const need = bnNode.sx + 0.78 + (gaugeOff + gaugeR + 14) / u;
      if (need <= x1 + 1e-6) break;
      x1 = need; u = fitU();
    }
    // falling blocks are clipped at the bottom of the title block so they never drop through the copy
    const headBottom = safe.y + titleFit.lines.length * titleFit.lineHeight + 12 + subFit.lines.length * subFit.lineHeight + 10;
    let camZ = 1, camC = [W / 2, H / 2];
    const ox = area.x + area.w / 2 - ((x0 + x1) / 2) * u, oy = area.y + area.h / 2 - ((y0 + y1) / 2) * u;
    const S = (sx, sy) => [ox + sx * u, oy + sy * u];
    const hw = 0.78 * u, hh = 0.39 * u; // iso footprint half extents
    // grid coordinates (x = gx - gy, y = (gx + gy) / 2 in cell units) for L-shaped iso pipes
    const toGrid = (sx, sy) => [sy + sx / 2, sy - sx / 2];
    const fromGrid = (gx, gy) => [gx - gy, (gx + gy) / 2];
    const pipePts = (a, b) => {
      const [ga, gb] = [toGrid(a.sx, a.sy), toGrid(b.sx, b.sy)];
      const c = fromGrid(gb[0], ga[1]);
      return [S(a.sx, a.sy), S(c[0], c[1]), S(b.sx, b.sy)];
    };

    // edges + routes
    const E = (a, b) => ({ a: nodes[a], b: nodes[b], pts: pipePts(nodes[a], nodes[b]) });
    const edges = [E('client', 'api'), E('api', 'queue'), E('queue', 'workers'), E('workers', 'db'), E('workers', 'cache'), E('cache', 'db')];
    edges.forEach((e) => { e.len = 0; for (let i = 1; i < e.pts.length; i++) e.len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]); });
    const edgeVisible = (e, t) => {
      if (e.b.fixNode || e.a.fixNode) return seg(t, T.fix + 0.35, T.fix + 0.9, ease.inOutCubic);
      const i = edges.indexOf(e);
      return seg(t, T.pipes + i * 0.12, T.pipes + i * 0.12 + 0.5, ease.inOutCubic);
    };
    const ptOn = (pts, f) => {
      let tot = 0; const L = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
      let r = clamp(f) * tot;
      for (let i = 1; i < pts.length; i++) { if (r <= L[i - 1]) { const k = L[i - 1] ? r / L[i - 1] : 0; return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; } r -= L[i - 1]; }
      return pts[pts.length - 1];
    };

    // ---------- packets: analytic schedule per spawn ----------
    const SPAWN = 0.3, hop = 0.55;
    const heatK = (t) => seg(t, T.heat[0], T.heat[1], ease.inOutSine) * (1 - seg(t, T.cool[0], T.cool[1], ease.inOutSine));
    const packetPlan = (t0, idx) => {
      // returns [{edge, start, end}] hops; slow hops near the bottleneck while it is hot
      const viaCache = (mode === 'cache' && t0 > T.fix + 0.4) || (mode === 'scale');
      const hitsCache = viaCache && (mode === 'scale' ? idx % 2 === 0 : idx % 5 !== 0);
      const route = ['client>api', 'api>queue', 'queue>workers'];
      if (viaCache) { route.push('workers>cache'); if (!hitsCache) route.push('cache>db'); } else route.push('workers>db');
      const plan = []; let tt = t0;
      for (const r of route) {
        const [a, b] = r.split('>');
        const e = edges.find((x) => x.a.k === a && x.b.k === b);
        let d = hop * (0.6 + e.len / (u * 3.2));
        const into = b === bottleneck ? heatK(tt) : 0;
        d *= 1 + into * 3.2;
        plan.push({ e, s: tt, d }); tt += d + (b === 'queue' ? 0.1 + heatK(tt) * (mode === 'scale' ? 1.2 : 0.4) : 0.06);
      }
      return plan;
    };
    const packets = [];
    for (let t0 = T.flow, i = 0; t0 < 14; t0 += SPAWN, i++) packets.push({ t0, i, plan: packetPlan(t0, i), hue: i % 7 === 3 });

    const labelS = portrait ? 34 : 30;

    // ---------- painters ----------
    const isoBox = (g, x, y, h, col, opts = {}) => {
      const top = shade(col, 0.28), left = col, right = shade(col, -0.18);
      const w2 = hw * (opts.long ? 1.15 : 1), h2 = hh * (opts.long ? 1.15 : 1);
      // left face
      g.beginPath(); g.moveTo(x - w2, y - h); g.lineTo(x, y - h + h2); g.lineTo(x, y + h2); g.lineTo(x - w2, y); g.closePath(); g.fillStyle = left; g.fill();
      // right face
      g.beginPath(); g.moveTo(x, y - h + h2); g.lineTo(x + w2, y - h); g.lineTo(x + w2, y); g.lineTo(x, y + h2); g.closePath(); g.fillStyle = right; g.fill();
      // top face
      g.beginPath(); g.moveTo(x, y - h - h2); g.lineTo(x + w2, y - h); g.lineTo(x, y - h + h2); g.lineTo(x - w2, y - h); g.closePath();
      const tg = g.createLinearGradient(x - w2, y - h, x + w2, y - h); tg.addColorStop(0, shade(top, 0.12)); tg.addColorStop(1, top);
      g.fillStyle = tg; g.fill();
      // crisp edges
      g.strokeStyle = rgba('#ffffff', 0.55); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x - w2, y - h); g.lineTo(x, y - h + h2); g.lineTo(x + w2, y - h); g.moveTo(x, y - h + h2); g.lineTo(x, y + h2); g.stroke();
      g.strokeStyle = rgba(INK, 0.22); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y - h - h2); g.lineTo(x + w2, y - h); g.lineTo(x + w2, y); g.lineTo(x, y + h2); g.lineTo(x - w2, y); g.lineTo(x - w2, y - h); g.closePath(); g.stroke();
      return { w2, h2 };
    };
    const onTop = (g, x, y, h, w2, h2, fn) => { g.save(); g.translate(x, y - h); g.transform(w2, h2, -w2, h2, 0, 0); fn(g); g.restore(); };
    const cylinder = (g, x, y, h, col) => {
      const rx = hw * 0.92, ry = hh * 0.92;
      const body = g.createLinearGradient(x - rx, 0, x + rx, 0); body.addColorStop(0, shade(col, 0.05)); body.addColorStop(0.55, col); body.addColorStop(1, shade(col, -0.25));
      g.beginPath(); g.moveTo(x - rx, y - h); g.lineTo(x - rx, y); g.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); g.lineTo(x + rx, y - h); g.closePath(); g.fillStyle = body; g.fill();
      // disk bands
      for (let k = 1; k <= 2; k++) { g.beginPath(); g.ellipse(x, y - (h * k) / 3, rx, ry, 0, 0, Math.PI); g.strokeStyle = rgba('#ffffff', 0.45); g.lineWidth = 2; g.stroke(); }
      g.beginPath(); g.ellipse(x, y - h, rx, ry, 0, 0, TAU); g.fillStyle = shade(col, 0.3); g.fill();
      g.strokeStyle = rgba(INK, 0.22); g.lineWidth = 1.2; g.stroke();
      g.beginPath(); g.ellipse(x, y - h, rx * 0.55, ry * 0.55, 0, 0, TAU); g.strokeStyle = rgba('#ffffff', 0.5); g.lineWidth = 2; g.stroke();
    };

    const nodeColor = (n, t) => {
      if (n.k !== bottleneck || n.replica) return n.col;
      // heats to red, cools through a brief green "healthy" flush, then settles back to its own colour
      const hot = heatK(t), healthy = seg(t, T.cool[0], T.cool[1]) * (1 - seg(t, T.cool[1] + 1.5, T.cool[1] + 3));
      return mixColor(mixColor(n.col, RED, hot), GREEN, healthy * 0.6);
    };

    const drawNode = (g, n, t) => {
      const k = seg(t, n.drop, n.drop + 0.55, ease.outBounce), ka = seg(t, n.drop - 0.05, n.drop + 0.1);
      if (ka <= 0) return;
      const [x, y] = S(n.sx, n.sy);
      const lift = (1 - k) * (portrait ? 900 : 700);
      const sq = 1 + 0.12 * Math.sin(clamp((t - n.drop - 0.3) / 0.25) * Math.PI) * (t > n.drop + 0.3 && t < n.drop + 0.55 ? 1 : 0);
      const hot = n.k === bottleneck && !n.replica ? heatK(t) : 0;
      const jit = hot > 0.5 ? lib.shake(t, Math.floor(t * 3) / 3, 2.5 * hot, 0.33, 5) : [0, 0];
      // shadow grows as it falls
      g.save(); g.globalAlpha = 0.18 * clamp(k * 1.2);
      g.beginPath(); g.ellipse(x, y + hh * 0.25, hw * (0.7 + 0.35 * k), hh * (0.7 + 0.35 * k), 0, 0, TAU); g.fillStyle = INK; g.fill(); g.restore();
      // landing dust
      const dust = seg(t, n.drop + 0.3, n.drop + 0.9);
      if (dust > 0 && dust < 1) { g.save(); g.globalAlpha = 0.45 * (1 - dust); g.strokeStyle = rgba(n.col, 1); g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, hw * (1 + dust * 0.8), hh * (1 + dust * 0.8), 0, 0, TAU); g.stroke(); g.restore(); }
      g.save();
      if (lift > 0) { const clipY = camC[1] + (headBottom - H / 2) / camZ; g.beginPath(); g.rect(-W, clipY, W * 3, H * 3); g.clip(); }
      g.translate(x + jit[0], y - lift + jit[1]); g.scale(1 / sq, sq); g.translate(-x, -y);
      const col = nodeColor(n, t), h = n.h * u;
      // heat glow
      if (hot > 0) lib.radialGlow(g, x, y - h / 2, u * 1.6, RED, 0.35 * hot * (0.75 + 0.25 * Math.sin(t * 10)));
      if (n.cyl) cylinder(g, x, y, h, col);
      else {
        const { w2, h2 } = isoBox(g, x, y, h, col, { long: n.long });
        // top-face glyphs
        onTop(g, x, y, h, w2, h2, (gg) => {
          gg.lineWidth = 0.05; gg.strokeStyle = rgba('#ffffff', 0.9); gg.fillStyle = rgba('#ffffff', 0.9); gg.lineCap = 'round'; gg.lineJoin = 'round';
          if (n.k === 'api') { gg.beginPath(); gg.moveTo(-0.12, -0.25); gg.lineTo(-0.28, 0); gg.lineTo(-0.12, 0.25); gg.moveTo(0.12, -0.25); gg.lineTo(0.28, 0); gg.lineTo(0.12, 0.25); gg.stroke(); }
          else if (n.k === 'workers') { gg.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 1.5 * (1 - 0.7 * hot), r = i % 2 ? 0.2 : 0.29; gg.lineTo(Math.cos(a) * r, Math.sin(a) * r); } gg.closePath(); gg.stroke(); gg.beginPath(); gg.arc(0, 0, 0.08, 0, TAU); gg.stroke(); }
          else if (n.k === 'cache') { gg.beginPath(); gg.moveTo(0.06, -0.32); gg.lineTo(-0.16, 0.04); gg.lineTo(0.02, 0.04); gg.lineTo(-0.06, 0.32); gg.lineTo(0.18, -0.06); gg.lineTo(0, -0.06); gg.closePath(); gg.fill(); }
          else if (n.k === 'queue') {
            // backlog slots fill up under pressure
            const fill = Math.round(2 + 4 * (n.k === 'queue' ? heatK(t) : 0) + (mode === 'scale' ? 2 * heatK(t) : 0));
            for (let i = 0; i < 7; i++) { const yy = -0.38 + i * 0.11; gg.fillStyle = i < fill ? (i > 3 ? rgba(RED, 0.95) : rgba('#ffffff', 0.95)) : rgba('#ffffff', 0.3); gg.fillRect(-0.3, yy, 0.6, 0.07); }
          } else if (n.k === 'client') { gg.fillStyle = rgba('#ffffff', 0.35); gg.fillRect(-0.32, -0.32, 0.64, 0.64); gg.fillStyle = rgba('#ffffff', 0.95); gg.fillRect(-0.24, -0.24, 0.48, 0.1); gg.fillRect(-0.24, -0.06, 0.3, 0.07); gg.fillRect(-0.24, 0.08, 0.4, 0.07); }
        });
        if (n.k === 'client') { // little screen on the front-left face
          g.save(); g.beginPath(); g.moveTo(x - w2 * 0.82, y - h * 0.8 + 0); g.lineTo(x - w2 * 0.18, y - h * 0.8 + h2 * 0.64); g.lineTo(x - w2 * 0.18, y - h * 0.22 + h2 * 0.64); g.lineTo(x - w2 * 0.82, y - h * 0.22); g.closePath(); g.fillStyle = rgba('#ffffff', 0.4); g.fill(); g.restore();
        }
      }
      g.restore();
    };

    const drawLabel = (g, n, t) => {
      if (!n.label) return;
      const k = seg(t, n.drop + 0.35, n.drop + 0.75, ease.outBack); if (k <= 0) return;
      const [x, y] = S(n.sx, n.sy);
      const top = y - n.h * u - hh - 18;
      const ly = top - labelS * 0.78 - 16;
      g.save(); g.globalAlpha = clamp(k);
      g.font = font(800, labelS, 'round');
      const maxW = (portrait ? 2.2 : 2.05) * u, tw = Math.min(maxW - 54, g.measureText(n.label).width), pw = tw + 54, ph = labelS * 1.55;
      const cx = x, by = ly - ph / 2;
      g.translate(cx, ly); g.scale(lerp(0.6, 1, clamp(k)), lerp(0.6, 1, clamp(k))); g.translate(-cx, -ly);
      g.fillStyle = rgba(INK, 0.35); g.fillRect(cx - 1, ly + ph / 2, 2, top - ly - ph / 2 + 10);
      g.save(); g.shadowColor = rgba(INK, 0.18); g.shadowBlur = 16; g.shadowOffsetY = 6; fillRoundRect(g, cx - pw / 2, by, pw, ph, ph / 2, '#ffffff'); g.restore();
      const hot = n.k === bottleneck ? heatK(t) : 0;
      lib.circle(g, cx - pw / 2 + 22, ly, 7, hot > 0.4 ? RED : n.col);
      text(g, n.label, cx - pw / 2 + 38, ly + 1, { size: labelS, weight: 800, family: 'round', color: INK, baseline: 'middle', maxW: maxW - 54 });
      g.restore();
    };

    const drawPipes = (g, t) => {
      edges.forEach((e) => {
        const k = edgeVisible(e, t); if (k <= 0) return;
        if (mode === 'cache' && e.a.k === 'workers' && e.b.k === 'db') { /* stays as the miss path */ }
        g.save();
        lib.polyline(g, e.pts, k, { color: rgba(INK, 0.12), width: u * 0.2 });
        lib.polyline(g, e.pts, k, { color: '#ffffff', width: u * 0.13 });
        const hot = e.b.k === bottleneck ? heatK(t) : 0;
        g.lineDashOffset = -t * 60;
        lib.polyline(g, e.pts, k, { color: rgba(hot > 0.3 ? RED : A, 0.35 + 0.3 * hot), width: 3, dash: [10, 12] });
        g.restore();
      });
    };
    const drawPackets = (g, t) => {
      for (const pk of packets) {
        for (const h of pk.plan) {
          if (t < h.s || t > h.s + h.d) continue;
          if (edgeVisible(h.e, t) < 1) continue;
          const f = (t - h.s) / h.d, [x, y] = ptOn(h.e.pts, ease.inOutSine(f));
          const hot = h.e.b.k === bottleneck ? heatK(t) : 0;
          const col = hot > 0.4 && f > 0.4 ? RED : pk.hue ? '#ffb547' : A;
          const s = u * 0.1;
          g.save(); g.translate(x, y - u * 0.12);
          g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 1.3, 0); g.lineTo(0, s); g.lineTo(-s * 1.3, 0); g.closePath();
          g.shadowColor = rgba(col, 0.6); g.shadowBlur = 12; g.fillStyle = col; g.fill(); g.shadowBlur = 0;
          g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 1.3, 0); g.lineTo(0, -s * 0.2); g.lineTo(-s * 1.3, 0); g.closePath(); g.fillStyle = rgba('#ffffff', 0.45); g.fill();
          g.restore();
        }
      }
    };
    // callout pill anchored to a node
    const callout = (g, t, t0, n, msg, col, icon, below, tEnd = 99, fixedY = null) => {
      const k = seg(t, t0, t0 + 0.5, ease.outBack), ka = seg(t, t0, t0 + 0.2) * (1 - seg(t, tEnd, tEnd + 0.4)); if (ka <= 0 || !msg) return;
      const [x, y] = S(n.sx, n.sy);
      const s = portrait ? 34 : 30;
      g.font = font(800, s, 'round');
      const maxW = portrait ? safe.w * 0.8 : 560;
      const tw = Math.min(maxW - 70, g.measureText(msg).width), pw = tw + 74, ph = s * 1.9;
      const cx = clamp(x, safe.x + pw / 2, safe.x + safe.w - pw / 2);
      // above: clear the node's label pill (top edge at y - h - hh - 34 - 1.555 * labelS) plus the pointer
      const cy = fixedY != null ? fixedY : below ? y + hh + ph / 2 + 30 : y - n.h * u - hh - 34 - labelS * 1.56 - 22 - ph / 2;
      g.save(); g.globalAlpha = ka; g.translate(cx, cy); g.scale(lerp(0.7, 1, k), lerp(0.7, 1, k)); g.rotate((below ? 1 : -1) * 0.02); g.translate(-cx, -cy);
      g.save(); g.shadowColor = rgba(col, 0.45); g.shadowBlur = 26; g.shadowOffsetY = 8; fillRoundRect(g, cx - pw / 2, cy - ph / 2, pw, ph, 14, col); g.restore();
      // pointer
      g.beginPath(); const px = clamp(x, cx - pw / 2 + 24, cx + pw / 2 - 24);
      if (below) { g.moveTo(px - 12, cy - ph / 2 + 1); g.lineTo(px, cy - ph / 2 - 14); g.lineTo(px + 12, cy - ph / 2 + 1); }
      else { g.moveTo(px - 12, cy + ph / 2 - 1); g.lineTo(px, cy + ph / 2 + 14); g.lineTo(px + 12, cy + ph / 2 - 1); }
      g.closePath(); g.fillStyle = col; g.fill();
      const ix = cx - pw / 2 + 32;
      g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
      if (icon === 'warn') { g.beginPath(); g.moveTo(ix, cy - 13); g.lineTo(ix + 14, cy + 12); g.lineTo(ix - 14, cy + 12); g.closePath(); g.stroke(); g.fillRect(ix - 1.5, cy - 4, 3, 8); g.fillRect(ix - 1.5, cy + 6, 3, 3); }
      else { g.beginPath(); g.moveTo(ix - 11, cy); g.lineTo(ix - 3, cy + 9); g.lineTo(ix + 12, cy - 9); g.stroke(); }
      text(g, msg, ix + 26, cy + 2, { size: s, weight: 800, family: 'round', color: '#ffffff', baseline: 'middle', maxW: maxW - 70 });
      g.restore();
    };
    // CPU gauge next to the bottleneck
    const gauge = (g, t, n) => {
      const a = seg(t, T.heat[0], T.heat[0] + 0.4) * (1 - seg(t, T.cool[1] + 0.8, T.cool[1] + 1.4)); if (a <= 0) return;
      const [x, y] = S(n.sx, n.sy);
      const gx = x + hw + gaugeOff, gy = y - n.h * u * 0.6, r = gaugeR;
      const v = clamp(0.35 + 0.62 * heatK(t) + 0.02 * Math.sin(t * 13) * heatK(t)) * (1 - 0.6 * seg(t, T.cool[0], T.cool[1]));
      g.save(); g.globalAlpha = a;
      lib.circle(g, gx, gy, r + 10, '#ffffff');
      g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = rgba(INK, 0.1); g.beginPath(); g.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      g.strokeStyle = v > 0.7 ? RED : v > 0.5 ? '#ffb547' : GREEN; g.beginPath(); g.arc(gx, gy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * v)); g.stroke();
      text(g, `${Math.round(v * 100)}%`, gx, gy + 2, { size: r * 0.55, weight: 800, family: 'round', color: INK, align: 'center', baseline: 'middle' });
      g.restore();
    };

    // ---------- live metric card: value + sparkline that spikes with the bottleneck and drops after the fix ----------
    const parseM = (v) => { const m = String(v).match(/-?\d[\d,]*(?:\.\d+)?/); if (!m) return null; return { n: parseFloat(m[0].replace(/,/g, '')), pre: String(v).slice(0, m.index), post: String(v).slice(m.index + m[0].length) }; };
    const mB = parseM(p.before), mA = parseM(p.after);
    const numeric = !!(mB && mA && mB.n > 0 && mA.pre.trim() === mB.pre.trim() && mA.post.trim() === mB.post.trim());
    const decs = numeric ? Math.min(2, Math.max(...[p.before, p.after].map((v) => ((String(v).match(/\.(\d+)/) || [, ''])[1] || '').length))) : 0;
    const level = (t) => { // 0..1 (1 = before), smooth with a little jitter
      const base = numeric ? Math.min(1, (mA.n * 1.7) / mB.n) : 0.3, low = numeric ? mA.n / mB.n : 0.1;
      const hot = seg(t, T.heat[0] - 0.4, T.heat[1], ease.inOutSine), cool = seg(t, T.cool[0], T.cool[1] + 0.3, ease.inOutCubic);
      const v = lerp(lerp(base, 1, hot), low, cool);
      return clamp(v * (1 + 0.05 * (lib.noise1(t * 3, 4) - 0.5) * (1 - cool * 0.7)), 0, 1.05);
    };
    const fmt = (t) => {
      if (!numeric) return t >= T.cool[0] + 0.4 ? str(p.after) : t >= T.heat[0] ? str(p.before) : '';
      if (t >= T.cool[1] + 0.3) return str(p.after);
      const v = Math.min(1, level(t)) * mB.n; // never show a peak above the 'before' value the end card strikes through
      return mB.pre + v.toLocaleString('en-US', { minimumFractionDigits: decs, maximumFractionDigits: decs }) + mB.post;
    };
    const drawMetric = (g, t) => {
      const k = seg(t, T.flow - 0.4, T.flow + 0.3, ease.outCubic); if (k <= 0) return;
      const { x, y, w, h } = MC;
      g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 24);
      g.save(); g.shadowColor = rgba(INK, 0.16); g.shadowBlur = 36; g.shadowOffsetY = 12; fillRoundRect(g, x, y, w, h, 24, '#ffffff'); g.restore();
      const lw = portrait ? w * 0.44 : w * 0.42, pad = 28;
      const hot = heatK(t), fixed = seg(t, T.cool[0], T.cool[1]);
      const vcol = fixed > 0.3 ? GREEN : hot > 0.3 ? RED : INK;
      text(g, str(p.metricLabel), x + pad, y + pad + 12, { size: portrait ? 26 : 22, weight: 700, family: 'round', color: '#7a839c', baseline: 'middle', maxW: lw - pad, tracking: 0.5 });
      const vs = fitText(g, fmt(t), lw - pad, portrait ? 84 : 66, 18, 800, 'round');
      text(g, fmt(t), x + pad, y + h * 0.6, { size: vs, weight: 800, family: 'round', color: vcol, baseline: 'middle' });
      // before -> after strip once fixed
      const mk = seg(t, T.metric, T.metric + 0.5, ease.outCubic);
      if (mk > 0 && str(p.before)) {
        const bw = text(g, str(p.before), x + pad, y + h - pad + 2, { size: portrait ? 26 : 22, weight: 700, family: 'round', color: '#9aa3b8', baseline: 'middle', alpha: mk, maxW: lw - pad });
        g.fillStyle = rgba(RED, mk); g.fillRect(x + pad - 3, y + h - pad + 1, (bw + 6) * seg(t, T.metric + 0.2, T.metric + 0.6), 3.5);
      }
      // sparkline
      const sx = x + lw + 10, sw = w - lw - 10 - pad, sy = y + pad + 4, sh = h - pad * 2 - 4;
      g.fillStyle = rgba(RED, 0.07); const hx0 = sx + sw * ((T.heat[0] - T.flow) / (14 - T.flow)), hx1 = sx + sw * ((T.cool[0] - T.flow) / (14 - T.flow));
      g.fillRect(hx0, sy, Math.max(0, Math.min(hx1, sx + sw * clamp((t - T.flow) / (14 - T.flow))) - hx0), sh);
      g.strokeStyle = rgba(INK, 0.08); g.lineWidth = 1.5; for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(sx, sy + (sh * i) / 3); g.lineTo(sx + sw, sy + (sh * i) / 3); g.stroke(); }
      const tEnd = Math.min(t, 14), pts = [];
      for (let tt = T.flow; tt <= tEnd + 1e-6; tt += 0.08) pts.push([sx + sw * ((tt - T.flow) / (14 - T.flow)), sy + sh - sh * level(tt) * 0.92]);
      if (pts.length > 1) {
        g.beginPath(); g.moveTo(pts[0][0], sy + sh); pts.forEach((q) => g.lineTo(q[0], q[1])); g.lineTo(pts[pts.length - 1][0], sy + sh); g.closePath();
        const fg = g.createLinearGradient(0, sy, 0, sy + sh); fg.addColorStop(0, rgba(vcol, 0.25)); fg.addColorStop(1, rgba(vcol, 0)); g.fillStyle = fg; g.fill();
        lib.polyline(g, pts, 1, { color: vcol, width: 4 });
        const hd = pts[pts.length - 1]; lib.circle(g, hd[0], hd[1], 7, vcol); lib.circle(g, hd[0], hd[1], 13, null, rgba(vcol, 0.35), 3);
      }
      g.restore();
    };

    const drawBackground = (g, t) => {
      const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#f4f6fb'); grd.addColorStop(1, '#dfe5f1');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      // iso blueprint grid
      g.save(); g.strokeStyle = rgba('#6d7cb0', 0.13); g.lineWidth = 1.2;
      const step = u * 0.5, slope = 0.5, span = W + H * 2;
      for (let c = -span; c < span; c += step * 2) {
        g.beginPath(); g.moveTo(ox + c, oy); g.lineTo(ox + c + span, oy + span * slope); g.moveTo(ox + c, oy); g.lineTo(ox + c - span, oy - span * slope); g.stroke();
        g.beginPath(); g.moveTo(ox + c, oy); g.lineTo(ox + c + span, oy - span * slope); g.moveTo(ox + c, oy); g.lineTo(ox + c - span, oy + span * slope); g.stroke();
      }
      g.restore();
      // soft table glow under the diagram
      lib.radialGlow(g, ox, oy, Math.max(W, H) * 0.55, '#ffffff', 0.55);
    };

    return {
      draw(g, t) {
        drawBackground(g, t);
        // camera: gentle push toward the bottleneck while it burns, then back out
        const bn = nodes[bottleneck], [bx, by] = S(bn.sx, bn.sy);
        const z = 1 + (stacked ? 0 : 0.04) * heatK(t) + 0.015 * seg(t, 0, 14);
        const cx = lerp(W / 2, bx, (stacked ? 0 : 0.15) * heatK(t)), cy = lerp(H / 2, by, (stacked ? 0 : 0.1) * heatK(t));
        camZ = z; camC = [cx, cy];
        const sh = lib.shake(t, T.fix + 0.2, 10, 0.4, 7);
        g.save();
        g.translate(W / 2 + sh[0], H / 2 + sh[1]); g.scale(z, z); g.translate(-cx, -cy);
        drawPipes(g, t);
        // painter's order: back (smaller sy) first
        const drawList = [...order.map((k) => nodes[k]), ...replicas].sort((a, b) => a.sy - b.sy || a.sx - b.sx);
        // packets travel at ground level: draw them before nodes that sit in front
        drawPackets(g, t);
        drawList.forEach((n) => drawNode(g, n, t));
        gauge(g, t, bn);
        drawList.forEach((n) => drawLabel(g, n, t));
        const probBelow = (portrait && bn.sy > 1) || square; // square: below the DB, clear of the Workers label
        callout(g, t, T.problem, bn, str(p.problem), RED, 'warn', probBelow, probBelow ? T.fix + 0.3 : T.cool[1]);
        const fixAnchor = mode === 'cache' ? nodes.cache : nodes.workers;
        // portrait: the fix note docks just above the metric card so it never covers the stack
        callout(g, t, T.fixNote, fixAnchor, str(p.fix), GREEN, 'check', true, 99, portrait ? MC.y - 62 : null);
        // impact flash at the fix
        const fl = seg(t, T.fix + 0.15, T.fix + 0.3) * (1 - seg(t, T.fix + 0.3, T.fix + 0.9));
        if (fl > 0) { const fa = mode === 'cache' ? nodes.cache : nodes.workers; const [fx, fy] = S(fa.sx, fa.sy); const r = 1 + 1.2 * seg(t, T.fix + 0.15, T.fix + 0.9); g.beginPath(); g.ellipse(fx, fy, hw * r, hh * r, 0, 0, TAU); g.strokeStyle = rgba(GREEN, 0.8 * fl); g.lineWidth = 5; g.stroke(); }
        g.restore();

        // ---------- title block ----------
        const tk = seg(t, 0.05, 0.7, ease.outExpo);
        titleFit.lines.forEach((ln, i) => {
          const k = seg(t, 0.05 + i * 0.1, 0.7 + i * 0.1, ease.outExpo);
          text(g, ln, stacked ? W / 2 : safe.x, safe.y + titleFit.lineHeight * (i + 0.8) + (1 - k) * 40, { size: titleFit.size, weight: 800, family: 'round', color: INK, align: stacked ? 'center' : 'left', alpha: k, tracking: -titleFit.size * 0.02 });
        });
        const sy0 = safe.y + titleFit.lineHeight * (titleFit.lines.length + 0.2) + 12;
        subFit.lines.forEach((ln, i) => text(g, ln, stacked ? W / 2 : safe.x, sy0 + subFit.lineHeight * (i + 0.8), { size: subFit.size, weight: 600, family: 'round', color: '#5a6480', align: stacked ? 'center' : 'left', alpha: seg(t, 0.4, 1.1) * tk }));

        drawMetric(g, t);
        lib.vignette(g, W, H, 0.18, '#5a6480');
        lib.grain(g, W, H, t, 0.04);
      },
    };
  },
};
