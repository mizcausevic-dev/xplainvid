// Fluid Shader: a full-screen GLSL ShaderMaterial. Three nested layers of domain-warped fbm make a slow
// satin fluid; screen-space derivatives fake a surface normal for specular sheen and thin-film iridescence,
// all tinted from the payload colours. The time uniform comes only from t, so every frame is deterministic.
// An iris reveal opens it, the palette shifts on the beats, a slow zoom pushes in under a clean headline.
export default {
  id: 'fluid-shader',
  title: 'Fluid Shader',
  tagline: 'Domain-warped satin fluid with iridescent sheen, an iris reveal and a slow push under your headline.',
  tech: '3d',
  duration: 10,
  mood: 'calm',
  poster: 9.2,
  palette: ['#07061a', '#7b5cff', '#00d1b2', '#ffb3c7', '#f4f1ff'],
  tags: ['shader', 'generative', 'abstract', 'gradient', 'iridescent', 'fluid', 'ambient', 'brand'],
  bestFor: ['Ambient brand loops and title cards', 'Music or podcast visualizer intros', 'Calm section openers'],
  three: { shadows: false, toneMapping: 'none', exposure: 1 },
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 32 },
    { key: 'title', label: 'Headline', type: 'text', max: 40 },
    { key: 'sub', label: 'Subline', type: 'text', max: 64 },
    { key: 'accent', label: 'Colour A', type: 'color' },
    { key: 'accent2', label: 'Colour B', type: 'color' },
    { key: 'flow', label: 'Flow', type: 'select', options: [{ value: 'silk', label: 'Silk (slow, smooth)' }, { value: 'marble', label: 'Marble (tight veins)' }, { value: 'storm', label: 'Storm (fast, turbulent)' }] },
  ],
  defaults: {
    kicker: 'Generative series / 02',
    title: 'Let the colour do the thinking',
    sub: 'Studies in motion, made from nothing but math.',
    accent: '#7b5cff',
    accent2: '#00d1b2',
    flow: 'silk',
  },
  prompt: 'Make a 10-second Fluid Shader title card: an iris opens on a domain-warped satin fluid in {accent} and {accent2}, the headline "{title}" rises in, the palette shifts on the beat, "{sub}" fades in during a slow push.',
  sfx: () => [{ t: 0.05, id: 'swell' }, { t: 1.3, id: 'whoosh' }, { t: 3.6, id: 'riser' }, { t: 4.8, id: 'ding' }, { t: 7.0, id: 'swell' }, { t: 8.4, id: 'tick' }],

  setup({ W, H, portrait, p, lib, safe, THREE }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, font } = lib;
    const A = p.accent, B = p.accent2;
    const C = mixColor(mixColor(A, B, 0.5), '#ffc4d6', 0.55); // warm highlight between the two
    const title = String(p.title || '').trim();
    const kicker = String(p.kicker || '').trim();
    const sub = String(p.sub || '').trim();
    const flow = { silk: [0.11, 3.2, 1.9], marble: [0.08, 4.6, 3.1], storm: [0.24, 4.0, 2.4] }[p.flow] || [0.11, 3.2, 1.9];
    const v3 = (hex) => { const c = lib.hexToRgb(hex); return new THREE.Vector3(c.r / 255, c.g / 255, c.b / 255); };

    const uniforms = {
      uTime: { value: 0 }, uAspect: { value: W / H }, uZoom: { value: 1 }, uReveal: { value: 0 }, uPhase: { value: 0 }, uRipple: { value: 0 },
      uSpeed: { value: flow[0] }, uWarp: { value: flow[1] }, uScale: { value: flow[2] },
      uA: { value: v3(A) }, uB: { value: v3(B) }, uC: { value: v3(C) }, uDeep: { value: v3(mixColor('#05040f', A, 0.12)) },
      uCenter: { value: new THREE.Vector2(portrait ? 0.0 : 0.12, portrait ? 0.1 : 0.0) },
    };
    const frag = /* glsl */`
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uAspect, uZoom, uReveal, uPhase, uRipple, uSpeed, uWarp, uScale;
      uniform vec3 uA, uB, uC, uDeep;
      uniform vec2 uCenter;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      const mat2 R = mat2(1.6, 1.2, -1.2, 1.6);
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = R * p; a *= 0.5; } return v; }
      float fbm3(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = R * p; a *= 0.5; } return v / 0.875; }
      void main() {
        vec2 uv = vUv - 0.5; uv.x *= uAspect;
        vec2 p = (uv - uCenter * 0.0) * (uScale / uZoom) + uCenter;
        float t = uTime * uSpeed;
        // ripple: a soft radial push on the beat
        float d0 = length(uv);
        p += normalize(uv + 1e-4) * uRipple * 0.18 * sin(d0 * 14.0 - uTime * 5.0) * exp(-d0 * 1.6);
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + uWarp * q + vec2(1.7, 9.2) + 0.6 * t), fbm(p + uWarp * q + vec2(8.3, 2.8) - 0.5 * t));
        float f = fbm(p + uWarp * r);
        // a smoother height field (3 octaves) drives the lighting so the surface reads as satin, not crumple
        float h = fbm3(p + uWarp * r);
        // colour: deep base -> A by density, B by the first warp, warm highlight on the ridges
        vec3 col = mix(uDeep, uA, smoothstep(0.12, 0.75, f * f * 2.4));
        float bAmt = smoothstep(0.3, 1.0, length(q)) * mix(0.3, 1.0, uPhase);
        col = mix(col, uB, bAmt);
        col = mix(col, uC, smoothstep(0.5, 1.0, r.x * r.y * 2.3) * 0.7);
        // pseudo normal from screen-space derivatives (resolution-independent: divide by d(p)/d(pixel))
        float px = max(1e-5, abs(dFdx(p.x)) + abs(dFdy(p.x)));
        vec2 gr = vec2(dFdx(h), dFdy(h)) / px;
        vec3 n = normalize(vec3(-gr * 0.07, 1.0));
        vec3 l = normalize(vec3(-0.45, 0.55, 0.7));
        float diff = clamp(dot(n, l), 0.0, 1.0);
        float spec = pow(clamp(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 14.0);
        float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 1.2);
        // thin-film iridescence: rainbow bands that ride the iso-lines of the fluid
        vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + h * 2.4 + uPhase * 0.4));
        float bands = pow(abs(sin(h * 22.0 + uTime * 0.15)), 10.0);
        col = col * (0.62 + 0.6 * diff) + spec * 0.45 * mix(vec3(1.0), uC, 0.35);
        col += film * (fres * 0.5 + bands * 0.22) * (0.6 + 0.4 * uPhase);
        col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.18);
        // iris reveal with a glowing rim
        float ir = uReveal * 1.25;
        float mask = smoothstep(ir, ir - 0.12, d0);
        float rim = exp(-abs(d0 - ir) * 30.0) * (1.0 - smoothstep(0.85, 1.0, uReveal));
        col = col * mask + rim * mix(uC, vec3(1.0), 0.5) * 0.9;
        // vignette + film grain (grain seeded from the frame index => deterministic)
        col *= 1.0 - 0.55 * smoothstep(0.45, 1.25, length(uv * vec2(1.0 / max(uAspect, 1.0), 1.0 / max(1.0 / uAspect, 1.0)) * 1.6));
        float gn = hash(floor(gl_FragCoord.xy) + floor(uTime * 24.0) * 7.31) - 0.5;
        col += gn * 0.045;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`;
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: frag, depthTest: false, depthWrite: false,
    }));
    quad.frustumCulled = false; scene.add(quad);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // ---------- overlay layout ----------
    const m = lib.makeCanvas(8, 8).getContext('2d');
    const tBox = portrait ? { x: safe.x, y: H * 0.5, w: safe.w, h: H * 0.2 } : { x: safe.x, y: H * 0.5, w: W * 0.66, h: H * 0.28 };
    const longest = title.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
    const maxT = Math.max(64, Math.min(portrait ? 190 : 170, longest ? fitText(m, longest, tBox.w, 200, 30, 700, 'grotesk') : 170));
    const TP = fitParagraph(m, title, tBox.w, tBox.h, maxT, 30, 700, 'grotesk', 1.02, portrait ? 4 : 3);
    const tBottom = tBox.y + tBox.h;
    const tTop = tBottom - TP.lines.length * TP.lineHeight;
    // formula chrome (bottom right): measured so the subline never runs into it
    const fs = portrait ? 22 : 20;
    const formula = 'f(p) = fbm(p + w·fbm(p + w·fbm(p)))';
    m.font = font(400, fs, 'mono');
    const formulaW = m.measureText(formula).width;
    const subSize = portrait ? 40 : 36;
    const subW = portrait ? safe.w : Math.min(W * 0.5, safe.w - formulaW - 48);
    const SP = fitParagraph(m, sub, subW, subSize * 2.6, subSize, 18, 500, 'sans', 1.3, 2);
    // kicker + palette chips: chips share the kicker row only when both fit with a gap, else they drop to a second row
    const ks = portrait ? 30 : 26;
    const kMaxW = safe.w * (portrait ? 0.82 : 0.55);
    m.font = font(700, ks, 'mono');
    const kStr = kicker.toUpperCase();
    const kickerW = kStr ? Math.min(kMaxW, m.measureText(kStr).width + 4 * Math.max(0, [...kStr].length - 1)) : 0;
    const chipGap = portrait ? 210 : 190, chipCS = portrait ? 26 : 22;
    m.font = font(500, chipCS, 'mono');
    const chipLabelW = Math.max(...[A, B, C].map((c) => m.measureText(c.toUpperCase()).width));
    const chipsW = chipGap * 2 + 44 + chipLabelW;
    const chipsInline = !portrait && safe.x + 52 + kickerW + 48 <= safe.x + safe.w - chipsW;
    const chipX = (i) => (chipsInline ? safe.x + safe.w - chipsW + i * chipGap : safe.x + i * chipGap);
    const chipY = chipsInline ? safe.y + ks - 18 : safe.y + ks + (portrait ? 50 : 40);

    return {
      scene, camera,
      update(t) {
        uniforms.uTime.value = t + 11.0;
        uniforms.uReveal.value = seg(t, 0.0, 1.4, ease.outCubic);
        uniforms.uZoom.value = 1 + 0.32 * seg(t, 0, 10, ease.inOutSine) + 0.05 * seg(t, 7.0, 8.2, ease.inOutCubic);
        uniforms.uPhase.value = seg(t, 3.6, 4.9, ease.inOutCubic) * (1 - 0.6 * seg(t, 7.0, 8.4, ease.inOutCubic));
        uniforms.uRipple.value = Math.exp(-Math.max(0, t - 3.6) * 2.2) * seg(t, 3.5, 3.6) + 0.6 * Math.exp(-Math.max(0, t - 7.0) * 2.2) * seg(t, 6.9, 7.0);
      },
      draw(g, t) {
        // legibility: a soft dark wash under the type
        const wash = seg(t, 0.8, 1.8);
        if (wash > 0) {
          const gr = g.createLinearGradient(0, portrait ? H * 0.32 : H * 0.35, 0, H);
          gr.addColorStop(0, 'rgba(4,3,12,0)'); gr.addColorStop(0.55, `rgba(4,3,12,${0.5 * wash})`); gr.addColorStop(1, `rgba(4,3,12,${0.72 * wash})`);
          g.fillStyle = gr; g.fillRect(0, 0, W, H);
          const gt = g.createLinearGradient(0, 0, 0, H * 0.24);
          gt.addColorStop(0, `rgba(4,3,12,${0.4 * wash})`); gt.addColorStop(1, 'rgba(4,3,12,0)');
          g.fillStyle = gt; g.fillRect(0, 0, W, H * 0.24);
        }
        // hairline frame with corner ticks
        const fk = seg(t, 0.4, 1.4, ease.outCubic);
        const inset = portrait ? 34 : 40;
        g.save(); g.globalAlpha = 0.5 * fk; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
        g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
        g.lineWidth = 4; const tl = 26;
        [[inset, inset, 1, 1], [W - inset, inset, -1, 1], [W - inset, H - inset, -1, -1], [inset, H - inset, 1, -1]].forEach(([x, y, sx, sy]) => {
          g.beginPath(); g.moveTo(x, y + sy * tl); g.lineTo(x, y); g.lineTo(x + sx * tl, y); g.stroke();
        });
        g.restore();

        // kicker
        const kk = seg(t, 0.9, 1.6, ease.outCubic);
        if (kk > 0 && kicker) {
          const ky = portrait ? safe.y + ks : safe.y + ks;
          g.save(); g.globalAlpha = kk;
          g.fillStyle = '#ffffff'; g.fillRect(safe.x, ky - ks * 0.38, 36 * kk, 3);
          text(g, kStr, safe.x + 52, ky, { size: ks, weight: 700, family: 'mono', color: '#ffffff', tracking: 4, baseline: 'middle', maxW: kMaxW });
          g.restore();
        }
        // palette chips (decorative: show the live colours)
        const ck = seg(t, 4.6, 5.4, ease.outCubic);
        if (ck > 0) {
          const cs = chipCS, cols = [A, B, C];
          cols.forEach((c, i) => {
            const k = seg(t, 4.6 + i * 0.12, 5.2 + i * 0.12, ease.outBack);
            if (k <= 0) return;
            const x = chipX(i), y = chipY;
            g.save(); g.globalAlpha = clamp(k);
            g.beginPath(); g.arc(x + 16, y + 18, 16 * clamp(k, 0, 1.2), 0, Math.PI * 2); g.fillStyle = c; g.fill();
            g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
            text(g, c.toUpperCase(), x + 44, y + 18, { size: cs, weight: 500, family: 'mono', color: 'rgba(255,255,255,.85)', baseline: 'middle' });
            g.restore();
          });
        }
        // headline: words rise from a mask, then an outlined echo slides out behind on the second beat
        const echo = seg(t, 7.0, 8.2, ease.inOutCubic);
        TP.lines.forEach((ln, i) => {
          const k = seg(t, 1.2 + i * 0.22, 2.1 + i * 0.22, ease.outExpo);
          if (k <= 0) return;
          const top = tTop + i * TP.lineHeight, s = TP.size;
          if (echo > 0) {
            g.save(); g.globalAlpha = 0.45 * echo; g.font = font(700, s, 'grotesk'); if ('letterSpacing' in g) g.letterSpacing = `${-s * 0.03}px`;
            g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.strokeText(ln, tBox.x + echo * s * 0.06, top + s * 0.82 - echo * s * 0.06 - TP.lineHeight * 0.0);
            g.restore();
          }
          g.save(); g.beginPath(); g.rect(tBox.x - 10, top - s * 0.1, W, TP.lineHeight + s * 0.32); g.clip();
          g.translate(0, (1 - k) * TP.lineHeight * 1.1);
          text(g, ln, tBox.x, top + s * 0.82, { size: s, weight: 700, family: 'grotesk', color: '#ffffff', tracking: -s * 0.03, shadow: { color: 'rgba(0,0,0,.35)', blur: 30, y: 6 } });
          g.restore();
        });
        // sub
        const sk = seg(t, 4.9, 5.8, ease.outCubic);
        if (sk > 0 && SP.lines.length) {
          const sy = tBottom + SP.size * 1.25;
          g.save(); g.globalAlpha = sk; g.translate(0, (1 - sk) * 16);
          SP.lines.forEach((ln, i) => text(g, ln, tBox.x, sy + i * SP.lineHeight, { size: SP.size, weight: 500, color: 'rgba(255,255,255,.82)' }));
          g.restore();
        }
        // formula chrome
        const fx = seg(t, 2.4, 3.2);
        if (fx > 0) {
          const x = portrait ? safe.x + safe.w : safe.x + safe.w, y = portrait ? safe.y + safe.h : safe.y + safe.h;
          g.save(); g.globalAlpha = 0.7 * fx;
          text(g, formula, x, y - fs * 1.5, { size: fs, weight: 400, family: 'mono', color: '#ffffff', align: 'right' });
          text(g, `t = ${t.toFixed(2)}   zoom ${(uniforms.uZoom.value).toFixed(3)}`, x, y, { size: fs, weight: 400, family: 'mono', color: 'rgba(255,255,255,.7)', align: 'right' });
          g.restore();
        }
      },
    };
  },
};
