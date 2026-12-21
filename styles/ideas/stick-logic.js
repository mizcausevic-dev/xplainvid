// Stick Logic: a crisp stick figure acts out a concept on a white stage. A wall slams down in front of it,
// gets cut into columns, the columns slide into a staircase and the figure hops up step by step to a flag.
// One accent colour does all the pointing; everything else is black line on white.
import { arcPts, strokePts, fitBalanced } from './_shared.js';

// ---------- stick-figure rig ----------
// Angles are radians measured from "straight down"; positive rotates toward the facing direction.
// sh/el = shoulder/elbow for [front, back] arm; hip/kn = hip/knee for [front, back] leg.
const POSE = {
  stand: { lean: 0.03, head: 0.05, sh: [0.2, -0.16], el: [0.18, 0.12], hip: [0.1, -0.08], kn: [0.04, 0.04] },
  shock: { lean: -0.2, head: -0.22, sh: [2.35, -2.1], el: [0.5, -0.45], hip: [0.32, -0.22], kn: [0.25, 0.05] },
  think: { lean: 0.0, head: -0.32, sh: [1.05, -0.3], el: [2.15, 0.6], hip: [0.12, -0.1], kn: [0.05, 0.05] },
  point: { lean: 0.06, head: -0.18, sh: [2.05, -0.25], el: [0.05, 0.25], hip: [0.18, -0.12], kn: [0.05, 0.05] },
  crouch: { lean: 0.42, head: 0.1, sh: [-0.75, -0.95], el: [0.35, 0.3], hip: [1.05, 0.75], kn: [1.75, 1.45] },
  air: { lean: 0.16, head: -0.1, sh: [2.3, 1.7], el: [0.25, 0.35], hip: [1.0, 0.15], kn: [1.25, 0.55] },
  cheer: { lean: -0.06, head: -0.2, sh: [2.75, -2.7], el: [0.12, -0.12], hip: [0.2, -0.2], kn: [0.04, 0.04] },
};
const L2 = (a, b, k) => a + (b - a) * k;
function mixPose(a, b, k) {
  return {
    lean: L2(a.lean, b.lean, k), head: L2(a.head, b.head, k),
    sh: [L2(a.sh[0], b.sh[0], k), L2(a.sh[1], b.sh[1], k)], el: [L2(a.el[0], b.el[0], k), L2(a.el[1], b.el[1], k)],
    hip: [L2(a.hip[0], b.hip[0], k), L2(a.hip[1], b.hip[1], k)], kn: [L2(a.kn[0], b.kn[0], k), L2(a.kn[1], b.kn[1], k)],
  };
}
function walkPose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return {
    lean: 0.08, head: 0.04,
    sh: [-0.42 * s, 0.42 * s], el: [0.35, 0.35],
    hip: [0.46 * s, -0.46 * s], kn: [0.08 + 0.85 * Math.max(0, c), 0.08 + 0.85 * Math.max(0, -c)],
  };
}

