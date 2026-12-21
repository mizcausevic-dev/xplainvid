// Flight Recorder: a high-visibility orange data recorder with an inset telemetry screen. Altitude and
// airspeed traces draw behind a sweeping cursor, warnings flash and flag the timeline, the countdown runs
// to zero and the final data point is pinned with a marker card.
export default {
  id: 'flight-recorder',
  title: 'Flight Recorder',
  tagline: 'Telemetry traces draw on an orange data-recorder screen while warnings flag the timeline and a countdown runs to the final data point.',
  tech: '2d',
  duration: 14,
  mood: 'tense',
  poster: 12.6,
  palette: ['#ff6a13', '#111213', '#1d1f21', '#f4efe6', '#ffc83d', '#e5383b'],
  tags: ['telemetry', 'black box', 'incident', 'timeline', 'data', 'aviation', 'countdown'],
  bestFor: ['Incident and accident reconstructions', 'Final-moments timelines', 'Outage and failure post-mortems'],
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'recorderId', label: 'Recorder ID', type: 'text', max: 12 },
    { key: 'labelA', label: 'Trace A label', type: 'text', max: 18 },
    { key: 'labelB', label: 'Trace B label', type: 'text', max: 18 },
    { key: 'startA', label: 'Trace A start value', type: 'number', min: 1, max: 99999 },
    { key: 'startB', label: 'Trace B start value', type: 'number', min: 1, max: 9999 },
    { key: 'events', label: 'Warning events', type: 'list', max: 4, maxLen: 26 },
    { key: 'finalEvent', label: 'Final event', type: 'text', max: 26 },
    { key: 'window', label: 'Window (seconds)', type: 'number', min: 10, max: 600 },
    { key: 'accent', label: 'Chassis color', type: 'color' },
  ],
  defaults: {
    title: 'Flight 714: the final 90 seconds',
    recorderId: 'FDR-2207',
    labelA: 'Altitude ft',
    labelB: 'Airspeed kt',
    startA: 36000,
    startB: 284,
    events: ['Autopilot disconnect', 'Stall warning', 'Engine 2 flameout', 'Terrain alert'],
    finalEvent: 'Last data point',
    window: 90,
    accent: '#ff6a13',
  },
  prompt: 'Make a 14-second Flight Recorder video "{title}" from recorder {recorderId}: draw {labelA} and {labelB} traces over a {window}-second window, flag each warning event as the cursor passes, count down to zero and pin "{finalEvent}".',
  sfx: (p) => {
    const k = (p.events || []).length, out = [{ t: 0.15, id: 'glitch' }, { t: 0.9, id: 'tick' }];
    for (let i = 0; i < k; i++) out.push({ t: 1.3 + ((0.12 + (0.76 * (i + 0.5)) / Math.max(1, k))) * 9.9, id: 'ding' });
    out.push({ t: 10.2, id: 'riser' }, { t: 11.2, id: 'impact' }, { t: 11.7, id: 'thud' });
    return out;
  },

  setup({ W, H, portrait, p, lib, duration }) {
    const dur = duration || 14;
    const { ease, seg, clamp, lerp, text, font, rgba, makeCanvas, rng, noise1, shade, fillRoundRect, roundRect, TAU, smoothstep } = lib;
    const A = p.accent, INK = '#111213', SCR = '#0b0d0e', WHITE = '#f4efe6', AMBER = '#ffc83d', RED = '#e5383b';
    const traceA = WHITE, traceB = AMBER;
    const events = (p.events || []).map((s) => String(s ?? ''));
    const K = events.length;
    const T0 = 1.3, T1 = 11.2;
    const uAt = (t) => clamp((t - T0) / (T1 - T0));
    const evU = events.map((_, i) => 0.12 + (0.76 * (i + 0.5)) / K);
    const evT = evU.map((u) => T0 + u * (T1 - T0));
    const win = Math.max(1, Number(p.window) || 90);
    const sA = Math.max(1, Number(p.startA) || 1), sB = Math.max(1, Number(p.startB) || 1);

    // ---------- synthetic telemetry (pure functions of u) ----------
    const fA = (u) => {
      let v = 1 + 0.004 * Math.sin(u * 60) + (noise1(u * 70, 2) - 0.5) * 0.012;
      v += 0.035 * smoothstep(0.22, 0.36, u) * (1 - smoothstep(0.36, 0.5, u));
      const d = clamp((u - 0.4) / 0.6);
      v -= 0.93 * (d * d * (1.6 - 0.6 * d));
      return Math.max(0.015, v);
    };
    const fB = (u) => {
      let v = 1 + (noise1(u * 55, 5) - 0.5) * 0.03;
      v -= 0.36 * smoothstep(0.24, 0.5, u) * (1 - smoothstep(0.58, 0.78, u));
      v += 0.42 * smoothstep(0.62, 1.0, u);
      return v;
    };
    const fmtNum = (v) => Math.round(v).toLocaleString('en-US');
    const fmtT = (sec) => { const s = Math.max(0, sec), m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${r.toFixed(2).padStart(5, '0')}`; };
    const fmtShort = (sec) => { const s = Math.max(0, Math.round(sec)), m = Math.floor(s / 60); return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

    // ---------- layout ----------
    // square frames get their own stacked layout: countdown + readouts on one row, graphs, then a two-column log
    const sq = !portrait && W / H < 1.3;
    const Lp = portrait ? {
      scr: { x: 44, y: 150, w: W - 88, h: 1560 },
      title: { x: 84, y: 190, w: W - 168, h: 112 },
      count: { x: 84, y: 318, w: W - 168, h: 168 },
      gA: { x: 84, y: 510, w: W - 168, h: 290 },
      gB: { x: 84, y: 818, w: W - 168, h: 250 },
      axisY: 1068,
      readA: { x: 84, y: 1150, w: (W - 168 - 20) / 2, h: 140 },
      readB: { x: 84 + (W - 168 - 20) / 2 + 20, y: 1150, w: (W - 168 - 20) / 2, h: 140 },
      log: { x: 84, y: 1310, w: W - 168, h: 300 },
    } : sq ? {
      scr: { x: 50, y: 112, w: W - 100, h: 872 },
      title: { x: 86, y: 134, w: W - 172, h: 52 },
      count: { x: 86, y: 198, w: 500, h: 116 },
      gA: { x: 86, y: 328, w: W - 172, h: 236 },
      gB: { x: 86, y: 576, w: W - 172, h: 196 },
      axisY: 770,
      readA: { x: 602, y: 198, w: 188, h: 116 },
      readB: { x: 806, y: 198, w: 188, h: 116 },
      log: { x: 86, y: 846, w: W - 172, h: 126 },
    } : {
      scr: { x: 70, y: 112, w: W - 140, h: 872 },
      title: { x: 112, y: 136, w: 1180, h: 60 },
      count: { x: 1352, y: 210, w: 456, h: 160 },
      gA: { x: 112, y: 214, w: 1196, h: 344 },
      gB: { x: 112, y: 576, w: 1196, h: 290 },
      axisY: 866,
      readA: { x: 1352, y: 390, w: 220, h: 156 },
      readB: { x: 1588, y: 390, w: 220, h: 156 },
      log: { x: 1352, y: 566, w: 456, h: 380 },
    };
    const plot = (gr) => ({ x: gr.x + (portrait ? 96 : 104), y: gr.y + 52, w: gr.w - (portrait ? 116 : 128), h: gr.h - 72 });
    const pA = plot(Lp.gA), pB = plot(Lp.gB);
    const rangeA = [0, 1.12], rangeB = [0.45, 1.5];
    const yA = (v) => pA.y + pA.h * (1 - (v - rangeA[0]) / (rangeA[1] - rangeA[0]));
    const yB = (v) => pB.y + pB.h * (1 - (v - rangeB[0]) / (rangeB[1] - rangeB[0]));
    const xU = (pl, u) => pl.x + pl.w * u;
    const NS = 240;
    const ptsA = Array.from({ length: NS + 1 }, (_, i) => [xU(pA, i / NS), yA(fA(i / NS))]);
    const ptsB = Array.from({ length: NS + 1 }, (_, i) => [xU(pB, i / NS), yB(fB(i / NS))]);

    // ---------- static chassis + screen furniture ----------
    const chassis = (() => {
      const c = makeCanvas(W, H), g = c.getContext('2d'), r = rng(3);
      const base = g.createLinearGradient(0, 0, W * 0.6, H);
      base.addColorStop(0, shade(A, 0.18)); base.addColorStop(0.55, A); base.addColorStop(1, shade(A, -0.25));
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      // powder-coat texture + scuffs
      for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(40,20,0,${r.range(0.05, 0.16)})`; g.lineWidth = r.range(0.8, 2); const x = r() * W, y = r() * H, a = r() * TAU, l = r.range(20, 90); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      // hazard stripes block (top right)
      const hz = portrait ? { x: W - 300, y: 34, w: 256, h: 70 } : { x: W - 420, y: 28, w: 350, h: 56 };
      g.save(); roundRect(g, hz.x, hz.y, hz.w, hz.h, 6); g.clip(); g.fillStyle = INK; g.fillRect(hz.x, hz.y, hz.w, hz.h);
      g.fillStyle = shade(A, 0.05); for (let x = hz.x - hz.h; x < hz.x + hz.w + hz.h; x += 44) { g.beginPath(); g.moveTo(x, hz.y + hz.h); g.lineTo(x + 22, hz.y + hz.h); g.lineTo(x + 22 + hz.h, hz.y); g.lineTo(x + hz.h, hz.y); g.fill(); }
      g.restore();
      // stencil id
      text(g, String(p.recorderId || '').toUpperCase(), portrait ? 52 : 74, portrait ? 92 : 74, { size: portrait ? 70 : 60, weight: 400, family: 'condensed', color: 'rgba(17,18,19,0.86)', tracking: 4, maxW: portrait ? W - 420 : W * 0.4, baseline: 'middle' });
      // reflective tape band (bottom)
      const tb = portrait ? { y: 1748, h: 90 } : { y: 1004, h: 50 };
      const tg = g.createLinearGradient(0, tb.y, W, tb.y + tb.h);
      tg.addColorStop(0, '#d9dcdf'); tg.addColorStop(0.45, '#f6f7f8'); tg.addColorStop(0.5, '#ffffff'); tg.addColorStop(0.55, '#e7e9eb'); tg.addColorStop(1, '#c9ccd0');
      g.fillStyle = tg; g.fillRect(0, tb.y, W, tb.h);
      g.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < W; x += 9) g.fillRect(x, tb.y, 1, tb.h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, tb.y - 2, W, 2);
      // screws
      const screw = (x, y, a) => {
        const sg = g.createRadialGradient(x - 4, y - 4, 1, x, y, 16); sg.addColorStop(0, '#e9e9e9'); sg.addColorStop(1, '#6d6e70');
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + 2, y + 3, 15, 0, TAU); g.fill();
        g.fillStyle = sg; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill();
        g.strokeStyle = '#3a3b3d'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke();
      };
      const s = Lp.scr;
      [[s.x - 20, s.y - 20 + (portrait ? -60 : -64)], [s.x + s.w + 20, s.y - 84], [24, s.y + s.h + (portrait ? 16 : 8)], [W - 24, s.y + s.h + (portrait ? 16 : 8)]].forEach(([x, y], i) => { if (x > 0 && y > 0) screw(Math.max(26, Math.min(W - 26, x)), Math.max(26, y), 0.4 + i * 1.1); });
      // recessed bezel + screen
      g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
      fillRoundRect(g, s.x - 14, s.y - 14, s.w + 28, s.h + 28, 26, shade(A, -0.45)); g.restore();
      fillRoundRect(g, s.x - 6, s.y - 6, s.w + 12, s.h + 12, 20, '#1a1b1c');
      const sc = g.createLinearGradient(0, s.y, 0, s.y + s.h); sc.addColorStop(0, '#111415'); sc.addColorStop(1, SCR);
      fillRoundRect(g, s.x, s.y, s.w, s.h, 16, sc);
      // panels
      const panel = (gr) => { fillRoundRect(g, gr.x, gr.y, gr.w, gr.h, 10, 'rgba(255,255,255,0.025)', 'rgba(255,255,255,0.08)', 1.5); };
      [Lp.gA, Lp.gB, Lp.count, Lp.readA, Lp.readB, Lp.log].forEach(panel);
      // grids + tick labels
      const grid = (pl, range, start, label, color) => {
        g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
        for (let k = 0; k <= 10; k++) { const x = pl.x + (pl.w * k) / 10; g.beginPath(); g.moveTo(x, pl.y); g.lineTo(x, pl.y + pl.h); g.stroke(); }
        const ticks = 4;
        for (let k = 0; k <= ticks; k++) {
          const v = range[0] + ((range[1] - range[0]) * k) / ticks, y = pl.y + pl.h * (1 - k / ticks);
          g.strokeStyle = k === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(pl.x, y); g.lineTo(pl.x + pl.w, y); g.stroke();
          const val = v * start, str = val >= 10000 ? `${Math.round(val / 1000)}k` : fmtNum(val);
          text(g, str, pl.x - 14, y, { size: portrait ? 22 : 20, weight: 400, family: 'mono', color: 'rgba(244,239,230,0.45)', align: 'right', baseline: 'middle' });
        }
        g.fillStyle = color; g.fillRect(pl.x - (portrait ? 82 : 90), pl.y - 36, 14, 14);
        text(g, String(label || '').toUpperCase(), pl.x - (portrait ? 60 : 68), pl.y - 22, { size: portrait ? 24 : 22, weight: 700, family: 'mono', color: 'rgba(244,239,230,0.8)', tracking: 2, maxW: pl.w * 0.6 });
      };
      grid(pA, rangeA, sA, p.labelA, traceA);
      grid(pB, rangeB, sB, p.labelB, traceB);
      // time axis
      g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(pB.x, Lp.axisY + 30); g.lineTo(pB.x + pB.w, Lp.axisY + 30); g.stroke();
      for (let k = 0; k <= 10; k++) {
        const x = pB.x + (pB.w * k) / 10; g.beginPath(); g.moveTo(x, Lp.axisY + 24); g.lineTo(x, Lp.axisY + 36); g.stroke();
        if (k % 2 === 0) text(g, `-${fmtShort(win * (1 - k / 10))}`, x, Lp.axisY + 62, { size: portrait ? 20 : 18, weight: 400, family: 'mono', color: 'rgba(244,239,230,0.4)', align: 'center' });
      }
      return c;
    })();

    // glass glare (static)
    const glare = (() => {
      const s = Lp.scr, c = makeCanvas(W, H), g = c.getContext('2d');
      g.save(); roundRect(g, s.x, s.y, s.w, s.h, 16); g.clip();
      const gg = g.createLinearGradient(s.x, s.y, s.x + s.w * 0.6, s.y + s.h);
      gg.addColorStop(0, 'rgba(255,255,255,0.07)'); gg.addColorStop(0.35, 'rgba(255,255,255,0.0)'); gg.addColorStop(1, 'rgba(255,255,255,0.0)');
      g.fillStyle = gg; g.fillRect(s.x, s.y, s.w, s.h);
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = s.y; y < s.y + s.h; y += 4) g.fillRect(s.x, y, s.w, 1.5);
      const vg = g.createRadialGradient(s.x + s.w / 2, s.y + s.h / 2, Math.min(s.w, s.h) * 0.3, s.x + s.w / 2, s.y + s.h / 2, Math.hypot(s.w, s.h) * 0.6);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = vg; g.fillRect(s.x, s.y, s.w, s.h);
      g.restore(); return c;
    })();

    // dashed segment built as plain sub-paths: canvas setLineDash rasterized differently depending on render order
    const dashLine = (g, x0, y0, x1, y1, on, off) => {
      const len = Math.hypot(x1 - x0, y1 - y0); if (len <= 0) return;
      const dx = (x1 - x0) / len, dy = (y1 - y0) / len;
      g.beginPath();
      for (let d = 0; d < len; d += on + off) { const e = Math.min(len, d + on); g.moveTo(x0 + dx * d, y0 + dy * d); g.lineTo(x0 + dx * e, y0 + dy * e); }
      g.stroke();
    };
    const drawTrace = (g, pts, u, color, fillTo) => {
      const n = Math.floor(u * NS), f = u * NS - n;
      if (u <= 0) return null;
      const sub = pts.slice(0, n + 1);
      if (n < NS) sub.push([lerp(pts[n][0], pts[n + 1][0], f), lerp(pts[n][1], pts[n + 1][1], f)]);
      if (fillTo != null && sub.length > 1) {
        g.beginPath(); g.moveTo(sub[0][0], fillTo); sub.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(sub[sub.length - 1][0], fillTo); g.closePath();
        const fg = g.createLinearGradient(0, fillTo - 300, 0, fillTo); fg.addColorStop(0, rgba(color, 0.16)); fg.addColorStop(1, rgba(color, 0)); g.fillStyle = fg; g.fill();
      }
      lib.polyline(g, sub, 1, { color: rgba(color, 0.18), width: 12 });
      lib.polyline(g, sub, 1, { color, width: 3.5 });
      return sub[sub.length - 1];
    };

    const s = Lp.scr;
    return {
      draw(g, t) {
        const u = uAt(t), done = t >= T1;
        const boot = seg(t, 0.05, 0.9, ease.outCubic);
        // camera: open tight on the countdown, pull back to the full panel, then a slow push that settles
        // 1.5 s before the end so the last frames hold. The focus is clamped so the chassis always fills the frame.
        const cr0 = Lp.count, kIn = seg(t, 0.9, 2.1, ease.inOutCubic), kOut = seg(t, T1 + 0.2, dur - 1.5, ease.inOutSine);
        const impact = done ? 1 - seg(t, T1, T1 + 0.6) : 0; // tiny zoom bump gives the shake room inside the chassis
        const zoom = lerp(portrait ? 1.1 : sq ? 1.6 : 2.0, 1.0, kIn) * lerp(1, portrait ? 1.04 : 1.07, kOut) * (1 + 0.035 * impact);
        const shk = lib.shake(t, T1, 12, 0.6, 4);
        const mx = W / (2 * zoom), my = H / (2 * zoom);
        const fxp = clamp(lerp(lerp(cr0.x + cr0.w / 2, W / 2, kIn), lerp(W / 2, pA.x + pA.w * 0.6, 0.5), kOut) - shk[0] / zoom, mx, W - mx);
        const fyp = clamp(lerp(lerp(cr0.y + cr0.h / 2, H / 2, kIn), lerp(H / 2, pA.y + pA.h * 0.8, 0.5), kOut) - shk[1] / zoom, my, H - my);
        g.fillStyle = INK; g.fillRect(0, 0, W, H);
        g.save();
        g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-fxp, -fyp);
        g.drawImage(chassis, 0, 0, W, H);

        // screen power-on: everything inside the screen fades/flickers in
        g.save(); roundRect(g, s.x, s.y, s.w, s.h, 16); g.clip();
        const on = boot * (t < 0.9 ? (Math.floor(t * 24) % 3 === 0 ? 0.4 : 1) : 1);
        g.globalAlpha = on;
        // boot sweep line
        if (t < 1.1) { const yy = s.y + s.h * seg(t, 0.05, 1.0); g.fillStyle = rgba(A, 0.25); g.fillRect(s.x, yy - 40, s.w, 40); g.fillStyle = rgba(A, 0.8); g.fillRect(s.x, yy, s.w, 2); }

        // title + REC chip
        const tt = Lp.title;
        const tcut = portrait ? 0 : sq ? 150 : 260;
        const tfp = lib.fitParagraph(g, p.title, tt.w - tcut, tt.h, portrait ? 52 : 46, 18, 700, 'grotesk', 1.1, portrait ? 2 : 1);
        tfp.lines.forEach((ln, i) => text(g, ln, tt.x, tt.y + tfp.size * 0.9 + i * tfp.lineHeight, { size: tfp.size, weight: 700, family: 'grotesk', color: WHITE, maxW: tt.w - tcut }));
        const recOn = done ? 0.25 : (Math.floor(t * 2) % 2 === 0 ? 1 : 0.3);
        const rx = portrait ? tt.x + tt.w - 150 : sq ? tt.x + tt.w - 100 : Lp.count.x + Lp.count.w - 150, ry = portrait ? 120 : tt.y + 22;
        if (!portrait) {
          lib.circle(g, rx + 12, ry, 10, rgba(RED, recOn));
          text(g, done ? 'LOST' : 'REC', rx + 34, ry, { size: 24, weight: 700, family: 'mono', color: rgba(WHITE, 0.85), baseline: 'middle' });
        }

        // countdown
        const cr = Lp.count, remain = win * (1 - u);
        const late = u > 0.88 || done;
        const cflash = done ? (Math.floor(t * 4) % 2 ? 1 : 0.55) : 1;
        text(g, 'T-', cr.x + 26, cr.y + cr.h * 0.62, { size: portrait ? 52 : 44, weight: 700, family: 'mono', color: rgba(late ? RED : A, 0.9), baseline: 'middle' });
        const cs = lib.fitText(g, '00:00.00', cr.w - (portrait ? 150 : 120), portrait ? 118 : 92, 30, 700, 'mono');
        text(g, fmtT(remain), cr.x + (portrait ? 110 : 92), cr.y + cr.h * 0.62, { size: cs, weight: 700, family: 'mono', color: rgba(late ? RED : WHITE, cflash), baseline: 'middle', shadow: { color: rgba(late ? RED : A, 0.5), blur: 24, y: 0 } });
        lib.fillRoundRect(g, cr.x + 26, cr.y + 22, (cr.w - 52) * (1 - u), 6, 3, late ? RED : A);
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(cr.x + 26 + (cr.w - 52) * (1 - u), cr.y + 22, (cr.w - 52) * u, 6);
        if (portrait) {
          lib.circle(g, cr.x + cr.w - 120, cr.y + 34, 10, rgba(RED, recOn));
          text(g, done ? 'LOST' : 'REC', cr.x + cr.w - 100, cr.y + 34, { size: 24, weight: 700, family: 'mono', color: rgba(WHITE, 0.85), baseline: 'middle' });
        }

        // event guides (vertical dashed lines through both plots)
        evU.forEach((eu, i) => {
          if (t < evT[i]) return;
          const k = seg(t, evT[i], evT[i] + 0.4, ease.outCubic);
          g.save(); g.strokeStyle = rgba(RED, 0.55 * k); g.lineWidth = 2; g.lineCap = 'butt';
          for (const pl of [pA, pB]) { const x = xU(pl, eu); dashLine(g, x, pl.y, x, pl.y + pl.h, 8, 8); }
          g.restore();
        });

        // traces
        const headA = drawTrace(g, ptsA, u, traceA, pA.y + pA.h);
        const headB = drawTrace(g, ptsB, u, traceB, null);
        // cursor
        if (u > 0 && boot > 0.5) {
          for (const pl of [pA, pB]) { const x = xU(pl, u); g.fillStyle = rgba(A, 0.9); g.fillRect(x - 1.5, pl.y - 6, 3, pl.h + 12); }
          if (headA) { lib.circle(g, headA[0], headA[1], 8, A); lib.circle(g, headA[0], headA[1], 16, null, rgba(A, 0.5), 2); }
          if (headB) { lib.circle(g, headB[0], headB[1], 8, A); lib.circle(g, headB[0], headB[1], 16, null, rgba(A, 0.5), 2); }
          // value tags
          const tag = (head, val, col, pl) => {
            const str = fmtNum(val); g.font = font(700, portrait ? 24 : 22, 'mono'); const w = g.measureText(str).width + 20;
            const right = head[0] + 24 + w < pl.x + pl.w;
            const x = right ? head[0] + 22 : head[0] - 22 - w, y = clamp(head[1] - 18, pl.y, pl.y + pl.h - 36);
            fillRoundRect(g, x, y, w, 36, 6, 'rgba(10,11,12,0.85)', rgba(col, 0.7), 1.5);
            text(g, str, x + 10, y + 19, { size: portrait ? 24 : 22, weight: 700, family: 'mono', color: col, baseline: 'middle' });
          };
          if (headA && !done) tag(headA, fA(u) * sA, traceA, pA);
          if (headB && !done) tag(headB, fB(u) * sB, traceB, pB);
        }
        // flags on the time axis
        evU.forEach((eu, i) => {
          const x = xU(pB, eu), hit = t >= evT[i];
          const k = hit ? seg(t, evT[i], evT[i] + 0.35, ease.outBack) : 0;
          const ay = Lp.axisY + 30;
          g.strokeStyle = hit ? RED : 'rgba(255,255,255,0.3)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x, ay); g.lineTo(x, ay - 14 - 22 * k); g.stroke();
          const fy = ay - 14 - 22 * k;
          g.fillStyle = hit ? RED : 'rgba(255,255,255,0.25)';
          g.beginPath(); g.moveTo(x, fy); g.lineTo(x + 30, fy + 9); g.lineTo(x, fy + 18); g.closePath(); g.fill();
          text(g, String(i + 1), x + 9, fy + 10, { size: 14, weight: 700, family: 'mono', color: hit ? WHITE : 'rgba(0,0,0,0.6)', baseline: 'middle' });
        });

        // readouts
        const readout = (rr, label, val, col) => {
          text(g, String(label || '').toUpperCase(), rr.x + 20, rr.y + 36, { size: portrait ? 22 : 18, weight: 700, family: 'mono', color: 'rgba(244,239,230,0.55)', maxW: rr.w - 40, tracking: 1 });
          const str = fmtNum(val), sz = lib.fitText(g, str, rr.w - 40, portrait ? 76 : sq ? 52 : 62, 20, 700, 'grotesk');
          text(g, str, rr.x + 20, rr.y + rr.h - 28, { size: sz, weight: 700, family: 'grotesk', color: col });
          g.fillStyle = col; g.fillRect(rr.x, rr.y + 16, 4, rr.h - 32);
        };
        readout(Lp.readA, p.labelA, fA(u) * sA, traceA);
        readout(Lp.readB, p.labelB, fB(u) * sB, traceB);

        // event log
        const lg = Lp.log, rows = K + 1, cols = sq ? 2 : 1, perCol = Math.ceil(rows / cols);
        const rh = sq ? (lg.h - 18) / Math.max(3, perCol) : Math.min(portrait ? 66 : 70, (lg.h - 30) / rows), lfs = portrait ? 28 : sq ? 22 : 24;
        for (let i = 0; i < rows; i++) {
          const isFinal = i === K, et = isFinal ? T1 : evT[i], hit = t >= et;
          const col = Math.floor(i / perCol), lr = { x: lg.x + (lg.w / cols) * col, w: lg.w / cols };
          const y = lg.y + (sq ? 9 : 18) + (i % perCol) * rh;
          const k = hit ? seg(t, et, et + 0.3, ease.outCubic) : 0;
          const active = hit && (isFinal || t < (i + 1 < K ? evT[i + 1] : T1));
          if (active) fillRoundRect(g, lr.x + 10, y, lr.w - 20, rh - 8, 8, rgba(isFinal ? RED : A, 0.16));
          const stamp = `-${fmtShort(win * (1 - (isFinal ? 1 : evU[i])))}`;
          text(g, stamp, lr.x + 26, y + rh / 2 - 4, { size: lfs * 0.8, weight: 400, family: 'mono', color: hit ? 'rgba(244,239,230,0.7)' : 'rgba(244,239,230,0.25)', baseline: 'middle' });
          const lx = lr.x + 26 + lfs * 0.8 * 0.62 * 7;
          if (hit) {
            lib.circle(g, lx, y + rh / 2 - 4, 7, isFinal ? RED : i % 2 ? AMBER : A);
            text(g, (isFinal ? p.finalEvent : events[i]).toUpperCase(), lx + 20, y + rh / 2 - 4, { size: lfs, weight: 700, family: 'grotesk', color: isFinal ? RED : WHITE, baseline: 'middle', maxW: lr.x + lr.w - lx - 40, alpha: k });
          } else {
            g.fillStyle = 'rgba(244,239,230,0.12)'; g.fillRect(lx - 7, y + rh / 2 - 8, (lr.x + lr.w - lx - 40) * (0.4 + 0.35 * noise1(i, 4)), 8);
          }
        }

        // warning banner
        evT.forEach((et, i) => {
          const k = lib.window01(t, et, Math.min(et + 1.5, i + 1 < K ? evT[i + 1] : T1), 0.12, 0.25);
          if (k <= 0) return;
          const blink = t < et + 0.6 ? (Math.floor((t - et) * 8) % 2 ? 0.5 : 1) : 1;
          const bs = portrait ? 46 : 52, label = events[i].toUpperCase();
          g.font = font(400, bs, 'condensed');
          const bw = Math.min(pA.w * 0.9, g.measureText(label).width + bs * 2.6), bh = bs * 1.7;
          // centred in the plot, unless the cursor and its value tag pass through it during the banner's life:
          // then it sits to the left of the cursor (when there is room)
          let bx = pA.x + pA.w / 2 - bw / 2;
          const lo = xU(pA, uAt(et)) - 150, hi = xU(pA, uAt(et + 1.5)) + 150; // the tag can sit on either side of the cursor
          if (bx < hi && bx + bw > lo && lo - 10 - bw >= pA.x + 8) bx = lo - 10 - bw;
          const by = pA.y + pA.h * 0.62 - bh / 2;
          g.save(); g.globalAlpha *= k; g.translate(0, (1 - k) * 12);
          fillRoundRect(g, bx, by, bw, bh, 10, rgba(RED, 0.92 * blink), WHITE, 3);
          const ix = bx + bs * 0.95, iy = by + bh / 2;
          g.fillStyle = WHITE; g.beginPath(); g.moveTo(ix, iy - bs * 0.42); g.lineTo(ix + bs * 0.48, iy + bs * 0.4); g.lineTo(ix - bs * 0.48, iy + bs * 0.4); g.closePath(); g.fill();
          g.fillStyle = RED; g.fillRect(ix - 3, iy - bs * 0.16, 6, bs * 0.3); g.fillRect(ix - 3, iy + bs * 0.2, 6, 6);
          text(g, label, bx + bs * 1.7, iy + 2, { size: bs, weight: 400, family: 'condensed', color: WHITE, baseline: 'middle', maxW: bw - bs * 2.1, tracking: 1 });
          g.restore();
        });

        // final marker + card
        if (done) {
          const k = seg(t, T1, T1 + 0.5, ease.outCubic);
          const fx = xU(pA, 1), endA = ptsA[NS];
          g.save(); g.globalAlpha *= k;
          g.strokeStyle = RED; g.lineWidth = 4; g.beginPath(); g.moveTo(fx, pA.y - 10); g.lineTo(fx, pB.y + pB.h + 10); g.stroke();
          g.fillStyle = RED; g.save(); g.translate(endA[0], endA[1]); g.rotate(Math.PI / 4); g.fillRect(-14, -14, 28, 28); g.restore();
          const pulse = (t - T1) % 1.2;
          lib.circle(g, endA[0], endA[1], 14 + pulse * 50, null, rgba(RED, Math.max(0, 0.8 - pulse * 0.7)), 3);
          g.restore();
          // card over the empty lower-left of the altitude panel
          const ck = seg(t, T1 + 0.35, T1 + 0.9, ease.outExpo);
          if (ck > 0) {
            const cw = pA.w * (portrait ? 0.78 : 0.62), chh = portrait ? 180 : sq ? 134 : 170;
            const cx = pA.x + 24, cy = pA.y + pA.h - chh - 12;
            g.save(); g.globalAlpha *= ck; g.translate(-(1 - ck) * 40, 0);
            fillRoundRect(g, cx, cy, cw, chh, 12, 'rgba(12,13,14,0.94)', RED, 3);
            g.fillStyle = RED; g.save(); g.translate(cx + 46, cy + chh / 2); g.rotate(Math.PI / 4); g.fillRect(-16, -16, 32, 32); g.restore();
            const fs1 = lib.fitText(g, p.finalEvent.toUpperCase(), cw - 120, portrait ? 76 : sq ? 62 : 80, 24, 400, 'condensed');
            text(g, p.finalEvent.toUpperCase(), cx + 88, cy + chh * 0.47, { size: fs1, weight: 400, family: 'condensed', color: WHITE, baseline: 'middle', tracking: 1 });
            text(g, `T-00:00.00  ·  ${String(p.recorderId || '').toUpperCase()}`, cx + 90, cy + chh * 0.8, { size: portrait ? 26 : 24, weight: 700, family: 'mono', color: rgba(RED, 0.95), baseline: 'middle', maxW: cw - 120 });
            // leader to the final point
            g.strokeStyle = rgba(RED, 0.8); g.lineWidth = 2.5; g.lineCap = 'butt';
            dashLine(g, cx + cw, cy + chh / 2, endA[0] - 18, endA[1], 6, 6);
            g.restore();
          }
        }
        g.globalAlpha = 1;
        g.drawImage(glare, 0, 0, W, H);
        const flash = done ? 1 - seg(t, T1, T1 + 0.35) : 0;
        if (flash > 0) { g.fillStyle = `rgba(255,240,230,${0.55 * flash})`; g.fillRect(s.x, s.y, s.w, s.h); }
        g.restore();
        g.restore();
        lib.vignette(g, W, H, 0.4);
        lib.grain(g, W, H, t, 0.05);
      },
    };
  },
};
