// Agent Swarm: an orchestrator hub boots, dispatches tasks to 2-6 agents along curved edges with
// travelling particles, each agent reports status + progress, and finished results stream back
// into the hub until the whole goal resolves into a result banner.

export default {
  id: 'agent-swarm',
  title: 'Agent Swarm',
  tagline: 'An orchestrator dispatches work to a team of agents, tracks every status chip, and pulls the results back together.',
  tech: '2d',
  captionBand: false, // too dense to squeeze: a caption moves the whole picture up instead
  duration: 14,
  mood: 'pulse',
  featured: true,
  palette: ['#060a12', '#0d1526', '#3ee6ff', '#7c6cff', '#a6ff4d', '#ffbe3d'],
  tags: ['agents', 'ai', 'orchestration', 'multi-agent', 'workflow', 'automation', 'diagram'],
  bestFor: ['Explaining multi-agent AI products', 'Workflow automation demos', 'Parallel pipeline walkthroughs'],
  poster: 11.8,
  fields: [
    { key: 'title', label: 'Headline', type: 'text', max: 48 },
    { key: 'goal', label: 'Orchestrator goal', type: 'text', max: 36 },
    { key: 'agents', label: 'Agent names', type: 'list', max: 6, maxLen: 16 },
    { key: 'tasks', label: 'Agent tasks (same order)', type: 'list', max: 6, maxLen: 30 },
    { key: 'result', label: 'Result line', type: 'text', max: 36 },
    { key: 'stat', label: 'Result stat', type: 'text', max: 12 },
    { key: 'statLabel', label: 'Stat label', type: 'text', max: 24 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'One goal. Six agents. Shipped by lunch.',
    goal: 'Ship the onboarding redesign',
    agents: ['Planner', 'Researcher', 'Designer', 'Coder', 'Tester', 'Reviewer'],
    tasks: ['Split goal into 14 steps', 'Mine 38 support tickets', 'Draft 3 flow variants', 'Write 6 components', 'Run 212 checks', 'Review diff + a11y'],
    result: 'PR ready to merge, all checks green',
    stat: '4m 12s',
    statLabel: 'end to end',
    accent: '#3ee6ff',
  },
  prompt: 'Make a 14-second Agent Swarm video titled "{title}": an orchestrator with the goal "{goal}" dispatches tasks to these agents: {agents}, each works on its task with a live status chip and progress bar, results flow back, and it lands on "{result}" with the stat {stat} {statLabel}.',
  sfx: (p) => {
    const n = Math.max(1, Math.min(6, (p.agents || []).length || 1));
    const cues = [{ t: 0.1, id: 'swell' }, { t: 0.5, id: 'glitch' }, { t: 1.6, id: 'whoosh' }];
    for (let i = 0; i < n; i++) cues.push({ t: 2.15 + i * 0.22, id: 'pop' });
    cues.push({ t: 6.2, id: 'tick' }, { t: 9.8, id: 'riser' }, { t: 10.5, id: 'impact' }, { t: 11.2, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fillRoundRect, roundRect, rgba, radialGlow, grain, vignette, wobble, mixColor, fitParagraph, fitText, TAU } = lib;
    const A = p.accent;
    const C = { bg: '#060a12', panel: '#0d1526', panel2: '#111c31', line: '#1c2b47', text: '#e7f0ff', dim: '#7086a8', violet: '#7c6cff', done: '#a6ff4d', run: '#ffbe3d', queue: '#5d7194' };
    const str = (v) => String(v ?? '');
    let names = (p.agents || []).map(str).slice(0, 6);
    if (!names.length) names = [''];
    const n = names.length;
    const tasks = names.map((_, i) => str((p.tasks || [])[i]));

    // ---------- timeline ----------
    const T = { boot: 0, dispatch: 1.6, gap: 0.22, travel: 0.55, allDone: 9.4, flash: 9.9, banner: 10.4 };
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => lib.hashString(names[a] + a) % 97 - lib.hashString(names[b] + b) % 97);
    const ag = names.map((name, i) => {
      const arrive = T.dispatch + i * T.gap + T.travel;
      const rank = order.indexOf(i);
      const done = 5.6 + (n > 1 ? (rank / (n - 1)) * 3.2 : 1.6);
      return { name, task: tasks[i], i, arrive, start: arrive + 0.35, done, seed: lib.hashString(name + i) };
    });

    // ---------- layout ----------
    const L = { pillH: 68, pillAbove: false };
    const square = !portrait && W / H < 1.2;
    if (portrait) {
      L.hub = { x: W / 2, y: safe.y + 352, r: 96 };
      L.pillY = L.hub.y + L.hub.r + 116;
      L.cardW = (safe.w - 90) / 2; L.cardH = 182; L.gapY = 26;
      L.banner = { w: safe.w, h: 170, x: safe.x, y: safe.y + safe.h - 170 };
      const rows = Math.ceil(n / 2), blockH = rows * L.cardH + (rows - 1) * L.gapY;
      const zoneTop = L.pillY + 34 + 26, zoneBot = L.banner.y - 36;
      const top = zoneTop + Math.max(0, (zoneBot - zoneTop - blockH) / 2);
      ag.forEach((a, i) => {
        const r = Math.floor(i / 2), c = i % 2, lastSolo = n % 2 === 1 && i === n - 1;
        a.w = L.cardW; a.h = L.cardH;
        a.x = lastSolo ? W / 2 - L.cardW / 2 : c === 0 ? safe.x : safe.x + safe.w - L.cardW;
        a.y = top + r * (L.cardH + L.gapY);
        a.side = lastSolo ? 'top' : c === 0 ? 'left' : 'right';
      });

    } else if (square) {
      // 1:1: goal pill on its own row under the headline, hub in the gap between two 3-card columns,
      // result banner on a full-width row at the bottom, all inside safe.
      L.pillAbove = true; L.pillH = 60;
      L.pillY = safe.y + 128;
      L.banner = { w: safe.w, h: 136, x: safe.x, y: safe.y + safe.h - 136 - 22 };
      const hubGap = 250;
      L.cardW = (safe.w - hubGap) / 2; L.cardH = 164; L.gapY = 18;
      const nl = Math.ceil(n / 2), nr = n - nl;
      const zoneTop = L.pillY + L.pillH / 2 + 30, zoneBot = L.banner.y - 26, mid = (zoneTop + zoneBot) / 2;
      L.hub = { x: W / 2, y: mid, r: 62 };
      const colY = (k, m) => { const tot = m * L.cardH + (m - 1) * L.gapY; return mid - tot / 2 + k * (L.cardH + L.gapY); };
      ag.forEach((a, i) => {
        const left = i % 2 === 0, k = Math.floor(i / 2);
        a.w = L.cardW; a.h = L.cardH;
        a.x = left ? safe.x : safe.x + safe.w - L.cardW;
        a.y = colY(k, left ? nl : nr);
        a.side = left ? 'left' : 'right';
      });
    } else {
      L.hub = { x: W / 2, y: H * 0.5, r: 108 };
      L.pillY = L.hub.y + L.hub.r + 108;
      L.cardW = 460; L.cardH = 168; L.gapY = 30;
      const nl = Math.ceil(n / 2), nr = n - nl;
      const colY = (k, m) => { const tot = m * L.cardH + (m - 1) * L.gapY; return H * 0.555 - tot / 2 + k * (L.cardH + L.gapY); };
      ag.forEach((a, i) => {
        const left = i % 2 === 0, k = Math.floor(i / 2);
        a.w = L.cardW; a.h = L.cardH;
        a.x = left ? safe.x : safe.x + safe.w - L.cardW;
        a.y = colY(k, left ? nl : nr);
        a.side = left ? 'left' : 'right';
      });
      L.banner = { w: Math.min(820, safe.w - 2 * L.cardW - 60), h: 176, x: 0, y: H * 0.775 };
      L.banner.x = W / 2 - L.banner.w / 2;
    }
    const hub = L.hub;
    // edges: cubic beziers from hub rim to the card's inner edge
    ag.forEach((a, i) => {
      let p0, p1, p2, p3;
      if (portrait) {
        const lane = (i - (n - 1) / 2) * 9;
        p0 = [hub.x + lane, L.pillY + 34];
        if (a.side === 'top') { p3 = [a.x + a.w / 2, a.y]; p1 = [p0[0], lerp(p0[1], p3[1], 0.6)]; p2 = [p3[0], lerp(p0[1], p3[1], 0.6)]; }
        else {
          const ex = a.side === 'left' ? a.x + a.w : a.x, ey = a.y + a.h / 2;
          p3 = [ex, ey]; p1 = [p0[0], ey - 10]; p2 = [lerp(p0[0], ex, 0.35), ey];
        }
      } else {
        const dir = a.side === 'left' ? -1 : 1;
        const ang = Math.atan2(a.y + a.h / 2 - hub.y, dir * 260);
        p0 = [hub.x + Math.cos(ang) * hub.r * 1.24, hub.y + Math.sin(ang) * hub.r * 1.24];
        const ex = a.side === 'left' ? a.x + a.w : a.x, ey = a.y + a.h / 2;
        p3 = [ex, ey];
        p1 = [lerp(p0[0], ex, 0.45), p0[1]]; p2 = [lerp(p0[0], ex, 0.55), ey];
      }
      a.bz = [p0, p1, p2, p3];
      // dense polyline for drawing
      a.pts = Array.from({ length: 41 }, (_, k) => bez(a.bz, k / 40));
    });
    function bez(b, u) {
      const v = 1 - u, a0 = v * v * v, a1 = 3 * v * v * u, a2 = 3 * v * u * u, a3 = u * u * u;
      return [b[0][0] * a0 + b[1][0] * a1 + b[2][0] * a2 + b[3][0] * a3, b[0][1] * a0 + b[1][1] * a1 + b[2][1] * a2 + b[3][1] * a3];
    }

    // text fits (cached)
    const mc = lib.makeCanvas(8, 8).getContext('2d');
    const titleMaxW = portrait || square ? safe.w : safe.w * 0.8;
    const titleFit = fitParagraph(mc, str(p.title), titleMaxW, portrait ? 190 : 84, portrait ? 76 : 66, 26, 700, 'grotesk', 1.06, portrait ? 3 : 1);
    // one shared name size, so a single long agent name does not make its card look different from the rest
    const nameFit = Math.min(...ag.map((a) => fitText(mc, a.name || ' ', a.w - 200, portrait ? 36 : 34, 16, 700, 'grotesk')));
    const nameS = ag.map(() => nameFit);
    const taskS = ag.map((a) => fitText(mc, a.task, a.w - 52, portrait ? 24 : 23, 12, 500, 'mono'));
    const goalW = portrait ? safe.w * 0.86 : 560;
    const goalS = fitText(mc, str(p.goal), goalW - 90, portrait ? 34 : 30, 14, 600, 'grotesk');

    // background star/data field (static positions)
    const R = lib.rng(lib.hashString(str(p.goal) + n));
    const dust = Array.from({ length: 90 }, () => ({ x: R() * W, y: R() * H, z: R(), s: R.range(0.6, 2.2) }));

    // ---------- state ----------
    const prog = (a, t) => { // 0..1 progress with small deterministic stalls
      const u = seg(t, a.start, a.done);
      return clamp(u - Math.sin(u * TAU * 2) * 0.05 * (1 - u) + (lib.noise1(u * 6, a.seed % 50) - 0.5) * 0.03 * Math.sin(u * Math.PI));
    };
    const status = (a, t) => (t < a.start ? 'queued' : t < a.done ? 'running' : 'done');
    const statusCol = (s) => (s === 'done' ? C.done : s === 'running' ? C.run : C.queue);
    const STATUS_LABEL = { queued: 'QUEUED', running: 'RUNNING', done: 'DONE' };

    // ---------- painters ----------
    const glyph = (g, k, x, y, s, col) => {
      g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * 0.1; g.lineCap = 'round'; g.lineJoin = 'round';
      switch (k % 6) {
        case 0: for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x - s * 0.3, y - s * 0.28 + i * s * 0.28, s * 0.06, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - s * 0.12, y - s * 0.28 + i * s * 0.28); g.lineTo(x + s * 0.38, y - s * 0.28 + i * s * 0.28); g.stroke(); } break;
        case 1: g.beginPath(); g.arc(x - s * 0.08, y - s * 0.08, s * 0.26, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(x + s * 0.12, y + s * 0.12); g.lineTo(x + s * 0.36, y + s * 0.36); g.stroke(); break;
        case 2: g.beginPath(); g.moveTo(x - s * 0.34, y + s * 0.34); g.lineTo(x - s * 0.22, y - s * 0.02); g.lineTo(x + s * 0.2, y - s * 0.38); g.lineTo(x + s * 0.38, y - s * 0.2); g.lineTo(x + s * 0.02, y + s * 0.22); g.closePath(); g.stroke(); break;
        case 3: g.beginPath(); g.moveTo(x - s * 0.14, y - s * 0.3); g.lineTo(x - s * 0.38, y); g.lineTo(x - s * 0.14, y + s * 0.3); g.moveTo(x + s * 0.14, y - s * 0.3); g.lineTo(x + s * 0.38, y); g.lineTo(x + s * 0.14, y + s * 0.3); g.stroke(); break;
        case 4: g.beginPath(); g.moveTo(x, y - s * 0.38); g.lineTo(x + s * 0.32, y - s * 0.24); g.lineTo(x + s * 0.28, y + s * 0.12); g.lineTo(x, y + s * 0.38); g.lineTo(x - s * 0.28, y + s * 0.12); g.lineTo(x - s * 0.32, y - s * 0.24); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.12, y); g.lineTo(x - s * 0.02, y + s * 0.1); g.lineTo(x + s * 0.15, y - s * 0.1); g.stroke(); break;
        default: g.beginPath(); g.moveTo(x - s * 0.4, y); g.quadraticCurveTo(x, y - s * 0.4, x + s * 0.4, y); g.quadraticCurveTo(x, y + s * 0.4, x - s * 0.4, y); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.12, 0, TAU); g.fill();
      }
      g.restore();
    };
    const dot = (g, x, y, r, col, a = 1) => { radialGlow(g, x, y, r * 4, col, 0.5 * a); lib.circle(g, x, y, r, rgba(col, a)); lib.circle(g, x, y, r * 0.45, rgba('#ffffff', a)); };
    const particleOn = (g, a, u, col, size, trail = 7, rev = false) => {
      for (let k = trail; k >= 0; k--) {
        const uu = clamp(u - (rev ? -1 : 1) * k * 0.022);
        if ((uu <= 0 && !rev) || (uu >= 1 && rev)) continue;
        const [x, y] = bez(a.bz, uu);
        if (k === 0) dot(g, x, y, size, col);
        else lib.circle(g, x, y, size * (1 - k / (trail + 2)), rgba(col, 0.5 * (1 - k / (trail + 1))));
      }
    };

    const drawBackground = (g, t, cam) => {
      const grd = g.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, Math.hypot(W, H) * 0.7);
      grd.addColorStop(0, '#0c1630'); grd.addColorStop(0.55, '#070c18'); grd.addColorStop(1, '#04060b');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      // perspective grid floor (parallax layer)
      g.save();
      g.globalAlpha = 0.5;
      const hor = portrait ? H * 0.3 : H * 0.42, vpx = W / 2 + cam.px * 0.4;
      g.strokeStyle = rgba(A, 0.07); g.lineWidth = 1.5;
      for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(vpx + i * 20, hor); g.lineTo(vpx + i * (portrait ? 160 : 240), H); g.stroke(); }
      const scroll = (t * 0.25) % 1;
      for (let j = 0; j < 14; j++) { const f = Math.pow((j + scroll) / 14, 2.2); const y = lerp(hor, H, f); g.strokeStyle = rgba(A, 0.1 * f); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.restore();
      // fade the floor into the sky
      const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, 'rgba(6,10,18,1)'); fg.addColorStop(portrait ? 0.3 : 0.42, 'rgba(6,10,18,0.9)'); fg.addColorStop(1, 'rgba(6,10,18,0)');
      g.fillStyle = fg; g.fillRect(0, 0, W, H);
      // data dust (two parallax depths)
      for (const d of dust) {
        const x = (d.x + cam.px * (0.3 + d.z) + t * (6 + d.z * 14)) % W, y = d.y + cam.py * (0.3 + d.z);
        g.fillStyle = rgba(d.z > 0.6 ? A : C.violet, 0.15 + 0.35 * d.z * (0.6 + 0.4 * Math.sin(t * 2 + d.x)));
        g.fillRect(x, y, d.s, d.s);
      }
      radialGlow(g, hub.x, hub.y, (portrait ? 700 : 820), A, 0.12 + 0.05 * Math.sin(t * 1.7));
      radialGlow(g, portrait ? W * 0.1 : W * 0.12, H * 0.15, 700, C.violet, 0.12);
    };

    const drawHub = (g, t) => {
      const boot = seg(t, 0.05, 1.0, ease.outBack), bootA = seg(t, 0.05, 0.4);
      if (bootA <= 0) return;
      const { x, y, r } = hub;
      const doneN = ag.filter((a) => t >= a.done).length;
      const agg = ag.reduce((s, a) => s + (t < a.start ? 0 : prog(a, t)), 0) / n;
      const fin = seg(t, T.flash, T.flash + 0.5);
      g.save(); g.globalAlpha = bootA;
      // shock rings (boot + finish)
      [[0.05, A], [T.flash, C.done]].forEach(([t0, col]) => {
        const k = seg(t, t0, t0 + 1.2, ease.outCubic);
        if (k > 0 && k < 1) lib.circle(g, x, y, r + k * (portrait ? 520 : 640), null, rgba(col, 0.55 * (1 - k)), 3 + 6 * (1 - k));
      });
      // halo + rotating dashed orbit
      radialGlow(g, x, y, r * 3, fin > 0 ? mixColor(A, C.done, fin) : A, 0.35 + 0.2 * fin);
      g.save(); g.translate(x, y); g.rotate(t * 0.5);
      g.setLineDash([10, 14]); g.strokeStyle = rgba(A, 0.5); g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, r * 1.43 * boot, 0, TAU); g.stroke();
      g.rotate(-t * 1.3); g.setLineDash([2, 10]); g.strokeStyle = rgba(C.violet, 0.8); g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, r * 1.61 * boot, 0, TAU); g.stroke();
      g.restore();
      // aggregate progress ring
      lib.ring(g, x, y, r * 1.2 * boot, agg, fin > 0 ? mixColor(A, C.done, fin) : A, Math.max(5, r * 0.075), 'rgba(255,255,255,.08)');
      // hex core
      g.save(); g.translate(x, y); g.scale(boot, boot);
      g.shadowColor = rgba(A, 0.6); g.shadowBlur = 50;
      lib.polygon(g, 0, 0, r, 6, Math.PI / 6);
      const cg = g.createLinearGradient(-r, -r, r, r); cg.addColorStop(0, mixColor('#13233f', A, 0.25)); cg.addColorStop(1, '#0a1222');
      g.fillStyle = cg; g.fill(); g.shadowBlur = 0;
      g.strokeStyle = rgba(fin > 0 ? C.done : A, 0.9); g.lineWidth = 3; g.stroke();
      lib.polygon(g, 0, 0, r * 0.78, 6, Math.PI / 6); g.strokeStyle = rgba(A, 0.2); g.lineWidth = 1.5; g.stroke();
      // counter
      text(g, `${doneN}/${n}`, 0, -6, { size: r * 0.5, weight: 700, family: 'mono', color: fin > 0 ? C.done : '#ffffff', align: 'center', baseline: 'middle' });
      // 6 orbiting satellites inside core
      for (let k = 0; k < 6; k++) { const an = t * 1.2 + (k * TAU) / 6; lib.circle(g, Math.cos(an) * r * 0.62, Math.sin(an) * r * 0.62 + 0, 3.5, rgba(k < doneN ? C.done : A, 0.9)); }
      text(g, `${Math.round(agg * 100)}%`, 0, r * 0.36, { size: r * 0.2, weight: 600, family: 'mono', color: rgba('#cfe3ff', 0.7), align: 'center', baseline: 'middle' });
      g.restore();
      g.restore();
      // goal pill
      const gk = seg(t, 0.6, 1.2, ease.outCubic);
      if (gk > 0 && str(p.goal)) {
        const gy = L.pillY, ph = L.pillH;
        // short stem hub -> pill
        g.fillStyle = rgba(A, 0.5);
        if (L.pillAbove) g.fillRect(x - 1.5, gy + ph / 2, 3, Math.max(0, y - r * 1.24 - (gy + ph / 2)));
        else g.fillRect(x - 1.5, y + r * 1.24, 3, Math.max(0, gy - ph / 2 - (y + r * 1.24)));
        g.save(); g.globalAlpha = gk; g.translate(0, (1 - gk) * 16);
        g.font = font(600, goalS, 'grotesk'); const tw = Math.min(goalW - 90, g.measureText(str(p.goal)).width), pw = tw + 96;
        fillRoundRect(g, x - pw / 2, gy - ph / 2, pw, ph, ph / 2, 'rgba(10,18,34,.92)', rgba(A, 0.55), 2);
        // target icon
        lib.circle(g, x - pw / 2 + 38, gy, 13, null, A, 2.5); lib.circle(g, x - pw / 2 + 38, gy, 5, A);
        text(g, lib.typewriter(str(p.goal), seg(t, 0.75, 1.8)), x - pw / 2 + 64, gy + 1, { size: goalS, weight: 600, family: 'grotesk', color: C.text, baseline: 'middle', maxW: goalW - 90 });
        g.restore();
      }
    };

    const drawEdges = (g, t) => {
      ag.forEach((a, i) => {
        const t0 = T.dispatch + i * T.gap, dk = seg(t, t0, t0 + T.travel, ease.inOutCubic);
        if (dk <= 0) return;
        const s = status(a, t), col = s === 'done' ? C.done : A;
        // base wire + bright drawn part
        g.save(); g.shadowColor = rgba(col, 0.6); g.shadowBlur = 14;
        lib.polyline(g, a.pts, dk, { color: rgba(col, s === 'done' ? 0.55 : 0.35), width: 3 });
        g.restore();
        lib.polyline(g, a.pts, dk, { color: rgba('#ffffff', 0.08), width: 1 });
        // dispatch packet
        if (dk < 1) particleOn(g, a, dk, A, 7, 9);
        // working chatter: small packets ping-pong while running
        if (s === 'running') {
          for (let k = 0; k < 2; k++) {
            const ph = lib.fract((t - a.start) * 0.55 + k * 0.5 + (a.seed % 10) / 10);
            particleOn(g, a, k ? 1 - ph : ph, k ? C.violet : A, 4.5, 5, !!k);
          }
        }
        // results stream home
        const rk = seg(t, a.done, a.done + 0.9, ease.inOutSine);
        if (rk > 0 && rk < 1) for (let k = 0; k < 3; k++) { const u = clamp(1 - (rk * 1.25 - k * 0.12)); if (u < 1 && u > 0) particleOn(g, a, u, C.done, 7 - k, 7, true); }
        // endpoint sockets
        const [ex, ey] = a.bz[3], [sx, sy] = a.bz[0];
        lib.circle(g, sx, sy, 5 * dk, col);
        if (dk >= 1) lib.circle(g, ex, ey, 6, col);
      });
    };

    const drawCard = (g, a, t) => {
      const k = seg(t, a.arrive - 0.08, a.arrive + 0.45, ease.outBack), ka = seg(t, a.arrive - 0.08, a.arrive + 0.2);
      if (ka <= 0) return;
      const s = status(a, t), col = statusCol(s), pr = t < a.start ? 0 : prog(a, t);
      const doneK = seg(t, a.done, a.done + 0.4, ease.outCubic);
      const { x, y, w, h } = a;
      g.save(); g.globalAlpha = ka;
      const cx = x + w / 2, cy = y + h / 2; g.translate(cx, cy); g.scale(lerp(0.7, 1, k), lerp(0.7, 1, k)); g.translate(-cx, -cy);
      // body
      g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
      const bg = g.createLinearGradient(x, y, x, y + h); bg.addColorStop(0, C.panel2); bg.addColorStop(1, C.panel);
      fillRoundRect(g, x, y, w, h, 18, bg); g.restore();
      g.save(); g.shadowColor = rgba(col, 0.5 * (s === 'queued' ? 0.2 : 1)); g.shadowBlur = 26;
      fillRoundRect(g, x, y, w, h, 18, null, rgba(col, s === 'queued' ? 0.35 : 0.75), 2); g.restore();
      // done flash
      if (doneK > 0 && doneK < 1) fillRoundRect(g, x, y, w, h, 18, rgba(C.done, 0.25 * (1 - doneK)));
      // icon tile
      const ix = x + 22, iy = y + 22, is = 70;
      const tg = g.createLinearGradient(ix, iy, ix + is, iy + is); tg.addColorStop(0, rgba(col, 0.28)); tg.addColorStop(1, rgba(C.violet, 0.18));
      fillRoundRect(g, ix, iy, is, is, 14, tg, rgba(col, 0.5), 1.5);
      glyph(g, a.i, ix + is / 2, iy + is / 2, 40, s === 'queued' ? C.dim : '#ffffff');
      // name + status chip
      text(g, a.name, ix + is + 18, iy + 22, { size: nameS[a.i], weight: 700, family: 'grotesk', color: C.text, baseline: 'middle', maxW: w - 150 - 20 });
      const chip = STATUS_LABEL[s];
      g.font = font(700, 17, 'mono'); const chw = g.measureText(chip).width + 40;
      const chx = ix + is + 18, chy = iy + 44;
      fillRoundRect(g, chx, chy, chw, 30, 15, rgba(col, 0.16), rgba(col, 0.6), 1.2);
      if (s === 'running') { g.save(); g.translate(chx + 15, chy + 15); g.rotate(t * 7); g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 1.4); g.stroke(); g.restore(); }
      else lib.circle(g, chx + 15, chy + 15, 5, col);
      text(g, chip, chx + 27, chy + 16, { size: 17, weight: 700, family: 'mono', color: col, baseline: 'middle', tracking: 1 });
      // percent (swaps for a check badge when done)
      text(g, `${Math.round(pr * 100)}%`, x + w - 22, iy + 22, { size: 26, weight: 700, family: 'mono', color: s === 'queued' ? C.dim : col, align: 'right', baseline: 'middle', alpha: 1 - doneK });
      // task line
      text(g, a.task, x + 24, y + h - 46, { size: taskS[a.i], weight: 500, family: 'mono', color: s === 'queued' ? C.dim : '#b9c8e3', baseline: 'middle', maxW: w - 48 });
      // progress bar (segmented)
      const bx = x + 24, by = y + h - 22, bw = w - 48, bh = 8;
      fillRoundRect(g, bx, by, bw, bh, 4, 'rgba(255,255,255,.07)');
      if (pr > 0) {
        const pg = g.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, rgba(col, 0.6)); pg.addColorStop(1, col);
        fillRoundRect(g, bx, by, Math.max(bh, bw * pr), bh, 4, pg);
        if (s === 'running') { const sx = bx + ((t * 260 + a.seed % 200) % Math.max(1, bw * pr)); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(sx, by, 18, bh); }
      }
      // done check badge
      if (doneK > 0) {
        const bxr = x + w - 40, byr = iy + 22;
        g.save(); g.translate(bxr, byr); const sc = ease.outBack(clamp(doneK)); g.scale(sc, sc);
        lib.circle(g, 0, 0, 19, C.done);
        g.strokeStyle = '#0a1a05'; g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-2, 5); g.lineTo(7, -5); g.stroke();
        g.restore();
      }
      g.restore();
    };

    const drawBanner = (g, t) => {
      const k = seg(t, T.banner, T.banner + 0.6, ease.outBack), ka = seg(t, T.banner, T.banner + 0.25);
      if (ka <= 0) return;
      const { x, y, w, h } = L.banner;
      g.save(); g.globalAlpha = ka;
      g.translate(x + w / 2, y + h / 2); g.scale(lerp(0.8, 1, k), lerp(0.8, 1, k)); g.translate(-x - w / 2, -y - h / 2);
      g.save(); g.shadowColor = rgba(C.done, 0.35); g.shadowBlur = 60; g.shadowOffsetY = 10;
      const bg = g.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, '#0f2214'); bg.addColorStop(1, '#0c1526');
      fillRoundRect(g, x, y, w, h, 24, bg); g.restore();
      fillRoundRect(g, x, y, w, h, 24, null, rgba(C.done, 0.7), 2.5);
      // sheen
      g.save(); roundRect(g, x, y, w, h, 24); g.clip(); g.globalAlpha = 0.12;
      const sx = x - 200 + (w + 400) * seg(t, T.banner + 0.3, T.banner + 1.4, ease.inOutCubic);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(sx, y); g.lineTo(sx + 80, y); g.lineTo(sx - 20, y + h); g.lineTo(sx - 100, y + h); g.closePath(); g.fill(); g.restore();
      // check
      const cx = x + 62, cy = y + h / 2;
      lib.circle(g, cx, cy, 34, C.done);
      g.strokeStyle = '#0a1a05'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - 15, cy); g.lineTo(cx - 4, cy + 11); g.lineTo(cx + 16, cy - 11); g.stroke();
      // stat block on the right
      const hasStat = str(p.stat) || str(p.statLabel);
      const statW = hasStat ? Math.min(w * 0.28, portrait ? 280 : 200) : 0;
      const tx = x + 114, tw = w - 114 - statW - (hasStat ? 46 : 30);
      const rf = fitParagraph(g, str(p.result), tw, h - 44, portrait ? 46 : 42, 18, 700, 'grotesk', 1.1, 2);
      rf.lines.forEach((ln, i) => text(g, ln, tx, cy + (i - (rf.lines.length - 1) / 2) * rf.lineHeight + 2, { size: rf.size, weight: 700, family: 'grotesk', color: '#f2fff0', baseline: 'middle', maxW: tw }));
      if (hasStat) {
        const sx0 = x + w - statW - 24;
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(sx0 - 22, y + 28, 2, h - 56);
        const ss = fitText(g, str(p.stat), statW, portrait ? 60 : 52, 18, 700, 'mono');
        text(g, str(p.stat), sx0, cy - 10, { size: ss, weight: 700, family: 'mono', color: A, baseline: 'middle', maxW: statW });
        text(g, str(p.statLabel), sx0, cy + ss * 0.5 + 12, { size: portrait ? 24 : 21, weight: 600, family: 'grotesk', color: C.dim, baseline: 'middle', maxW: statW });
      }
      g.restore();
    };

    return {
      draw(g, t) {
        const pull = seg(t, 1.1, 2.5, ease.inOutCubic);
        const cam = { px: wobble(t, 0.15, 2) * 30, py: wobble(t, 0.15, 5) * 20, zoom: lerp(1.45, 1, pull) * (1 + 0.035 * seg(t, 0, 14, ease.inOutSine) + 0.02 * seg(t, T.flash, T.flash + 1.5, ease.outCubic)) };
        drawBackground(g, t, cam);
        const sh = lib.shake(t, T.flash, 7, 0.45, 3);
        g.save();
        const fy = lerp(hub.y, H * 0.52, pull);
        g.translate(W / 2 + sh[0], H * 0.52 + sh[1]); g.scale(cam.zoom, cam.zoom); g.translate(-W / 2 + cam.px * 0.15, -fy + cam.py * 0.15);
        drawEdges(g, t);
        drawHub(g, t);
        ag.forEach((a) => drawCard(g, a, t));
        drawBanner(g, t);
        g.restore();

        // headline (screen-space, steady)
        const words = str(p.title);
        titleFit.lines.forEach((ln, i) => {
          const k = seg(t, 0.25 + i * 0.15, 1.0 + i * 0.15, ease.outExpo);
          const y = safe.y + titleFit.lineHeight * (i + 0.8);
          text(g, ln, W / 2, y + (1 - k) * 34, { size: titleFit.size, weight: 700, family: 'grotesk', color: '#f3f8ff', align: 'center', alpha: k, tracking: -titleFit.size * 0.02, maxW: titleMaxW });
        });
        if (!words) { /* nothing */ }
        // thin accent rule under headline
        const rk = seg(t, 0.8, 1.6, ease.inOutCubic);
        if (rk > 0) { const ry = safe.y + titleFit.lineHeight * (titleFit.lines.length + 0.25); const rw = 140 * rk; g.fillStyle = A; g.fillRect(W / 2 - rw / 2, ry, rw, 4); }

        vignette(g, W, H, 0.55);
        grain(g, W, H, t, 0.05);
      },
    };
  },
};
