// Sports Telestrator: a broadcast-style tactical breakdown. A top-down pitch (or court) with player discs
// running a scripted play; the action freezes, and an analyst's telestrator pen circles the overload, draws the
// switch arrow, scribbles the late run and shades the space. Play resumes to the finish, then a final freeze
// shows the full ball path with the play name and a counting stat for the held thumbnail.
export default {
  id: 'telestrator',
  title: 'Sports Telestrator',
  tagline: 'A play runs on a top-down pitch, freezes, and a telestrator pen circles, arrows and scribbles the breakdown.',
  tech: '2d',
  duration: 12,
  mood: 'tense',
  poster: 11.3,
  palette: ['#2f7d3b', '#e8433a', '#1f4e9c', '#ffd400', '#0c1410'],
  tags: ['sports', 'tactics', 'analysis', 'football', 'basketball', 'telestrator', 'broadcast', 'breakdown'],
  bestFor: ['Match and play breakdowns', 'Coaching and strategy explainers', 'Any "how it happened" step-by-step'],
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 32 },
    { key: 'playName', label: 'Play name', type: 'text', max: 32 },
    { key: 'notes', label: 'Pen notes (overload, switch, run)', type: 'list', max: 3, maxLen: 14 },
    { key: 'statValue', label: 'Stat value', type: 'number', min: 0, max: 999 },
    { key: 'statLabel', label: 'Stat label', type: 'text', max: 36 },
    { key: 'accent', label: 'Pen colour', type: 'color' },
    { key: 'home', label: 'Attacking team', type: 'color' },
    { key: 'away', label: 'Defending team', type: 'color' },
    { key: 'sport', label: 'Surface', type: 'select', options: [{ value: 'pitch', label: 'Football pitch' }, { value: 'court', label: 'Basketball court' }] },
  ],
  defaults: {
    kicker: 'Match analysis / 2nd half',
    playName: 'Overload left, switch right',
    notes: ['Overload', 'Switch', 'Late run'],
    statValue: 0.64,
    statLabel: 'Chance quality (xG)',
    accent: '#ffd400',
    home: '#e8433a',
    away: '#1f4e9c',
    sport: 'pitch',
  },
  prompt: 'Make a 12-second Sports Telestrator breakdown of "{playName}": the play runs, freezes, the pen circles the {notes}, play resumes to the finish, and it ends on {statValue} {statLabel}.',
  sfx: () => [{ t: 0.1, id: 'whoosh' }, { t: 0.8, id: 'click' }, { t: 2.0, id: 'click' }, { t: 4.0, id: 'shutter' }, { t: 4.4, id: 'tick' }, { t: 5.3, id: 'tick' }, { t: 6.3, id: 'tick' }, { t: 7.8, id: 'whoosh' }, { t: 9.6, id: 'impact' }, { t: 10.3, id: 'shutter' }, { t: 10.8, id: 'cash' }],

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, rng, makeCanvas, TAU, font, noise1, smoothPath, polyline } = lib;
    const A = p.accent, HC = p.home, AC = p.away;
    const court = p.sport === 'court';
    const notes = (p.notes || []).map((s) => String(s || '').trim());
    const playName = String(p.playName || '').trim();
    const kicker = String(p.kicker || '').trim();
    const statLabel = String(p.statLabel || '').trim();
    const sv = Number(p.statValue) || 0;
    const statDec = Number.isInteger(sv) ? 0 : sv < 10 ? 2 : 1;

    // ---------- surface geometry (world px at zoom 1) ----------
    const LEN = court ? 28.65 : 105, WID = court ? 15.24 : 68; // metres
    // tactical cam: the attacked goal is always at the top. Landscape frames the attacking half, portrait the whole length.
    const square = !portrait && W / H < 1.3;
    const fit = portrait ? Math.min((W * 0.92) / WID, (H * 0.86) / LEN) : Math.min((H * 0.88) / (LEN * 0.5), (W * (square ? 0.9 : 0.66)) / WID);
    const discK = square && !court ? 1.15 : 1; // slightly larger pitch discs on the square canvas (court discs are already big)
    const PL = LEN * fit, PW = WID * fit; // pitch length / width in px
    const worldW = PW, worldH = PL;
    // normalized (X along length toward the attacked goal, Y across) -> world px
    const toW = (X, Y) => [Y * PW, (1 - X) * PL];
    const m2 = (mm) => mm * fit; // metres -> px

    // ---------- pre-rendered surface ----------
    const APRON = court ? '#1f2b3d' : '#1f5a2a';
    const SS = portrait ? 1.5 : 1.3; // supersample so camera zoom stays crisp
    const pad = 90;
    const surf = makeCanvas((worldW + pad * 2) * SS, (worldH + pad * 2) * SS);
    {
      const g = surf.getContext('2d'); g.scale(SS, SS); g.translate(pad, pad);
      const r = rng(5);
      if (!court) {
        g.fillStyle = APRON; g.fillRect(-pad, -pad, worldW + pad * 2, worldH + pad * 2);
        const bands = 14;
        for (let i = 0; i < bands; i++) {
          g.fillStyle = i % 2 ? '#2f7d3b' : '#2a7336';
          g.fillRect(-pad, (i / bands) * worldH, worldW + pad * 2, worldH / bands + 1);
        }
        // mottled turf
        for (let i = 0; i < 2600; i++) { g.fillStyle = rgba(r() < 0.5 ? '#000000' : '#ffffff', r.range(0.02, 0.05)); g.fillRect(r.range(-pad, worldW + pad), r.range(-pad, worldH + pad), r.range(2, 6), r.range(2, 6)); }
      } else {
        g.fillStyle = APRON; g.fillRect(-pad, -pad, worldW + pad * 2, worldH + pad * 2);
        g.fillStyle = '#c98f55'; g.fillRect(-12, -12, worldW + 24, worldH + 24);
        const plank = 9;
        g.save(); g.beginPath(); g.rect(-12, -12, worldW + 24, worldH + 24); g.clip();
        for (let x = -pad; x < worldW + pad; x += plank) for (let y = -pad; y < worldH + pad; y += r.range(80, 200)) {
          const len = r.range(80, 200);
          g.fillStyle = rgba(r() < 0.5 ? '#7a4a22' : '#f2c58e', r.range(0.05, 0.16));
          g.fillRect(x, y, plank - 1, len);
        }
        g.strokeStyle = 'rgba(90,50,20,.12)'; g.lineWidth = 1;
        for (let x = -pad; x < worldW + pad; x += plank) { g.beginPath(); g.moveTo(x, -pad); g.lineTo(x, worldH + pad); g.stroke(); }
        g.restore();
        // painted keys in the home colour
        g.fillStyle = rgba(HC, 0.55);
        const key = (X0, dir) => { const a = toW(X0, 0.5 - 2.44 / WID), b = toW(X0 + dir * 5.8 / LEN, 0.5 + 2.44 / WID); g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); };
        key(0, 1); key(1, -1);
      }
      // line markings
      g.strokeStyle = 'rgba(255,255,255,.88)'; g.lineWidth = court ? 3 : 3.5; g.lineJoin = 'round';
      const line = (pts) => { g.beginPath(); pts.forEach(([X, Y], i) => { const [x, y] = toW(X, Y); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
      const arc = (X, Y, rad, a0, a1) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = lerp(a0, a1, i / 40); const [x, y] = toW(X + (Math.cos(a) * rad) / LEN, Y + (Math.sin(a) * rad) / WID); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
      line([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]);
      line([[0.5, 0], [0.5, 1]]);
      if (!court) {
        arc(0.5, 0.5, 9.15, 0, TAU);
        for (const [X0, d] of [[0, 1], [1, -1]]) {
          const bx = X0 + d * 16.5 / LEN, by = 20.16 / WID, sx = X0 + d * 5.5 / LEN, sy = 9.16 / WID;
          line([[X0, 0.5 - by], [bx, 0.5 - by], [bx, 0.5 + by], [X0, 0.5 + by]]);
          line([[X0, 0.5 - sy], [sx, 0.5 - sy], [sx, 0.5 + sy], [X0, 0.5 + sy]]);
          const ps = X0 + d * 11 / LEN, [px, py] = toW(ps, 0.5); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 4, 0, TAU); g.fill();
          arc(ps, 0.5, 9.15, d > 0 ? -0.93 : Math.PI - 0.93, d > 0 ? 0.93 : Math.PI + 0.93);
          // goal frame + net
          const gy = 3.66 / WID, gd = X0 - d * 2 / LEN;
          g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
          for (let k = 0; k <= 10; k++) line([[X0, 0.5 - gy + (k / 10) * gy * 2], [gd, 0.5 - gy + (k / 10) * gy * 2]]);
          for (let k = 0; k <= 3; k++) line([[lerp(X0, gd, k / 3), 0.5 - gy], [lerp(X0, gd, k / 3), 0.5 + gy]]);
          g.restore();
          g.lineWidth = 6; line([[X0, 0.5 - gy], [gd, 0.5 - gy], [gd, 0.5 + gy], [X0, 0.5 + gy]]); g.lineWidth = 3.5;
        }
        for (const [X, Y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) arc(X, Y, 1, 0, TAU);
      } else {
        arc(0.5, 0.5, 1.8, 0, TAU);
        for (const [X0, d] of [[0, 1], [1, -1]]) {
          const kx = X0 + d * 5.8 / LEN, ky = 2.44 / WID;
          line([[X0, 0.5 - ky], [kx, 0.5 - ky], [kx, 0.5 + ky], [X0, 0.5 + ky]]);
          arc(kx, 0.5, 1.8, d > 0 ? -Math.PI / 2 : Math.PI / 2, d > 0 ? Math.PI / 2 : Math.PI * 1.5);
          const hx = X0 + d * 1.6 / LEN;
          // three-point line: corner straights + arc
          const r3 = 6.75, cy = (WID / 2 - 0.9) / WID, ang = Math.asin((WID / 2 - 0.9) / r3), cx3 = hx + d * (Math.cos(ang) * r3) / LEN;
          line([[X0, 0.5 - cy], [cx3, 0.5 - cy]]); line([[X0, 0.5 + cy], [cx3, 0.5 + cy]]);
          arc(hx, 0.5, r3, d > 0 ? -ang : Math.PI - ang, d > 0 ? ang : Math.PI + ang);
          // hoop + backboard
          const [hxp, hyp] = toW(hx, 0.5); g.strokeStyle = '#ff7a2f'; g.lineWidth = 4; g.beginPath(); g.arc(hxp, hyp, m2(0.23), 0, TAU); g.stroke();
          g.strokeStyle = '#ffffff'; g.lineWidth = 6; line([[X0 + d * 1.2 / LEN, 0.5 - 0.9 / WID], [X0 + d * 1.2 / LEN, 0.5 + 0.9 / WID]]); g.lineWidth = 3;
        }
      }
    }

    // ---------- the play (normalized coordinates, play clock pc in seconds) ----------
    const P = (X, Y) => [X, Y];
    // path keys: [pc, X, Y]
    const roster = court ? [
      { id: 'h2', team: 'h', n: 3, keys: [[0, 0.62, 0.12], [3.5, 0.74, 0.1], [6.4, 0.78, 0.12]] },
      { id: 'h3', team: 'h', n: 7, keys: [[0, 0.7, 0.24], [3.5, 0.78, 0.22], [6.4, 0.8, 0.24]] },
      { id: 'h4', team: 'h', n: 10, keys: [[0, 0.6, 0.4], [3.5, 0.68, 0.32], [6.4, 0.7, 0.34]] },
      { id: 'h5', team: 'h', n: 11, keys: [[0, 0.68, 0.86], [4.0, 0.74, 0.86], [4.9, 0.8, 0.84], [5.5, 0.86, 0.78], [6.4, 0.87, 0.76]] },
      { id: 'h6', team: 'h', n: 9, keys: [[0, 0.66, 0.6], [4.0, 0.72, 0.62], [5.5, 0.88, 0.52], [6.4, 0.92, 0.5]] },
      { id: 'd1', team: 'a', n: 4, keys: [[0, 0.82, 0.3], [4.0, 0.84, 0.2], [6.4, 0.88, 0.32]] },
      { id: 'd2', team: 'a', n: 5, keys: [[0, 0.84, 0.48], [4.0, 0.86, 0.36], [6.4, 0.9, 0.44]] },
      { id: 'd3', team: 'a', n: 2, keys: [[0, 0.82, 0.68], [4.0, 0.84, 0.52], [6.4, 0.88, 0.6]] },
      { id: 'd4', team: 'a', n: 6, keys: [[0, 0.72, 0.3], [4.0, 0.76, 0.24], [6.4, 0.78, 0.3]] },
      { id: 'd5', team: 'a', n: 8, keys: [[0, 0.72, 0.6], [4.0, 0.74, 0.42], [6.4, 0.8, 0.58]] },
    ] : [
      { id: 'h1', team: 'h', n: 6, keys: [[0, 0.6, 0.48], [4.0, 0.64, 0.42], [6.4, 0.66, 0.44]] },
      { id: 'h2', team: 'h', n: 3, keys: [[0, 0.64, 0.1], [2.6, 0.74, 0.08], [6.4, 0.78, 0.1]] },
      { id: 'h3', team: 'h', n: 7, keys: [[0, 0.74, 0.2], [3.5, 0.8, 0.2], [6.4, 0.82, 0.22]] },
      { id: 'h4', team: 'h', n: 10, keys: [[0, 0.68, 0.32], [3.5, 0.76, 0.3], [6.4, 0.78, 0.32]] },
      { id: 'h5', team: 'h', n: 11, keys: [[0, 0.74, 0.86], [4.0, 0.8, 0.86], [4.9, 0.84, 0.84], [5.5, 0.9, 0.78], [6.4, 0.91, 0.76]] },
      { id: 'h6', team: 'h', n: 9, keys: [[0, 0.76, 0.58], [4.0, 0.8, 0.62], [5.5, 0.93, 0.5], [6.4, 0.95, 0.47]] },
      { id: 'd1', team: 'a', n: 2, keys: [[0, 0.9, 0.26], [4.0, 0.9, 0.18], [6.4, 0.92, 0.3]] },
      { id: 'd2', team: 'a', n: 5, keys: [[0, 0.91, 0.42], [4.0, 0.91, 0.32], [6.4, 0.94, 0.42]] },
      { id: 'd3', team: 'a', n: 4, keys: [[0, 0.91, 0.58], [4.0, 0.91, 0.46], [6.4, 0.94, 0.54]] },
      { id: 'd4', team: 'a', n: 3, keys: [[0, 0.9, 0.74], [4.0, 0.9, 0.6], [6.4, 0.92, 0.7]] },
      { id: 'd5', team: 'a', n: 8, keys: [[0, 0.8, 0.34], [4.0, 0.82, 0.24], [6.4, 0.84, 0.32]] },
      { id: 'd6', team: 'a', n: 6, keys: [[0, 0.8, 0.6], [4.0, 0.82, 0.44], [6.4, 0.86, 0.56]] },
      { id: 'gk', team: 'a', n: 1, keys: [[0, 0.985, 0.5], [4.0, 0.985, 0.46], [5.9, 0.98, 0.5], [6.4, 0.985, 0.53]] },
    ];
    const byId = Object.fromEntries(roster.map((r) => [r.id, r]));
    const posAt = (pl, pc) => {
      const k = pl.keys; if (pc <= k[0][0]) return P(k[0][1], k[0][2]);
      for (let i = 0; i < k.length - 1; i++) if (pc <= k[i + 1][0]) { const f = ease.inOutSine((pc - k[i][0]) / (k[i + 1][0] - k[i][0])); return P(lerp(k[i][1], k[i + 1][1], f), lerp(k[i][2], k[i + 1][2], f)); }
      const l = k[k.length - 1]; return P(l[1], l[2]);
    };
    const goalPt = court ? P(1 - 1.6 / LEN, 0.5) : P(1.008, 0.46);
    // ball events: hold (carrier) or pass (from carrier to receiver, with an arc height)
    const ev = court ? [
      { a: 0, b: 0.9, hold: 'h4' }, { a: 0.9, b: 1.5, from: 'h4', to: 'h2', hgt: 0.2 }, { a: 1.5, b: 2.3, hold: 'h2' },
      { a: 2.3, b: 2.9, from: 'h2', to: 'h3', hgt: 0.2 }, { a: 2.9, b: 4.0, hold: 'h3' },
      { a: 4.0, b: 4.9, from: 'h3', to: 'h5', hgt: 1 }, { a: 4.9, b: 5.5, hold: 'h5' }, { a: 5.5, b: 5.95, from: 'h5', to: 'h6', hgt: 0.4 },
      { a: 5.95, b: 6.35, from: 'h6', toPt: goalPt, hgt: 0.8 }, { a: 6.35, b: 99, at: goalPt },
    ] : [
      { a: 0, b: 0.7, hold: 'h1' }, { a: 0.7, b: 1.3, from: 'h1', to: 'h4', hgt: 0.15 }, { a: 1.3, b: 2.0, hold: 'h4' },
      { a: 2.0, b: 2.6, from: 'h4', to: 'h2', hgt: 0.15 }, { a: 2.6, b: 3.0, hold: 'h2' }, { a: 3.0, b: 3.5, from: 'h2', to: 'h3', hgt: 0.15 }, { a: 3.5, b: 4.0, hold: 'h3' },
      { a: 4.0, b: 4.9, from: 'h3', to: 'h5', hgt: 1 }, { a: 4.9, b: 5.5, hold: 'h5' }, { a: 5.5, b: 5.95, from: 'h5', to: 'h6', hgt: 0.5 },
      { a: 5.95, b: 6.3, from: 'h6', toPt: goalPt, hgt: 0.25 }, { a: 6.3, b: 99, at: goalPt },
    ];
    const ballAt = (pc) => {
      const e = ev.find((x) => pc >= x.a && pc < x.b) || ev[ev.length - 1];
      if (e.at) return { pt: e.at, h: 0 };
      if (e.hold) { const q = posAt(byId[e.hold], pc); return { pt: P(q[0] + 0.006, q[1] + 0.004), h: 0 }; }
      const f = (pc - e.a) / (e.b - e.a), s = posAt(byId[e.from], e.a), d = e.toPt || posAt(byId[e.to], e.b);
      return { pt: P(lerp(s[0], d[0], f), lerp(s[1], d[1], f)), h: Math.sin(Math.PI * f) * e.hgt };
    };
    // full ball route (for the final summary trail)
    const route = []; for (let pc = court ? 0.0 : 0.0; pc <= 6.35; pc += 0.05) route.push(ballAt(pc).pt);

    // play clock: runs, freezes for the telestrator, resumes, freezes at the end
    const TF = 4.0, TR = 7.8, TEND = TR + 2.4;
    const playClock = (t) => (t < TF ? t : t < TR ? TF : t < TEND ? TF + (t - TR) : TF + (TEND - TR));
    const frozen = (t) => (t >= TF && t < TR) || t >= TEND;

    // ---------- camera ----------
    const camKeys = portrait ? [
      { t: 0, X: 0.74, Y: 0.5, z: 1.3 }, { t: 1.3, X: 0.76, Y: 0.5, z: 1.17 }, { t: 4.0, X: 0.79, Y: 0.5, z: 1.2 }, { t: 5.3, X: 0.78, Y: 0.5, z: 1.17 },
      { t: 7.8, X: 0.79, Y: 0.5, z: 1.17 }, { t: 9.7, X: 0.83, Y: 0.5, z: 1.24 }, { t: 10.6, X: 0.8, Y: 0.5, z: 1.16 },
    ] : [
      { t: 0, X: 0.74, Y: 0.5, z: 1.12 }, { t: 1.3, X: 0.75, Y: 0.5, z: 1.0 }, { t: 4.0, X: 0.78, Y: 0.44, z: 1.1 }, { t: 5.3, X: 0.76, Y: 0.5, z: 1.0 },
      { t: 7.8, X: 0.77, Y: 0.5, z: 1.0 }, { t: 9.7, X: 0.83, Y: 0.5, z: 1.12 }, { t: 10.6, X: 0.755, Y: 0.5, z: 0.98 },
    ];
    const camAt = (t) => {
      let i = 0; while (i < camKeys.length - 1 && t > camKeys[i + 1].t) i++;
      const a = camKeys[i], b = camKeys[Math.min(i + 1, camKeys.length - 1)], f = a === b ? 0 : ease.inOutCubic(clamp((t - a.t) / (b.t - a.t)));
      return { X: lerp(a.X, b.X, f), Y: lerp(a.Y, b.Y, f), z: lerp(a.z, b.z, f) };
    };
    // screen center for the camera focus (portrait leaves room for the lower panel)
    const SC = portrait ? [W / 2, H * 0.37] : [W / 2, H * 0.52];
    let cam = camAt(0);
    const toS = (pt) => { const [wx, wy] = toW(pt[0], pt[1]), [fx, fy] = toW(cam.X, cam.Y); return [SC[0] + (wx - fx) * cam.z, SC[1] + (wy - fy) * cam.z]; };

    // ---------- telestrator helpers ----------
    const pen = (g, pts, k, width = 7) => {
      if (k <= 0 || pts.length < 2) return null;
      g.save(); g.shadowColor = rgba(A, 0.7); g.shadowBlur = 14;
      polyline(g, pts, k, { color: rgba('#000000', 0.35), width: width + 5 });
      const head = polyline(g, pts, k, { color: A, width });
      g.restore();
      return head;
    };
    const ellipsePts = (cx, cy, rx, ry, rot, seed) => {
      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const a = -2.2 + (i / 64) * TAU * 1.1, w = 1 + (noise1(i * 0.35, seed) - 0.5) * 0.12 + (i / 64) * 0.08;
        const x = Math.cos(a) * rx * w, y = Math.sin(a) * ry * w;
        pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
      }
      return pts;
    };
    const arrowHead = (g, tip, from, k, size = 30) => {
      if (k <= 0) return;
      const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = size * ease.outBack(clamp(k));
      g.save(); g.shadowColor = rgba(A, 0.7); g.shadowBlur = 14; g.strokeStyle = A; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tip[0] - Math.cos(a - 0.5) * s, tip[1] - Math.sin(a - 0.5) * s); g.lineTo(tip[0], tip[1]); g.lineTo(tip[0] - Math.cos(a + 0.5) * s, tip[1] - Math.sin(a + 0.5) * s); g.stroke();
      g.restore();
    };
    // pen notes: each sits on a dark plate and is placed at the first candidate spot (in preference order) that
    // keeps clear of the player discs, the shaded zone, the other notes and the pen strokes.
    const mctx = makeCanvas(8, 8).getContext('2d');
    const noteBox = (str) => {
      const base = portrait ? 44 : square ? 36 : 42;
      const s = Math.min(base, fitText(mctx, str, portrait ? W * 0.42 : W * 0.24, base, 16, 400, 'marker'));
      mctx.font = font(400, s, 'marker');
      return { s, w: mctx.measureText(str).width + s * 0.9, h: s * 1.5 };
    };
    const overlapArea = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const placeNote = (box, cands, obstacles, strokes) => {
      let best = null;
      cands.forEach(([cx, cy], i) => {
        const x0 = clamp(cx - box.w / 2, safe.x, safe.x + safe.w - box.w), y0 = clamp(cy - box.h / 2, safe.y + 60, safe.y + safe.h - box.h);
        const r = { x0, y0, x1: x0 + box.w, y1: y0 + box.h };
        // stay near the mark it labels: distance from the first (preferred) spot costs too
        let cost = i * 30 + Math.hypot(x0 + box.w / 2 - cands[0][0], y0 + box.h / 2 - cands[0][1]) * 6;
        for (const o of obstacles) cost += overlapArea(r, o) * (o.w || 1);
        for (const q of strokes) if (q[0] > r.x0 - 4 && q[0] < r.x1 + 4 && q[1] > r.y0 - 4 && q[1] < r.y1 + 4) cost += 500;
        if (!best || cost < best.cost) best = { ...r, cost };
      });
      return best;
    };
    const drawNote = (g, str, box, r, k) => {
      if (!str || k <= 0 || !r) return;
      const kk = ease.outBack(clamp(k)), cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      g.save(); g.globalAlpha = clamp(k * 1.6); g.translate(cx, cy); g.rotate(-0.05); g.scale(lerp(0.7, 1, kk), lerp(0.7, 1, kk));
      g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
      lib.fillRoundRect(g, -box.w / 2, -box.h / 2, box.w, box.h, 8, 'rgba(8,12,10,.86)');
      g.shadowColor = 'transparent';
      g.fillStyle = A; g.fillRect(-box.w / 2, -box.h / 2, 6, box.h);
      text(g, str, 3, 2, { size: box.s, weight: 400, family: 'marker', color: A, align: 'center', baseline: 'middle' });
      g.restore();
    };
    const NB = notes.map((n) => (n ? noteBox(n) : null));

    const drawPlayer = (g, pl, pc, k, highlight) => {
      const q = posAt(pl, pc), [x, y] = toS(q), r = (court ? 0.62 : 1.5) * fit * cam.z * discK;
      const col = pl.team === 'h' ? HC : AC;
      // motion trail
      if (!frozen(lastT)) {
        g.save(); g.strokeStyle = rgba(col, 0.35); g.lineWidth = r * 0.5; g.lineCap = 'round'; g.beginPath();
        for (let i = 0; i <= 8; i++) { const [tx, ty] = toS(posAt(pl, Math.max(0, pc - i * 0.08))); i ? g.lineTo(tx, ty) : g.moveTo(tx, ty); }
        g.stroke(); g.restore();
      }
      const s = r * ease.outBack(clamp(k));
      if (s <= 0.5) return;
      if (highlight > 0) { g.save(); g.strokeStyle = rgba(A, 0.9 * highlight); g.lineWidth = 4; g.beginPath(); g.arc(x, y, s * (1.55 + 0.15 * Math.sin(lastT * 6)), 0, TAU); g.stroke(); g.restore(); }
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fillStyle = col; g.fill(); g.restore();
      g.lineWidth = Math.max(2, s * 0.14); g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.stroke();
      text(g, String(pl.n), x, y + s * 0.04, { size: s * 0.95, weight: 800, color: lib.onColor(col), align: 'center', baseline: 'middle' });
    };

    let lastT = 0;
    const mono = 'mono';
    return {
      draw(g, t) {
        lastT = t;
        cam = camAt(t);
        const pc = playClock(t);
        g.fillStyle = APRON; g.fillRect(0, 0, W, H);
        // surface
        {
          const [ox, oy] = toS(P(1, 0)); // screen position of world px (0,0)
          g.save(); g.translate(ox, oy); g.scale(cam.z / SS, cam.z / SS); g.drawImage(surf, -pad * SS, -pad * SS); g.restore();
        }
        // freeze grade: dim + slight cool wash
        const fr = Math.max(seg(t, TF, TF + 0.25) * (1 - seg(t, TR - 0.2, TR)), seg(t, TEND, TEND + 0.3));
        // shaded "space" zone (drawn under the players)
        const zk = seg(t, 6.6, 7.1, ease.outCubic) * (1 - seg(t, TR, TR + 0.5));
        if (zk > 0) {
          const z = court ? [P(0.8, 0.66), P(0.97, 0.62), P(0.97, 0.94), P(0.8, 0.98)] : [P(0.84, 0.66), P(0.99, 0.62), P(0.99, 0.95), P(0.84, 0.99)];
          const zp = z.map(toS);
          g.save(); g.globalAlpha = 0.28 * zk; g.fillStyle = A; g.beginPath(); zp.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
          g.globalAlpha = 0.5 * zk; g.clip(); g.strokeStyle = A; g.lineWidth = 3;
          const minX = Math.min(...zp.map((q) => q[0])), maxX = Math.max(...zp.map((q) => q[0])), minY = Math.min(...zp.map((q) => q[1])), maxY = Math.max(...zp.map((q) => q[1]));
          for (let d = minX - (maxY - minY); d < maxX; d += 22) { g.beginPath(); g.moveTo(d, maxY); g.lineTo(d + (maxY - minY), minY); g.stroke(); }
          g.restore();
        }
        // players + ball
        const appear = (i) => seg(t, 0.05 + i * 0.04, 0.45 + i * 0.04);
        const hl5 = seg(t, 5.1, 5.5) * (1 - seg(t, TR + 1.2, TR + 1.6));
        roster.forEach((pl, i) => drawPlayer(g, pl, pc, appear(i), pl.id === 'h5' ? hl5 : 0));
        const b = ballAt(pc), [bx, by] = toS(b.pt), br = (court ? 0.24 : 0.5) * fit * cam.z * 1.5 * (1 + b.h * 0.6);
        if (t > 0.3) {
          g.save(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(bx + b.h * 18, by + b.h * 26, br, br * 0.7, 0, 0, TAU); g.fill(); g.restore();
          g.beginPath(); g.arc(bx, by - b.h * 22, br, 0, TAU); g.fillStyle = court ? '#e0762f' : '#ffffff'; g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
        }
        // goal flash ring
        const gk = seg(t, TR + 2.15, TR + 2.9);
        if (gk > 0 && gk < 1) { const [gx, gy] = toS(goalPt); g.save(); g.strokeStyle = rgba(A, 1 - gk); g.lineWidth = 8; g.beginPath(); g.arc(gx, gy, 20 + gk * 160, 0, TAU); g.stroke(); g.restore(); }

        if (fr > 0) { g.fillStyle = `rgba(8,14,22,${0.28 * fr})`; g.fillRect(0, 0, W, H); }

        // ---------- telestrator marks over the freeze ----------
        const out = 1 - seg(t, TR - 0.1, TR + 0.4);
        if (t > TF && out > 0) {
          g.save(); g.globalAlpha = out;
          // 1) circle the overload
          const ids = court ? ['h2', 'h3', 'h4', 'd1', 'd4'] : ['h2', 'h3', 'h4', 'd5', 'd1'];
          const cl = ids.map((id) => toS(posAt(byId[id], TF)));
          const cx = cl.reduce((s, q) => s + q[0], 0) / cl.length, cy = cl.reduce((s, q) => s + q[1], 0) / cl.length;
          const rx = Math.max(...cl.map((q) => Math.abs(q[0] - cx))) + 46, ry = Math.max(...cl.map((q) => Math.abs(q[1] - cy))) + 50;
          // keep the hand-drawn ring on screen: squeeze it inside the frame edges
          const L0 = Math.max(cx - rx, 26), R0 = Math.min(cx + rx, W - 26), T0 = Math.max(cy - ry, safe.y + 50), B0 = Math.min(cy + ry, H - 26);
          const ecx = (L0 + R0) / 2, ecy = (T0 + B0) / 2, erx = (R0 - L0) / 2, ery = (B0 - T0) / 2;
          const k1 = seg(t, 4.3, 5.0, ease.inOutQuad);
          pen(g, ellipsePts(ecx, ecy, erx, ery, -0.12, 3), k1);
          // 2) the switch arrow
          const s0 = toS(posAt(byId.h3, TF)), s1 = toS(posAt(byId.h5, 4.9));
          const mid = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2], dx = s1[0] - s0[0], dy = s1[1] - s0[1], len = Math.hypot(dx, dy) || 1;
          const bend = -0.25;
          const ctrl = [mid[0] - (dy / len) * len * bend, mid[1] + (dx / len) * len * bend];
          const curve = []; for (let i = 0; i <= 40; i++) { const u = i / 40; curve.push([(1 - u) * (1 - u) * s0[0] + 2 * (1 - u) * u * ctrl[0] + u * u * s1[0], (1 - u) * (1 - u) * s0[1] + 2 * (1 - u) * u * ctrl[1] + u * u * s1[1]]); }
          const k2 = seg(t, 5.3, 6.0, ease.inOutQuad);
          pen(g, curve, k2);
          arrowHead(g, s1, curve[36], seg(t, 5.95, 6.2));
          const ap = curve[20];
          const nx = ctrl[0] - mid[0], ny = ctrl[1] - mid[1], nl = Math.hypot(nx, ny) || 1;
          // 3) the late run (freehand squiggle)
          const r0 = toS(posAt(byId.h6, TF)), r1 = toS(posAt(byId.h6, 5.5));
          const run = []; for (let i = 0; i <= 30; i++) { const u = i / 30, nx = -(r1[1] - r0[1]), ny = r1[0] - r0[0], nl = Math.hypot(nx, ny) || 1, w = Math.sin(u * Math.PI * 3) * 14 * (1 - u * 0.5); run.push([lerp(r0[0], r1[0], u) + (nx / nl) * w, lerp(r0[1], r1[1], u) + (ny / nl) * w]); }
          const k3 = seg(t, 6.2, 6.8, ease.inOutQuad);
          g.save(); g.setLineDash([16, 12]); pen(g, run, k3, 6); g.restore();
          arrowHead(g, r1, run[27], seg(t, 6.75, 7.0), 24);
          // notes: obstacles are every player disc, the ball, the shaded zone and the chrome bars; strokes are the pen marks
          const pr = (court ? 0.62 : 1.5) * fit * cam.z * discK * 1.35;
          const obstacles = roster.map((pl) => { const [x, y] = toS(posAt(pl, TF)); return { x0: x - pr, y0: y - pr, x1: x + pr, y1: y + pr, w: 12 }; });
          { const zp = (court ? [P(0.8, 0.66), P(0.97, 0.62), P(0.97, 0.94), P(0.8, 0.98)] : [P(0.84, 0.66), P(0.99, 0.62), P(0.99, 0.95), P(0.84, 0.99)]).map(toS);
            obstacles.push({ x0: Math.min(...zp.map((q) => q[0])), y0: Math.min(...zp.map((q) => q[1])), x1: Math.max(...zp.map((q) => q[0])), y1: Math.max(...zp.map((q) => q[1])), w: 2 }); }
          const ring = ellipsePts(ecx, ecy, erx, ery, -0.12, 3);
          const strokes = [...ring, ...curve, ...run];
          const notePlan = [
            { i: 0, k: seg(t, 4.8, 5.2), at: (b) => [[ecx - erx * 0.2, ecy - ery - b.h * 0.7], [ecx + erx * 0.5, ecy - ery - b.h * 0.7], [ecx - erx * 0.9, ecy - ery - b.h * 0.7], [ecx, ecy + ery + b.h * 0.7], [ecx - erx - b.w * 0.55, ecy]] },
            { i: 1, k: seg(t, 5.7, 6.1), at: (b) => {
              // slide along the switch arc (middle first), on the outside of the bend, then the inside
              const out = [];
              for (const d of [0.95, -0.95, 1.7, -1.7, 2.5, -2.5]) for (const u of [20, 15, 25, 11, 29, 7, 33]) {
                const q = curve[u], qa = curve[u - 1], qb = curve[u + 1], tx = qb[0] - qa[0], ty = qb[1] - qa[1], tl = Math.hypot(tx, ty) || 1;
                let px = -ty / tl, py = tx / tl; if (px * nx + py * ny < 0) { px = -px; py = -py; }
                out.push([q[0] + px * b.h * d, q[1] + py * b.h * d]);
              }
              return out;
            } },
            { i: 2, k: seg(t, 6.7, 7.1), at: (b) => [[r0[0] + b.w * 0.25, r0[1] + b.h * 1.25], [r0[0], r0[1] + b.h * 1.3], [r0[0] - b.w * 0.25, r0[1] + b.h * 1.25], [r0[0] + b.w * 0.6 + 30, r0[1] + b.h * 0.4], [r1[0] - b.w * 0.6 - 24, r1[1]], [r1[0], r1[1] - b.h * 1.1], [(r0[0] + r1[0]) / 2 - b.w * 0.6 - 30, (r0[1] + r1[1]) / 2]] },
          ];
          const done = [];
          notePlan.forEach(({ i, k, at }) => {
            const b = NB[i]; if (!b) return;
            const r = placeNote(b, at(b), [...obstacles, ...done.map((d) => ({ x0: d.x0 - 16, y0: d.y0 - 16, x1: d.x1 + 16, y1: d.y1 + 16, w: 12 }))], strokes);
            done.push(r);
            drawNote(g, notes[i], b, r, k);
          });
          g.restore();
        }

        // ---------- final summary: full ball route ----------
        const rk = seg(t, TEND + 0.1, TEND + 1.0, ease.inOutCubic);
        if (rk > 0) {
          const pts = route.map(toS);
          g.save(); g.setLineDash([2, 14]); g.lineCap = 'round'; pen(g, pts, rk, 6); g.restore();
          ev.filter((e) => e.from).forEach((e, i) => {
            const q = toS(posAt(byId[e.from], e.a)), k = seg(rk, i / 7, i / 7 + 0.2, ease.outBack);
            if (k > 0) { g.beginPath(); g.arc(q[0], q[1] - 0, 9 * k, 0, TAU); g.fillStyle = A; g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke(); }
          });
        }

        // ---------- broadcast chrome ----------
        const ck = seg(t, 0.2, 0.7, ease.outCubic);
        const ks = portrait ? 30 : 26;
        if (ck > 0) {
          g.save(); g.globalAlpha = ck;
          g.font = font(700, ks, mono); const kw = Math.min(g.measureText(kicker.toUpperCase()).width, safe.w * 0.6);
          if (kicker) {
            lib.fillRoundRect(g, safe.x, safe.y - ks * 0.9, kw + 60, ks * 1.8, 4, 'rgba(8,12,10,.82)');
            g.fillStyle = A; g.fillRect(safe.x, safe.y - ks * 0.9, 8, ks * 1.8);
            text(g, kicker.toUpperCase(), safe.x + 30, safe.y, { size: ks, weight: 700, family: mono, color: '#ffffff', baseline: 'middle', tracking: 2, maxW: kw });
          }
          // play clock + state glyph (pause bars while frozen, play triangle while running)
          const clock = `00:${pc.toFixed(1).padStart(4, '0')}`;
          const cw2 = portrait ? 230 : 210, cx2 = safe.x + safe.w - cw2;
          lib.fillRoundRect(g, cx2, safe.y - ks * 0.9, cw2, ks * 1.8, 4, 'rgba(8,12,10,.82)');
          g.fillStyle = frozen(t) ? A : '#ffffff';
          if (frozen(t)) { g.fillRect(cx2 + 22, safe.y - ks * 0.45, 7, ks * 0.9); g.fillRect(cx2 + 35, safe.y - ks * 0.45, 7, ks * 0.9); }
          else { g.beginPath(); g.moveTo(cx2 + 22, safe.y - ks * 0.45); g.lineTo(cx2 + 42, safe.y); g.lineTo(cx2 + 22, safe.y + ks * 0.45); g.closePath(); g.fill(); }
          text(g, clock, cx2 + cw2 - 18, safe.y, { size: ks, weight: 700, family: mono, color: '#ffffff', align: 'right', baseline: 'middle' });
          g.restore();
        }
        // scrub bar with freeze markers
        const sb = { x: safe.x, y: portrait ? H * 0.655 : safe.y + safe.h + 30, w: safe.w };
        const sbk = seg(t, 0.4, 1.0) * (1 - seg(t, TEND, TEND + 0.4));
        if (sbk > 0) {
          g.save(); g.globalAlpha = sbk;
          g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(sb.x, sb.y, sb.w, 6);
          g.fillStyle = '#ffffff'; g.fillRect(sb.x, sb.y, sb.w * (pc / 6.4), 6);
          [TF].forEach((f) => { g.fillStyle = A; g.fillRect(sb.x + sb.w * (f / 6.4) - 3, sb.y - 8, 6, 22); });
          g.restore();
        }
        // freeze flash
        const fl = Math.max(1 - seg(t, TF, TF + 0.18), 1 - seg(t, TEND, TEND + 0.18)) * (t >= TF ? 1 : 0) * ((t < TF + 0.18) || (t >= TEND && t < TEND + 0.18) ? 1 : 0);
        if (fl > 0) { g.fillStyle = `rgba(255,255,255,${0.45 * fl})`; g.fillRect(0, 0, W, H); }

        // ---------- final lower third + stat ----------
        const lk = seg(t, TEND + 0.2, TEND + 0.8, ease.outExpo);
        if (lk > 0) {
          if (portrait) {
            const px = safe.x, pw = safe.w, py = H * 0.66, ph = H * 0.84 - py - 10;
            g.save(); g.globalAlpha = clamp(lk); g.translate(0, (1 - lk) * 60);
            lib.fillRoundRect(g, px, py, pw, ph, 10, 'rgba(8,12,10,.9)');
            g.fillStyle = A; g.fillRect(px, py, pw * lk, 8);
            const np = fitParagraph(g, playName.toUpperCase(), pw - 60, ph * 0.48, 92, 30, 400, 'bebas', 0.98, 2);
            balanceName(g, np, pw - 60);
            np.lines.forEach((ln, i) => text(g, ln, px + 30, py + 40 + np.size * 0.82 + i * np.lineHeight, { size: np.size, weight: 400, family: 'bebas', color: '#ffffff', tracking: 1 }));
            const sy = py + ph - 44;
            const vs = Math.min(96, fitText(g, countUp(sv, seg(t, TEND + 0.4, TEND + 1.1, ease.outCubic)), pw * 0.4, 96, 30, 400, 'condensed'));
            const vw = text(g, countUp(sv, seg(t, TEND + 0.4, TEND + 1.1, ease.outCubic)), px + 30, sy, { size: vs, weight: 400, family: 'condensed', color: A });
            text(g, statLabel, px + 30 + vw + 24, sy - vs * 0.18, { size: 32, weight: 600, color: 'rgba(255,255,255,.85)', maxW: pw - vw - 90 });
            g.restore();
          } else {
            const px = safe.x, py = safe.y + safe.h - 150, pw = W * 0.5, ph = 170;
            g.save(); g.globalAlpha = clamp(lk); g.translate((1 - lk) * -80, 0);
            lib.fillRoundRect(g, px, py, pw, ph, 8, 'rgba(8,12,10,.9)');
            g.fillStyle = A; g.fillRect(px, py, 10, ph);
            const np = fitParagraph(g, playName.toUpperCase(), pw - 70, ph - 50, 84, 26, 400, 'bebas', 0.98, 2);
            balanceName(g, np, pw - 70);
            const top = py + (ph - np.lines.length * np.lineHeight) / 2;
            np.lines.forEach((ln, i) => text(g, ln, px + 40, top + np.size * 0.8 + i * np.lineHeight, { size: np.size, weight: 400, family: 'bebas', color: '#ffffff', tracking: 1 }));
            g.restore();
            // stat card, right side
            const sk2 = seg(t, TEND + 0.45, TEND + 1.0, ease.outExpo);
            if (sk2 > 0) {
              const cw = W * 0.26, cx = safe.x + safe.w - cw, cy = py;
              g.save(); g.globalAlpha = clamp(sk2); g.translate((1 - sk2) * 80, 0);
              lib.fillRoundRect(g, cx, cy, cw, ph, 8, A);
              const val = countUp(sv, seg(t, TEND + 0.4, TEND + 1.1, ease.outCubic));
              const vs = Math.min(100, fitText(g, countUp(sv, 1), cw - 60, 100, 30, 400, 'condensed'));
              text(g, val, cx + 30, cy + 30 + vs * 0.85, { size: vs, weight: 400, family: 'condensed', color: lib.onColor(A) });
              text(g, statLabel, cx + 30, cy + ph - 24, { size: 30, weight: 700, color: lib.onColor(A), maxW: cw - 60 });
              g.restore();
            }
          }
        }
        // broadcast replay wipe for the hook: a skewed accent band sweeps across
        const wk = seg(t, 0, 0.5, ease.inOutSine);
        if (wk > 0 && wk < 1) {
          const bx = lerp(W * 0.05, W * 1.5, wk), bw = W * 0.35, sk = H * 0.35;
          g.save();
          g.fillStyle = 'rgba(8,12,10,.92)'; g.beginPath(); g.moveTo(bx - bw - W, 0); g.lineTo(bx - bw, 0); g.lineTo(bx - bw - sk, H); g.lineTo(bx - bw - sk - W, H); g.closePath();
          if (wk < 0.02) g.fill();
          g.fillStyle = A; g.beginPath(); g.moveTo(bx - bw, 0); g.lineTo(bx, 0); g.lineTo(bx - sk, H); g.lineTo(bx - bw - sk, H); g.closePath(); g.fill();
          g.fillStyle = 'rgba(8,12,10,.72)'; g.beginPath(); g.moveTo(bx, 0); g.lineTo(W * 2, 0); g.lineTo(W * 2, H); g.lineTo(bx - sk, H); g.closePath(); g.fill();
          g.restore();
        }
        lib.vignette(g, W, H, 0.35);
        lib.grain(g, W, H, t, 0.04);
      },
    };
    // two-line play names are re-wrapped to even widths (no lone last word)
    function balanceName(g, np, maxW) {
      const str = playName.toUpperCase();
      if (np.lines.length < 2 || np.lines.join(' ') !== str.split(/\s+/).filter(Boolean).join(' ')) return;
      g.save(); g.font = font(400, np.size, 'bebas'); const bl = lib.balanceLines(g, str, maxW); g.restore();
      if (bl.length === np.lines.length) np.lines = bl;
    }
    function countUp(v, k) { return lib.countUp(v, k, { decimals: statDec }); }
  },
};
