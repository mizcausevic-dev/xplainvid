// Black Hole Lensing: a full-screen ray-traced black hole. Each pixel's light ray is bent around the hole
// (Schwarzschild-style geodesic integration in a ShaderMaterial), so the glowing accretion disk wraps over and
// under the shadow and the starfield warps into an Einstein ring. Captions and callouts are drawn on top.
import { balanceWords } from './_shared.js';

export default {
  id: 'black-hole',
  title: 'Black Hole Lensing',
  tagline: 'A ray-traced black hole bends its own glowing disk and the stars behind it, with cinematic callouts.',
  tech: '3d',
  duration: 14,
  mood: 'cinematic',
  featured: true,
  poster: 12.6,
  palette: ['#030308', '#ffd9a0', '#ff8a3d', '#b2361d', '#8fa8ff'],
  tags: ['space', 'black hole', 'physics', 'astronomy', 'shader', 'cinematic', 'gravity', 'relativity'],
  bestFor: ['Astronomy and physics explainers', 'Documentary cold opens', 'Big-number reveals about the universe'],
  three: { shadows: false, toneMapping: 'none', exposure: 1 },
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 36 },
    { key: 'title', label: 'Title', type: 'text', max: 40 },
    { key: 'callouts', label: 'Callouts (horizon, ring, disk)', type: 'list', max: 3, maxLen: 24 },
    { key: 'statValue', label: 'Final number', type: 'number', min: 0, max: 1e12 },
    { key: 'statLabel', label: 'Number label', type: 'text', max: 36 },
    { key: 'accent', label: 'Disk colour', type: 'color' },
  ],
  defaults: {
    kicker: 'Deep field / object 7',
    title: 'Where light goes to bend',
    callouts: ['Event horizon', 'Photon ring', 'Accretion disk'],
    statValue: 6500000000,
    statLabel: 'times the mass of our Sun',
    accent: '#ff8a3d',
  },
  prompt: 'Make a 14-second Black Hole Lensing video titled "{title}": the accretion disk ignites, callouts mark {callouts}, the camera dives edge-on, and it ends on {statValue} {statLabel}.',
  sfx: () => [{ t: 0.1, id: 'swell' }, { t: 0.9, id: 'impact' }, { t: 2.5, id: 'tick' }, { t: 4.7, id: 'tick' }, { t: 6.9, id: 'tick' }, { t: 8.8, id: 'riser' }, { t: 11.1, id: 'thud' }],

  setup({ W, H, portrait, p, lib, safe, THREE }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, radialGlow, grain, vignette, countUp, window01 } = lib;
    const A = p.accent;
    const rgb = (hex) => { const c = lib.hexToRgb(hex); return new THREE.Vector3(c.r / 255, c.g / 255, c.b / 255); };

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // 1:1 gets a wider lens than 16:9 so the disk leaves room for type above and below it
    const sq = !portrait && W / H < 1.2;
    const fov = portrait ? 60 : sq ? 40 : 30, tanH = Math.tan((fov * Math.PI) / 360);

    const uniforms = {
      uTime: { value: 0 }, uAspect: { value: W / H }, uTan: { value: tanH },
      uPos: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() },
      uDisk: { value: 1 }, uStars: { value: 1 }, uFlash: { value: 0 }, uShift: { value: 0 },
      uHot: { value: rgb(mixColor(A, '#fff6e6', 0.82)) }, uMid: { value: rgb(A) }, uCool: { value: rgb(shade(mixColor(A, '#b0261a', 0.55), -0.35)) },
    };
    const frag = /* glsl */`
      precision highp float;
      uniform float uTime, uAspect, uTan, uDisk, uStars, uFlash, uShift;
      uniform vec3 uPos, uRight, uUp, uFwd, uHot, uMid, uCool;
      varying vec2 vUv;
      const float RIN = 2.6, ROUT = 11.0;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float h31(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }
      vec3 sky(vec3 d){
        vec3 col = vec3(0.0);
        for (int L = 0; L < 2; L++) {
          float sc = L == 0 ? 55.0 : 130.0;
          vec3 q = d * sc, c = floor(q), f = fract(q);
          vec3 sp = 0.2 + 0.6 * vec3(h31(c), h31(c + 17.1), h31(c + 31.7));
          float b = h31(c + 5.3), dist = length(f - sp);
          float m = pow(b, L == 0 ? 14.0 : 7.0) * (L == 0 ? 5.0 : 1.6);
          col += mix(vec3(1.0, 0.82, 0.64), vec3(0.68, 0.78, 1.0), h31(c + 9.1)) * m * smoothstep(0.11, 0.0, dist);
        }
        float band = exp(-pow(dot(d, normalize(vec3(0.35, 1.0, 0.25))) * 2.6, 2.0));
        float n = fbm(vec2(d.x * 4.0 + d.z * 2.0, d.y * 6.0 - d.z * 3.0));
        col += band * (vec3(0.11, 0.07, 0.2) * n * n * 1.1 + vec3(0.01, 0.014, 0.032));
        return col;
      }
      vec4 disk(vec3 hp, float rr, vec3 rd){
        float phi = atan(hp.z, hp.x);
        float a = phi - uTime * 2.6 * pow(rr, -1.5);
        vec2 q = vec2(cos(a), sin(a)) * rr;
        float n = fbm(q * 0.9 + 4.0);
        float streak = vnoise(vec2(rr * 4.2, 0.5)) * 0.6 + vnoise(vec2(rr * 11.0, 2.5)) * 0.4;
        float x = clamp((rr - RIN) / (ROUT - RIN), 0.0, 1.0);
        float temp = pow(1.0 - x, 1.7);
        vec3 c = mix(uCool, uMid, smoothstep(0.0, 0.5, temp));
        c = mix(c, uHot, smoothstep(0.45, 1.0, temp));
        float dens = smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.45, x);
        vec3 tang = normalize(vec3(-hp.z, 0.0, hp.x));
        float dop = 1.0 + 0.6 * dot(tang, -normalize(rd));
        float emis = (0.25 + 1.6 * n * (0.55 + 0.9 * streak)) * (0.35 + 3.2 * temp) * dop * dop * dop;
        return vec4(c * emis * (1.0 + uFlash * 2.0), clamp(dens * (0.45 + 0.75 * n), 0.0, 1.0));
      }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){
        vec2 ndc = vUv * 2.0 - 1.0;
        vec3 vel = normalize(uFwd + ndc.x * uTan * uAspect * uRight + (ndc.y - uShift) * uTan * uUp);
        vec3 pos = uPos;
        vec3 hc = cross(pos, vel); float h2 = dot(hc, hc);
        vec3 col = vec3(0.0); float trans = 1.0, haze = 0.0; bool hole = false;
        for (int i = 0; i < 120; i++) {
          float r = length(pos);
          float dt = clamp(0.085 * r, 0.025, 4.0);
          vec3 acc = -1.5 * h2 * pos / (r * r * r * r * r);
          vel += acc * dt;
          vec3 np = pos + vel * dt;
          if (pos.y * np.y < 0.0) {
            vec3 hp = mix(pos, np, pos.y / (pos.y - np.y));
            float rr = length(hp.xz);
            if (rr > RIN && rr < ROUT && uDisk > 0.0) {
              vec4 dc = disk(hp, rr, vel);
              float al = dc.a * uDisk;
              col += trans * dc.rgb * al; trans *= 1.0 - al;
            }
          }
          float rxz = length(np.xz);
          haze += dt * exp(-abs(np.y) * 2.6) * smoothstep(ROUT, RIN, rxz) * smoothstep(2.0, RIN + 0.4, rxz) * 0.035;
          pos = np;
          if (dot(pos, pos) < 1.0) { hole = true; break; }
          if (r > 90.0 && dot(pos, vel) > 0.0) break;
          if (trans < 0.03) break;
        }
        if (!hole) col += trans * sky(normalize(vel)) * uStars;
        if (!hole) col += uMid * haze * uDisk * trans * 1.4;
        col = aces(col * 0.78);
        gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
      }`;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: frag, depthTest: false, depthWrite: false,
    }));
    quad.frustumCulled = false; scene.add(quad);

    // ---------- camera choreography (spherical around the hole) ----------
    const K = [
      { t: 0, d: 64, el: 0.42, az: -0.9 },
      { t: 2.2, d: 31, el: 0.3, az: -0.45 },
      { t: 8.6, d: 25, el: 0.2, az: 0.25 },
      { t: 11.0, d: 21.5, el: 0.06, az: 0.6 },
      { t: 14, d: 20.5, el: 0.075, az: 0.72 },
    ];
    const cam = { pos: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), fwd: new THREE.Vector3(), d: 30 };
    const pose = (t) => {
      let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
      const a = K[i], b = K[i + 1], f = (i === 0 ? ease.outCubic : ease.inOutCubic)(clamp((t - a.t) / (b.t - a.t)));
      const d = lerp(a.d, b.d, f) * (portrait ? 1.08 : 1), el = lerp(a.el, b.el, f), az = lerp(a.az, b.az, f) + Math.sin(t * 0.35) * 0.02;
      cam.d = d;
      cam.pos.set(d * Math.cos(el) * Math.cos(az), d * Math.sin(el), d * Math.cos(el) * Math.sin(az));
      cam.fwd.copy(cam.pos).multiplyScalar(-1).normalize();
      cam.right.crossVectors(cam.fwd, new THREE.Vector3(0, 1, 0)).normalize();
      cam.up.crossVectors(cam.right, cam.fwd).normalize();
      const roll = lerp(-0.05, 0.03, seg(t, 0, 11, ease.inOutSine));
      const r0 = cam.right.clone(), u0 = cam.up.clone();
      cam.right.copy(r0).multiplyScalar(Math.cos(roll)).addScaledVector(u0, Math.sin(roll));
      cam.up.copy(u0).multiplyScalar(Math.cos(roll)).addScaledVector(r0, -Math.sin(roll));
    };
    const proj = (x, y, z) => {
      const v = new THREE.Vector3(x, y, z).sub(cam.pos), zz = v.dot(cam.fwd);
      return { x: (v.dot(cam.right) / (zz * tanH * (W / H)) * 0.5 + 0.5) * W, y: (0.5 - (v.dot(cam.up) / (zz * tanH) + uniforms.uShift.value) * 0.5) * H };
    };
    const shadowPx = () => (2.598 / cam.d) / tanH * (H / 2);

    // ---------- overlay type ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const titleBox = portrait ? { w: safe.w, h: 260, max: 104 } : { w: W * 0.5, h: 150, max: 82 };
    const head = fitParagraph(mg, p.title, titleBox.w, titleBox.h, titleBox.max, 28, 700, 'grotesk', 1.04, 2);
    const kick = String(p.kicker || '').toUpperCase();
    const finW = sq ? safe.w : W * 0.42;
    const finTitle = fitParagraph(mg, p.title, finW, 130, sq ? 56 : 50, 22, 700, 'grotesk', 1.08, 2);
    if (finTitle.lines.length > 1) { mg.font = lib.font(700, finTitle.size, 'grotesk'); finTitle.lines = balanceWords(lib, mg, finTitle.lines, finW); }
    // a soft dark pool behind a block of type, so it reads even over the brightest part of the disk
    const scrim = (g, x, y, rx, ry, a) => {
      if (a <= 0) return;
      g.save(); g.translate(x, y); g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(0,0,0,${0.62 * a})`); gr.addColorStop(0.55, `rgba(0,0,0,${0.4 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    };
    const statStr = countUp(p.statValue, 1, { compact: p.statValue >= 1e6 });
    const statSize = fitText(mg, statStr, portrait ? safe.w : W * 0.6, portrait ? 230 : 190, 40, 400, 'bebas');
    const statLab = fitParagraph(mg, p.statLabel, portrait ? safe.w : W * 0.6, portrait ? 130 : 70, portrait ? 52 : 40, 18, 500, 'grotesk', 1.15, 2);
    const cSize = portrait ? 40 : 34;
    const CALL = [
      { at: 2.4, label: p.callouts[0], anchor: () => { const c = proj(0, 0, 0); return [c.x, c.y]; }, pos: portrait ? [safe.x, H * 0.33] : [safe.x, H * 0.36] },
      { at: 4.6, label: p.callouts[1], anchor: () => { const c = proj(0, 0, 0), r = shadowPx() * 1.02; return [c.x + r * 0.62, c.y - r * 0.78]; }, pos: portrait ? [W - safe.x, H * 0.27] : [W - safe.x, H * 0.27] },
      { at: 6.8, label: p.callouts[2], anchor: () => { const az = Math.atan2(cam.pos.z, cam.pos.x) + (portrait ? 0.75 : 1.1); const rr = portrait ? 6.2 : 8; const c = proj(Math.cos(az) * rr, 0, Math.sin(az) * rr); return [c.x, c.y]; }, pos: portrait ? [safe.x, H * 0.7] : [safe.x, H * 0.76] },
    ];

    return {
      scene, camera,
      update(t) {
        pose(t);
        uniforms.uTime.value = t + 3.0;
        uniforms.uPos.value.copy(cam.pos); uniforms.uRight.value.copy(cam.right); uniforms.uUp.value.copy(cam.up); uniforms.uFwd.value.copy(cam.fwd);
        uniforms.uDisk.value = lerp(0.12, 1, seg(t, 0, 1.0, ease.outCubic));
        uniforms.uFlash.value = Math.exp(-Math.max(0, t - 0.85) * 3.5) * seg(t, 0.5, 0.85) + 0.35 * Math.exp(-Math.max(0, t - 11.0) * 2.5) * seg(t, 10.8, 11.0);
        uniforms.uStars.value = lerp(0.6, 1, seg(t, 0, 2));
        uniforms.uShift.value = (portrait ? 0.16 : sq ? 0.1 : 0.2) * seg(t, 10.2, 12.0, ease.inOutCubic);
      },
      draw(g, t) {
        const c0 = proj(0, 0, 0), rs = shadowPx();
        // fake bloom around the shadow
        g.save(); g.globalCompositeOperation = 'lighter';
        const bl = g.createRadialGradient(c0.x, c0.y, rs * 0.95, c0.x, c0.y, rs * 3.4);
        bl.addColorStop(0, rgba(A, 0)); bl.addColorStop(0.12, rgba(A, 0.16 + 0.12 * uniforms.uFlash.value)); bl.addColorStop(1, rgba(A, 0));
        g.fillStyle = bl; g.fillRect(c0.x - rs * 3.4, c0.y - rs * 3.4, rs * 6.8, rs * 6.8);
        g.restore();

        // cinematic letterbox (landscape) / soft scrims (portrait) so type always sits on dark
        const lb = seg(t, 0, 0.9, ease.outCubic);
        if (!portrait) { g.fillStyle = '#000'; g.fillRect(0, 0, W, 64 * lb); g.fillRect(0, H - 64 * lb, W, 64 * lb); }
        const top = g.createLinearGradient(0, 0, 0, H * 0.32); top.addColorStop(0, 'rgba(0,0,0,.65)'); top.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = top; g.fillRect(0, 0, W, H * 0.32);
        const bot = g.createLinearGradient(0, H * 0.62, 0, H); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,.7)');
        g.fillStyle = bot; g.fillRect(0, H * 0.62, W, H * 0.38);

        // dark pool behind the top-left type block (title during the hook, title + kicker in the finale)
        {
          const headW = (sq || !portrait) ? Math.min(W * 0.62, safe.w) : safe.w;
          const tVis = seg(t, 0.25, 1.2) * (1 - seg(t, 8.8, 9.6)), fVis = seg(t, 11.2, 12.2);
          if (!portrait) scrim(g, safe.x + headW * 0.35, safe.y + 70, headW * 0.75, 190, Math.max(tVis, fVis) * (sq ? 1 : 0.8));
        }
        // ---------- title block (hook, then steps aside for the finale) ----------
        const tIn = seg(t, 0.25, 1.2, ease.outCubic), tOut = seg(t, 8.8, 9.6, ease.inCubic);
        const ty = portrait ? safe.y + 20 : safe.y + 4;
        if (kick) {
          const kIn = seg(t, 0.05, 0.7, ease.outCubic);
          g.save(); g.globalAlpha = kIn * (1 - tOut * 0.0);
          lib.circle(g, safe.x + 9, ty + 12, 7, A);
          g.strokeStyle = rgba(A, 0.5); g.lineWidth = 2; g.beginPath(); g.arc(safe.x + 9, ty + 12, 13 + 4 * Math.sin(t * 3), 0, Math.PI * 2); g.stroke();
          text(g, kick, safe.x + 34, ty + 12, { size: portrait ? 30 : 24, weight: 500, family: 'mono', color: '#d9dbe6', baseline: 'middle', tracking: 4, maxW: (portrait ? safe.w : W * 0.5) - 40 });
          g.restore();
        }
        const finalK = seg(t, 11.2, 12.2, ease.outCubic);
        if (tIn > 0 && tOut < 1) {
          head.lines.forEach((ln, i) => {
            const k = seg(t, 0.35 + i * 0.15, 1.3 + i * 0.15, ease.outCubic) * (1 - tOut);
            g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 24);
            text(g, ln, safe.x, ty + 44 + head.size * 0.9 + i * head.lineHeight, { size: head.size, weight: 700, family: 'grotesk', color: '#ffffff', tracking: -head.size * 0.02, shadow: { color: 'rgba(0,0,0,.6)', blur: 24, y: 2 } });
            g.restore();
          });
        }

        // ---------- callouts ----------
        CALL.forEach((c, i) => {
          if (!String(c.label || '').trim()) return;
          const k = window01(t, c.at, 9.2, 0.7, 0.5);
          if (k <= 0) return;
          const [ax, ay] = c.anchor(), right = c.pos[0] > W / 2;
          const lx = c.pos[0], ly = c.pos[1];
          const maxW = portrait ? W * 0.5 : W * 0.24;
          const sz = Math.min(cSize, fitText(g, c.label, maxW, cSize, 14, 600, 'grotesk'));
          g.save(); g.font = lib.font(600, sz, 'grotesk'); const tw = g.measureText(c.label).width; g.restore();
          const elbowX = right ? lx - tw - 30 : lx + tw + 30;
          const line = seg(t, c.at, c.at + 0.6, ease.inOutCubic);
          scrim(g, right ? lx - tw / 2 : lx + tw / 2, ly + 6, tw * 0.8 + 40, sz * 2.2, k * 0.9);
          g.save(); g.globalAlpha = k;
          g.strokeStyle = rgba('#ffffff', 0.75); g.lineWidth = 2;
          const pts = [[ax, ay], [elbowX, ly + 14], [right ? lx - tw - 8 : lx + tw + 8, ly + 14]];
          lib.polyline(g, pts, line, { color: rgba('#ffffff', 0.8), width: 2 });
          g.strokeStyle = rgba(A, 0.95); g.lineWidth = 2.5; g.beginPath(); g.arc(ax, ay, 9 + 3 * Math.sin(t * 4 + i), 0, Math.PI * 2); g.stroke();
          lib.circle(g, ax, ay, 3.5, '#ffffff');
          const tk = seg(t, c.at + 0.35, c.at + 0.9, ease.outCubic);
          text(g, `0${i + 1}`, right ? lx : lx, ly - sz * 0.5, { size: sz * 0.55, weight: 500, family: 'mono', color: A, align: right ? 'right' : 'left', alpha: tk, tracking: 2 });
          text(g, c.label, lx, ly + 14 + sz * 0.36, { size: sz, weight: 600, family: 'grotesk', color: '#ffffff', align: right ? 'right' : 'left', alpha: tk, shadow: { color: 'rgba(0,0,0,.7)', blur: 16, y: 2 } });
          g.restore();
        });

        // ---------- finale: the number ----------
        if (finalK > 0) {
          const v = countUp(p.statValue, seg(t, 11.2, 12.5, ease.outCubic), { compact: p.statValue >= 1e6 });
          const cy = portrait ? H * 0.75 : H * 0.835;
          g.save(); g.globalAlpha = finalK; g.translate(0, (1 - finalK) * 30);
          text(g, v, W / 2, cy, { size: statSize, weight: 400, family: 'bebas', color: '#ffffff', align: 'center', baseline: 'alphabetic', tracking: statSize * 0.02, shadow: { color: rgba(A, 0.55), blur: 40, y: 0 } });
          statLab.lines.forEach((ln, i) => text(g, ln, W / 2, cy + statLab.size * 1.25 + i * statLab.lineHeight, { size: statLab.size, weight: 500, family: 'grotesk', color: mixColor(A, '#ffffff', 0.55), align: 'center', tracking: 1 }));
          g.restore();
          // title returns as a quiet top line for the thumbnail
          if (portrait) text(g, p.title, W / 2, safe.y + 110, { size: 52, weight: 700, family: 'grotesk', color: '#ffffff', align: 'center', alpha: finalK, maxW: safe.w, tracking: -0.5 });
          else finTitle.lines.forEach((ln, i) => text(g, ln, safe.x, ty + 44 + finTitle.size * 0.9 + i * finTitle.lineHeight, { size: finTitle.size, weight: 700, family: 'grotesk', color: '#ffffff', alpha: finalK, tracking: -0.5, shadow: { color: 'rgba(0,0,0,.7)', blur: 18, y: 2 } }));
        }

        vignette(g, W, H, 0.5);
        grain(g, W, H, t, 0.07);
      },
    };
  },
};