export default {
  id: 'stick-logic',
  title: 'Stick Logic',
  tagline: 'A crisp stick figure acts out your idea: a wall drops, gets cut into steps, and the figure climbs to the flag.',
  tech: '2d',
  duration: 14,
  mood: 'playful',
  featured: true,
  poster: 12.6,
  palette: ['#ffffff', '#111111', '#ff4d2e', '#e9e9ec', '#8a8a92'],
  tags: ['stick figure', 'education', 'concept', 'whiteboard', 'habits', 'motivation', 'minimal'],
  bestFor: ['Explaining a mental model', 'Habit and productivity lessons', 'Course intros and lesson hooks'],
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 28 },
    { key: 'title', label: 'Question / title', type: 'text', max: 60 },
    { key: 'beats', label: 'Beat captions (3)', type: 'list', max: 3, maxLen: 44 },
    { key: 'you', label: 'Figure label', type: 'text', max: 12 },
    { key: 'goal', label: 'Flag label', type: 'text', max: 10 },
    { key: 'stepLabel', label: 'Per-step label', type: 'text', max: 6 },
    { key: 'steps', label: 'Number of steps', type: 'number', min: 3, max: 6 },
    { key: 'takeaway', label: 'Takeaway', type: 'text', max: 64 },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    kicker: 'Lesson 04',
    title: 'How do you climb a goal that looks impossible?',
    beats: ['Big goals show up looking like walls.', 'So cut the wall into small pieces.', 'Then climb one piece at a time.'],
    you: 'you',
    goal: 'GOAL',
    stepLabel: '+1',
    steps: 5,
    takeaway: 'Every summit is just small steps, stacked.',
    accent: '#ff4d2e',
  },
  prompt: 'Make a 14-second Stick Logic video titled "{title}": a stick figure labelled "{you}" meets a wall with a "{goal}" flag, the wall is cut into {steps} steps, the figure climbs with "{stepLabel}" on each step, captions {beats}, ending on "{takeaway}".',
  sfx: (p) => {
    const n = Math.round(Math.min(6, Math.max(3, p.steps || 5)));
    const cues = [{ t: 0.15, id: 'whoosh' }, { t: 1.3, id: 'thud' }, { t: 2.5, id: 'pop' }, { t: 3.7, id: 'tick' }, { t: 4.8, id: 'whoosh' }];
    const D = 4.3 / n;
    for (let i = 0; i < n; i++) cues.push({ t: 6.3 + (i + 0.72) * D, id: 'click' });
    cues.push({ t: 10.75, id: 'ding' }, { t: 11.3, id: 'swell' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, safe }) {
    const { ease, seg, clamp, lerp, text, font, fitText, rgba, mixColor, rng, shake } = lib;
    const sq = !portrait && W < H * 1.4;                   // square: landscape stage, but less room beside it
    const A = p.accent, INK = '#111111', SOFT = '#e9e9ec', MID = '#8a8a92';
    const N = Math.round(clamp(Number(p.steps) || 5, 3, 6));
    const beats = (p.beats || []).slice(0, 3);

    // ---------- layout ----------
    const u = portrait ? 228 : 200;                        // figure height
    const lw = u * 0.036;                                  // body line width
    const groundY = portrait ? H * 0.69 : H * 0.775;
    const stageX0 = safe.x, stageX1 = safe.x + safe.w;
    const stageW = stageX1 - stageX0;
    const stepW = portrait ? Math.min(150, (stageW - u * 0.9 - u * 0.62) / (N - 0.15)) : Math.min(200, (stageW * 0.55) / N);
    const SH = portrait ? 450 : 404;                       // full wall height
    const rise = SH / N;
    const depth = stepW * 0.16;
    const groupW = u * 0.9 + N * stepW + Math.max(depth, u * 0.62 - 0.2 * stepW);
    const gx0 = portrait ? stageX0 + (stageW - groupW) / 2 : W / 2 - groupW / 2 + 30;
    const sx0 = gx0 + u * 0.9;                             // stairs left edge
    const colW = stepW * 0.62;
    const wx0 = sx0 + N * stepW - N * colW;                // wall left edge (wall shares right edge with stairs)
    const fx = sx0 - u * 0.42;                             // where the figure stops in front of the wall

    // ---------- timeline ----------
    const T = { walk0: 0.1, walk1: 1.25, slam0: 1.0, slam1: 1.3, think: 2.05, you0: 1.9, you1: 4.2, cut0: 3.6, cut1: 4.6, form0: 4.75, form1: 6.05, climb0: 6.3, climb1: 10.6, cheer: 10.75, take: 11.25 };
    const HOP = (T.climb1 - T.climb0) / N;
    const capTimes = [1.55, 3.55, 6.2];

    // ---------- header text ----------
    // Landscape/square: the title column stops short of the final cheer burst above the top step
    // (burst reaches ~0.68u left of the figure), so the title and the burst never collide.
    const burstLeft = (sx0 + (N - 1) * stepW + stepW * 0.34) - u * 0.72;
    const hdrX = safe.x, hdrW = portrait ? safe.w : Math.max(safe.w * 0.45, Math.min(safe.w * 0.66, burstLeft - 28 - safe.x));
    const measureCtx = lib.makeCanvas(8, 8).getContext('2d');
    const titleFit = fitBalanced(measureCtx, p.title, hdrW, portrait ? 300 : 170, portrait ? 92 : 74, 34, 800, 'sans', 1.06, 3);
    const kickY = portrait ? safe.y + 30 : safe.y + 36;
    const titleY = kickY + 34;

    // caption region
    const capY = portrait ? groundY + 96 : groundY + 64;
    const capW = portrait ? safe.w - 110 : sq ? safe.w - 90 : safe.w * 0.62;
    const takeW = portrait || sq ? safe.w : safe.w * 0.9;
    const capFits = beats.map((b) => fitBalanced(measureCtx, b, capW, portrait ? 150 : 96, portrait ? 58 : 50, 22, 650, 'sans', 1.12, 2));
    const takeFit = fitBalanced(measureCtx, p.takeaway, takeW, portrait ? 200 : 96, portrait ? 76 : 64, 26, 800, 'sans', 1.08, 3);

    // brick pattern per column (deterministic)
    const R = rng(7);
    const brickOff = Array.from({ length: N }, () => R.range(0, 1));
    const dust = Array.from({ length: 10 }, (_, i) => ({ s: i < 5 ? -1 : 1, d: R.range(0.3, 1), r: R.range(0.5, 1), a: R.range(-0.5, 0.4) }));

    // ---------- geometry helpers ----------
    const colRect = (i, t) => {
      const k = seg(t, T.form0 + (N - 1 - i) * 0.08, T.form1 - (i) * 0.05, ease.inOutCubic);
      const kb = ease.outBack(clamp(k), 1.2);
      const x = lerp(wx0 + i * colW, sx0 + i * stepW, kb);
      const w = lerp(colW, stepW, k);
      const h = lerp(SH, ((i + 1) / N) * SH, kb);
      const drop = t < T.slam1 ? -(1 - ease.inQuad(seg(t, T.slam0, T.slam1))) * (SH + H * 0.5) : 0;
      return { x, w, h, top: groundY - h + drop, drop };
    };
    const stepTop = (i) => groundY - ((i + 1) / N) * SH;
    const stepCx = (i) => sx0 + i * stepW + stepW * (i === N - 1 ? 0.34 : 0.5);

    function drawFigure(g, x, gy, pose, { lift = 0, mouth = 'flat', alpha = 1 } = {}) {
      const f = 1, torso = u * 0.31, neck = u * 0.035, hr = u * 0.105, up = u * 0.165, fo = u * 0.155, th = u * 0.215, sn = u * 0.215;
      const dir = (a) => [Math.sin(a) * f, Math.cos(a)];
      const legs = [0, 1].map((k) => {
        const d1 = dir(pose.hip[k]), knee = [d1[0] * th, d1[1] * th];
        const d2 = dir(pose.hip[k] - pose.kn[k]);
        return { knee, foot: [knee[0] + d2[0] * sn, knee[1] + d2[1] * sn] };
      });
      const footDrop = Math.max(legs[0].foot[1], legs[1].foot[1]);
      const hx = x, hy = gy - footDrop - lift;
      const nx = hx + Math.sin(pose.lean) * torso * f, ny = hy - Math.cos(pose.lean) * torso;
      const ha = pose.lean + pose.head;
      const hcx = nx + Math.sin(ha) * (neck + hr) * f, hcy = ny - Math.cos(ha) * (neck + hr);
      const sx = lerp(hx, nx, 0.9), sy = lerp(hy, ny, 0.9);
      g.save(); g.globalAlpha *= alpha;
      // ground shadow
      const sh = clamp(1 - lift / (u * 0.9), 0.25, 1);
      g.fillStyle = rgba('#000000', 0.09 * sh); g.beginPath(); g.ellipse(hx + 4, gy + 3, u * 0.24 * sh, u * 0.035 * sh, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = lw;
      const limb = (pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); };
      const arm = (k) => {
        const a1 = pose.sh[k] + pose.lean * 0.5, d1 = dir(a1), e = [sx + d1[0] * up, sy + d1[1] * up];
        const d2 = dir(a1 + pose.el[k]); return [[sx, sy], e, [e[0] + d2[0] * fo, e[1] + d2[1] * fo]];
      };
      // back limbs slightly softer for depth
      g.strokeStyle = '#3a3a40';
      limb([[hx, hy], [hx + legs[1].knee[0], hy + legs[1].knee[1]], [hx + legs[1].foot[0], hy + legs[1].foot[1]]]);
      limb(arm(1));
      g.strokeStyle = INK;
      limb([[hx, hy], [nx, ny]]);
      limb([[hx, hy], [hx + legs[0].knee[0], hy + legs[0].knee[1]], [hx + legs[0].foot[0], hy + legs[0].foot[1]]]);
      // head
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(hcx, hcy, hr, 0, Math.PI * 2); g.fill(); g.stroke();
      // face: eye + mouth, oriented with the head
      g.save(); g.translate(hcx, hcy); g.rotate(ha);
      g.fillStyle = INK; g.beginPath(); g.arc(hr * 0.38, -hr * 0.12, hr * 0.1, 0, Math.PI * 2); g.fill();
      g.lineWidth = lw * 0.6;
      if (mouth === 'o') { g.beginPath(); g.arc(hr * 0.5, hr * 0.38, hr * 0.13, 0, Math.PI * 2); g.stroke(); }
      else if (mouth === 'smile') { g.beginPath(); g.arc(hr * 0.36, hr * 0.18, hr * 0.32, 0.25, 1.35); g.stroke(); }
      else { g.beginPath(); g.moveTo(hr * 0.28, hr * 0.42); g.lineTo(hr * 0.62, hr * 0.38); g.stroke(); }
      g.restore();
      g.lineWidth = lw; limb(arm(0));
      g.restore();
      return { head: [hcx, hcy], hr, hip: [hx, hy], hand: arm(0)[2] };
    }

    // figure state for time t: position, ground, pose, lift
    function figureAt(t) {
      // walk in
      if (t < T.walk1) {
        const k = seg(t, T.walk0, T.walk1, ease.outQuad);
        const x = lerp(stageX0 - u * 0.6, fx, k);
        const ph = k * 7.2;
        const pose = mixPose(walkPose(ph), POSE.stand, seg(t, T.walk1 - 0.25, T.walk1));
        return { x, gy: groundY, pose, lift: Math.abs(Math.sin(ph)) * u * 0.015 * (1 - k), mouth: 'flat' };
      }
      if (t < T.climb0) {
        let pose = POSE.stand, mouth = 'flat';
        const kS = seg(t, T.slam1, T.slam1 + 0.18, ease.outCubic);
        pose = mixPose(POSE.stand, POSE.shock, kS); if (kS > 0) mouth = 'o';
        const kT = seg(t, T.think, T.think + 0.45, ease.inOutCubic);
        if (kT > 0) { pose = mixPose(pose, POSE.think, kT); mouth = 'flat'; }
        const kP = seg(t, T.cut0 - 0.35, T.cut0, ease.inOutCubic);
        if (kP > 0) pose = mixPose(pose, POSE.point, kP);
        const kR = seg(t, T.form1 - 0.2, T.climb0, ease.inOutCubic);
        if (kR > 0) pose = mixPose(pose, POSE.stand, kR);
        // tiny recoil hop back on the slam
        const rec = Math.sin(clamp((t - T.slam1) / 0.3) * Math.PI) * u * 0.08;
        return { x: fx - seg(t, T.slam1, T.slam1 + 0.25, ease.outCubic) * u * 0.06, gy: groundY, pose, lift: rec, mouth };
      }
      // climbing: N hops
      const x0 = fx - u * 0.06;
      if (t < T.climb1) {
        const i = Math.min(N - 1, Math.floor((t - T.climb0) / HOP));
        const q = clamp((t - T.climb0 - i * HOP) / HOP);
        const ax = i === 0 ? x0 : stepCx(i - 1), ay = i === 0 ? groundY : stepTop(i - 1);
        const bx = stepCx(i), by = stepTop(i);
        let x = ax, gy = ay, lift = 0, pose;
        if (q < 0.26) pose = mixPose(POSE.stand, POSE.crouch, ease.inOutSine(q / 0.26));
        else if (q < 0.72) {
          const s = (q - 0.26) / 0.46, se = ease.inOutSine(s);
          x = lerp(ax, bx, se); gy = lerp(ay, by, se);
          lift = Math.sin(s * Math.PI) * (u * 0.32 + rise * 0.35) + Math.max(0, (by - ay) * -0) ;
          pose = s < 0.5 ? mixPose(POSE.crouch, POSE.air, ease.outCubic(s / 0.5)) : mixPose(POSE.air, POSE.crouch, ease.inCubic((s - 0.5) / 0.5) * 0.6);
        } else {
          x = bx; gy = by;
          const s = (q - 0.72) / 0.28;
          pose = mixPose(mixPose(POSE.air, POSE.crouch, 0.6), POSE.stand, ease.outCubic(s));
        }
        return { x, gy, pose, lift, mouth: 'flat' };
      }
      const kC = seg(t, T.cheer, T.cheer + 0.4, ease.outBack);
      const bounce = Math.abs(Math.sin((t - T.cheer) * 4.2)) * u * 0.05 * (1 - seg(t, T.cheer + 1.2, T.cheer + 2.2));
      return { x: stepCx(N - 1), gy: stepTop(N - 1), pose: mixPose(POSE.stand, POSE.cheer, clamp(kC)), lift: t > T.cheer ? bounce : 0, mouth: kC > 0.3 ? 'smile' : 'flat' };
    }

    function drawColumns(g, t) {
      const split = t >= T.cut1;
      const rects = Array.from({ length: N }, (_, i) => colRect(i, t));
      const reachedUpTo = t < T.climb0 ? -1 : Math.min(N - 1, Math.floor((t - T.climb0) / HOP + 0.28)) - (t - T.climb0 < HOP * 0.72 ? 1 : 0);
      for (let i = 0; i < N; i++) {
        const r = rects[i];
        if (!split && i > 0) continue; // draw wall as a single block until cut
        const x = split ? r.x : wx0, w = split ? r.w : N * colW, top = r.top, h = groundY + r.drop - top;
        g.save();
        // drop shadow
        g.fillStyle = rgba('#000000', 0.07); g.fillRect(x + 10, top + 12, w, h - 12);
        // top face + side face (pseudo depth)
        const lit = split && t >= T.climb0 && i <= stepReached(t);
        const topCol = lit ? A : SOFT;
        g.fillStyle = topCol;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x + depth, top - depth * 0.62); g.lineTo(x + w + depth, top - depth * 0.62); g.lineTo(x + w, top); g.closePath(); g.fill();
        g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.lineJoin = 'round'; g.stroke();
        if (!split || i === N - 1) {
          g.fillStyle = '#d6d6db';
          g.beginPath(); g.moveTo(x + w, top); g.lineTo(x + w + depth, top - depth * 0.62); g.lineTo(x + w + depth, groundY + r.drop - depth * 0.62); g.lineTo(x + w, groundY + r.drop); g.closePath(); g.fill(); g.stroke();
        }
        // front face
        g.fillStyle = '#ffffff'; g.fillRect(x, top, w, h);
        // bricks
        g.save(); g.beginPath(); g.rect(x, top, w, h); g.clip();
        g.strokeStyle = '#d9d9de'; g.lineWidth = 2;
        const bh = u * 0.16, bw = (split ? stepW : colW) * 0.62;
        for (let yy = groundY + r.drop, row = 0; yy > top - bh; yy -= bh, row++) {
          g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
          const cols = split ? 1 : N;
          for (let c = 0; c < cols; c++) {
            const cx0 = (split ? x : wx0 + c * colW), cw = split ? w : colW;
            const off = ((row % 2) * 0.5 + brickOff[split ? i : c]) * bw;
            for (let bx = cx0 - off; bx < cx0 + cw; bx += bw) { if (bx <= cx0) continue; g.beginPath(); g.moveTo(bx, yy); g.lineTo(bx, yy - bh); g.stroke(); }
          }
        }
        g.restore();
        g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.strokeRect(x, top, w, h);
        g.restore();
      }
      return rects;
    }
    function stepReached(t) {
      if (t < T.climb0) return -1;
      const f = (t - T.climb0) / HOP; const i = Math.floor(f), q = f - i;
      return Math.min(N - 1, q >= 0.72 ? i : i - 1);
    }

    function drawFlag(g, t, rects) {
      const r = rects[N - 1];
      const k = seg(t, T.slam1 + 0.25, T.slam1 + 0.6, ease.outBack);
      if (k <= 0) return;
      const px = r.x + r.w * 0.8, base = r.top - 2, ph = u * 0.95 * clamp(k, 0, 1.2);
      g.save();
      g.strokeStyle = INK; g.lineWidth = lw * 0.75; g.lineCap = 'round';
      g.beginPath(); g.moveTo(px, base); g.lineTo(px, base - ph); g.stroke();
      // waving pennant
      const fw = u * 0.62, fh = u * 0.36, wave = t > T.cheer ? 1.6 : 0.7;
      const pts = [];
      for (let i = 0; i <= 12; i++) { const f = i / 12; pts.push([px + f * fw * clamp(k), base - ph + Math.sin(f * 3 - t * 5) * f * 7 * wave]); }
      for (let i = 12; i >= 0; i--) { const f = i / 12; pts.push([px + f * fw * clamp(k), base - ph + fh * (1 - f * 0.12) + Math.sin(f * 3 - t * 5) * f * 7 * wave]); }
      g.fillStyle = A; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      g.lineWidth = lw * 0.6; g.stroke();
      if (p.goal) {
        const fs = fitText(g, p.goal, fw * 0.8, fh * 0.56, 10, 800, 'grotesk');
        text(g, p.goal, px + fw * 0.46, base - ph + fh * 0.5 + Math.sin(1.4 - t * 5) * 3 * wave, { size: fs, weight: 800, family: 'grotesk', color: lib.onColor(A), align: 'center', baseline: 'middle', alpha: clamp(k) });
      }
      g.restore();
    }

    function drawYouLabel(g, t, fig) {
      const k = seg(t, T.you0, T.you0 + 0.5, ease.outCubic) * (1 - seg(t, T.you1 - 0.3, T.you1));
      if (k <= 0 || !p.you) return;
      const hx = fig.head[0], hy = fig.head[1];
      const fs = portrait ? 46 : 40;
      g.font = font(700, fs, 'grotesk'); const lwid = Math.min(u * 0.9, g.measureText(p.you).width);
      const lx = Math.max(safe.x + lwid / 2, Math.min(hx - u * 0.95, hx - fig.hr * 1.2 - lwid / 2)), ly = hy - u * 0.62;
      text(g, p.you, lx, ly, { size: fs, weight: 700, family: 'grotesk', color: A, align: 'center', baseline: 'middle', alpha: k, maxW: u * 0.9 });
      // curved arrow from label to head
      const pts = [];
      for (let i = 0; i <= 20; i++) { const f = i / 20; pts.push([lerp(lx + 10, hx - fig.hr * 1.4, f), lerp(ly + fs * 0.6, hy - fig.hr * 0.2, f) - Math.sin(f * Math.PI) * -18]); }
      const head = lib.polyline(g, pts, seg(t, T.you0 + 0.15, T.you0 + 0.6, ease.outCubic) * (1 - seg(t, T.you1 - 0.3, T.you1)), { color: A, width: 4 });
      if (seg(t, T.you0 + 0.15, T.you0 + 0.6) >= 1 && k > 0) {
        const a = Math.atan2(pts[20][1] - pts[18][1], pts[20][0] - pts[18][0]);
        g.save(); g.globalAlpha *= k; g.strokeStyle = A; g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(head[0] - Math.cos(a - 0.5) * 16, head[1] - Math.sin(a - 0.5) * 16); g.lineTo(head[0], head[1]); g.lineTo(head[0] - Math.cos(a + 0.5) * 16, head[1] - Math.sin(a + 0.5) * 16); g.stroke(); g.restore();
      }
    }

    function drawThought(g, t, fig) {
      const k = seg(t, T.think + 0.2, T.think + 0.55, ease.outBack) * (1 - seg(t, T.cut0 - 0.3, T.cut0, ease.inCubic));
      if (k <= 0) return;
      const bx = fig.head[0] + u * 0.32, by = fig.head[1] - u * 0.48, r = u * 0.2 * k;
      g.save();
      g.fillStyle = '#ffffff'; g.strokeStyle = INK; g.lineWidth = lw * 0.6;
      [[0.12, 0.62, 0.035], [0.2, 0.75, 0.05]].forEach(([fx2, fy2, rr], i) => {
        const kk = clamp(k * 1.5 - i * 0.3);
        g.beginPath(); g.arc(lerp(fig.head[0] + fig.hr, bx, fx2 + 0.1), lerp(fig.head[1] - fig.hr, by, fy2), u * rr * kk, 0, Math.PI * 2); g.fill(); g.stroke();
      });
      g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill(); g.stroke();
      text(g, '?', bx, by + 2, { size: r * 1.3, weight: 900, color: A, align: 'center', baseline: 'middle', alpha: clamp(k) });
      g.restore();
    }

    function drawCuts(g, t) {
      if (t < T.cut0 || t > T.form0 + 0.25) return;
      const fade = 1 - seg(t, T.form0, T.form0 + 0.25);
      for (let i = 1; i < N; i++) {
        const k = seg(t, T.cut0 + (i - 1) * 0.12, T.cut0 + (i - 1) * 0.12 + 0.45, ease.inOutCubic);
        if (k <= 0) continue;
        const x = wx0 + i * colW, y0 = groundY - SH - 26, y1 = groundY + 14;
        g.save(); g.globalAlpha *= fade;
        g.strokeStyle = A; g.lineWidth = 5; g.lineCap = 'round'; g.setLineDash([16, 12]);
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x, lerp(y0, y1, k)); g.stroke();
        g.setLineDash([]);
        // tiny scissor-tip marker at the head
        if (k < 1) { g.fillStyle = A; g.beginPath(); g.arc(x, lerp(y0, y1, k), 8, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
    }

    function drawPlusOnes(g, t, rects) {
      if (!p.stepLabel || !rects || t < T.climb0) return;
      const fs = Math.min(portrait ? 40 : 38, rise * 0.5);
      for (let i = 0; i < N; i++) {
        const tl = T.climb0 + (i + 0.72) * HOP;
        if (t <= tl) continue;
        const k = seg(t, tl, tl + 0.35, ease.outBack);
        const r = rects[i];
        const x = r.x + r.w / 2, y = r.top + Math.min(rise * 0.5, fs * 1.1);
        const sc = lerp(0.4, 1, k);
        g.save(); g.translate(x, y); g.scale(sc, sc);
        g.font = font(800, fs, 'grotesk'); const tw = Math.min(r.w - 18, g.measureText(p.stepLabel).width + fs * 0.9);
        lib.fillRoundRect(g, -tw / 2, -fs * 0.7, tw, fs * 1.4, fs * 0.7, A);
        text(g, p.stepLabel, 0, 2, { size: fs, weight: 800, family: 'grotesk', color: lib.onColor(A), align: 'center', baseline: 'middle', alpha: clamp(k), maxW: tw - fs * 0.5 });
        g.restore();
      }
    }

    function drawDust(g, t) {
      const k = seg(t, T.slam1, T.slam1 + 0.7, ease.outCubic);
      if (k <= 0 || k >= 1) return;
      g.save(); g.strokeStyle = INK; g.lineWidth = 3; g.globalAlpha = 1 - k;
      const wl = wx0, wr = wx0 + N * colW;
      dust.forEach((d) => {
        const bx = d.s < 0 ? wl : wr, x = bx + d.s * (20 + k * 120 * d.d), y = groundY - 10 - k * 40 * d.r;
        g.beginPath(); g.arc(x, y + d.a * 20, 10 + 16 * d.r * k, 0, Math.PI * 2); g.stroke();
      });
      // impact streaks
      for (let i = 0; i < 3; i++) {
        const yy = groundY - SH * (0.25 + i * 0.25);
        g.beginPath(); g.moveTo(wl - 30 - k * 30, yy); g.lineTo(wl - 70 - k * 60, yy); g.stroke();
      }
      g.restore();
    }

    function drawBurst(g, t, fig) {
      const k = seg(t, T.cheer, T.cheer + 0.7, ease.outCubic);
      if (k <= 0) return;
      const fade = t > T.cheer + 1.6 ? 0.55 : 1;
      g.save(); g.strokeStyle = A; g.lineWidth = 5; g.lineCap = 'round'; g.globalAlpha = fade;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.33;
        const r0 = u * (0.36 + 0.14 * k), r1 = u * (0.44 + 0.26 * k);
        const cx = fig.head[0], cy = fig.head[1] - u * 0.05;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      }
      g.restore();
    }

    function drawCaption(g, t) {
      // beats
      const tOut = T.take - 0.1;
      let shown = false;
      beats.forEach((b, i) => {
        const a = capTimes[i], e = i + 1 < beats.length ? capTimes[i + 1] : tOut;
        const kin = seg(t, a, a + 0.45, ease.outCubic), kout = seg(t, e - 0.05, e + 0.3, ease.inCubic);
        const k = Math.min(kin, 1 - kout);
        if (k <= 0 || !b) return;
        shown = true;
        const fit = capFits[i];
        const bx = safe.x, by = capY;
        const r = portrait ? 34 : 28;
        g.save(); g.globalAlpha *= k; g.translate(0, (1 - kin) * 26 - kout * 16);
        lib.circle(g, bx + r, by + r, r, A);
        text(g, String(i + 1), bx + r, by + r + 1, { size: r * 1.15, weight: 800, family: 'grotesk', color: lib.onColor(A), align: 'center', baseline: 'middle' });
        g.font = font(650, fit.size, 'sans');
        fit.lines.forEach((ln, j) => text(g, ln, bx + r * 2 + 24, by + r + (j - (fit.lines.length - 1) / 2) * fit.lineHeight, { size: fit.size, weight: 650, color: INK, baseline: 'middle', maxW: capW }));
        g.restore();
      });
      // takeaway
      const k = seg(t, T.take, T.take + 0.6, ease.outCubic);
      if (k > 0 && p.takeaway) {
        const fit = takeFit, x = portrait ? W / 2 : safe.x, align = portrait ? 'center' : 'left';
        const y0 = portrait ? groundY + 90 : groundY + 64;
        g.save(); g.globalAlpha *= k; g.translate(0, (1 - k) * 30);
        fit.lines.forEach((ln, j) => {
          const y = y0 + fit.lineHeight * (j + 0.8);
          g.font = font(800, fit.size, 'sans'); const lwid = Math.min(g.measureText(ln).width, takeW);
          // highlighter swipe behind each line
          const hk = seg(t, T.take + 0.35 + j * 0.18, T.take + 0.85 + j * 0.18, ease.inOutCubic);
          const lx = portrait ? W / 2 - lwid / 2 : x;
          g.fillStyle = rgba(A, 0.22); g.fillRect(lx - 8, y - fit.size * 0.38, (lwid + 16) * hk, fit.size * 0.52);
          text(g, ln, x, y, { size: fit.size, weight: 800, color: INK, align, maxW: takeW, tracking: -fit.size * 0.01 });
        });
        g.restore();
      }
      return shown;
    }

    return {
      draw(g, t) {
        // background: white with a whisper of paper grey toward the edges
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
        const vg = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.3, W / 2, H * 0.55, Math.hypot(W, H) * 0.6);
        vg.addColorStop(0, 'rgba(240,240,243,0)'); vg.addColorStop(1, 'rgba(225,225,232,0.65)');
        g.fillStyle = vg; g.fillRect(0, 0, W, H);
        // faint dot grid
        g.fillStyle = 'rgba(17,17,17,0.06)';
        for (let y = 40; y < H; y += 48) for (let x = 40; x < W; x += 48) g.fillRect(x, y, 3, 3);

        // ---------- header ----------
        const hk = seg(t, 0.05, 0.6, ease.outCubic);
        if (p.kicker) {
          g.save(); g.globalAlpha = hk;
          g.fillStyle = A; g.fillRect(hdrX, kickY - 22, 34 * hk, 8);
          text(g, p.kicker.toUpperCase(), hdrX + 48, kickY - 18, { size: portrait ? 30 : 26, weight: 700, family: 'grotesk', color: MID, baseline: 'middle', tracking: 4, maxW: hdrW - 48 });
          g.restore();
        }
        titleFit.lines.forEach((ln, i) => {
          const k = seg(t, 0.1 + i * 0.12, 0.7 + i * 0.12, ease.outCubic);
          text(g, ln, hdrX, titleY + titleFit.lineHeight * (i + 0.82) + (1 - k) * 24, { size: titleFit.size, weight: 800, color: INK, alpha: k, tracking: -titleFit.size * 0.02, maxW: hdrW });
        });

        // ---------- stage (with gentle camera) ----------
        const [sx, sy] = shake(t, T.slam1, 12, 0.45, 3);
        const push = seg(t, 1.5, 4.5, ease.inOutSine) * (1 - seg(t, 9.8, 11.4, ease.inOutCubic));
        const zoom = 1 + 0.045 * push;
        const fcx = (wx0 + fx) / 2, fcy = groundY - SH * 0.4;
        g.save();
        g.translate(fcx + sx, fcy + sy); g.scale(zoom, zoom); g.translate(-fcx, -fcy);

        // ground line
        const gk = seg(t, 0, 0.7, ease.outCubic);
        g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(stageX0 - 40, groundY); g.lineTo(lerp(stageX0 - 40, stageX1 + 40, gk), groundY); g.stroke();
        g.strokeStyle = 'rgba(17,17,17,0.18)'; g.lineWidth = 2;
        for (let x = stageX0; x < stageX1 * gk; x += 46) { g.beginPath(); g.moveTo(x, groundY + 10); g.lineTo(x - 14, groundY + 22); g.stroke(); }

        let rects = null;
        if (t >= T.slam0) { rects = drawColumns(g, t); drawCuts(g, t); drawFlag(g, t, rects); drawDust(g, t); }
        drawPlusOnes(g, t, rects);
        const st = figureAt(t);
        const fig = drawFigure(g, st.x, st.gy, st.pose, { lift: st.lift, mouth: st.mouth });
        drawThought(g, t, fig);
        drawYouLabel(g, t, fig);
        drawBurst(g, t, fig);
        g.restore();

        drawCaption(g, t);
      },
    };
  },
};
