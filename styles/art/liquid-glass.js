// Liquid Glass: a refractive glass blob (physical transmission, dispersion, a touch of iridescence) whose
// vertices are displaced every frame by seeded 3D noise of t. It grows from a droplet, drifts across a bold
// typographic poster (the type and striped accent disc bend through it), throws off a satellite drop that
// orbits and re-merges, then settles over the disc for the held final frame.
export default {
  id: 'liquid-glass',
  title: 'Liquid Glass',
  tagline: 'A morphing glass blob refracts bold poster type and a striped accent disc behind it.',
  tech: '3d',
  duration: 12,
  mood: 'cinematic',
  featured: true,
  poster: 11.2,
  palette: ['#ece6db', '#121214', '#ff5a1f', '#c9d6ff', '#8f877c'],
  tags: ['glass', 'refraction', '3d', 'premium', 'poster', 'typography', 'material', 'abstract'],
  bestFor: ['Premium brand or product openers', 'Design-forward announcements', 'Abstract title cards'],
  three: { shadows: false, exposure: 1.0, toneMapping: 'aces' },
  fields: [
    { key: 'kicker', label: 'Kicker', type: 'text', max: 32 },
    { key: 'title', label: 'Poster headline', type: 'text', max: 36 },
    { key: 'sub', label: 'Subline', type: 'text', max: 64 },
    { key: 'label', label: 'Callout label', type: 'text', max: 24 },
    { key: 'accent', label: 'Disc colour', type: 'color' },
    { key: 'paperTone', label: 'Poster', type: 'select', options: [{ value: 'light', label: 'Light paper' }, { value: 'dark', label: 'Ink black' }] },
  ],
  defaults: {
    kicker: 'Material study / 01',
    title: 'Clarity bends the light',
    sub: 'A new lens on everything you ship.',
    label: 'Index of refraction 1.45',
    accent: '#ff5a1f',
    paperTone: 'light',
  },
  prompt: 'Make a 12-second Liquid Glass opener: a glass blob grows from a droplet in front of the poster headline "{title}", drifts across it bending the type, throws off a satellite drop labelled "{label}", re-merges over the accent disc and lands on "{sub}".',
  sfx: () => [{ t: 0.05, id: 'swell' }, { t: 0.5, id: 'pop' }, { t: 2.2, id: 'whoosh' }, { t: 3.6, id: 'pop' }, { t: 4.1, id: 'tick' }, { t: 6.1, id: 'whoosh' }, { t: 8.1, id: 'pop' }, { t: 8.8, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, font, rng } = lib;
    const A = p.accent;
    // square canvases get their own layout: headline column on the left, a smaller disc low on the right
    const square = !portrait && W / H < 1.3;
    const dark = p.paperTone === 'dark';
    const PAPER = dark ? '#111113' : '#ece6db', INK = dark ? '#efe9df' : '#121214', MUTED = dark ? '#8b867e' : '#7d766c';
    const title = String(p.title || '').trim();
    const kicker = String(p.kicker || '').trim();
    const sub = String(p.sub || '').trim();
    const label = String(p.label || '').trim();

    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 1.0);
    const camera = kit.makeCamera(W, H, 30);
    const CZ = 10, PZ = -3, M = 1.14;
    camera.position.set(0, 0, CZ); camera.lookAt(0, 0, 0);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfH0 = CZ * tanH, halfW0 = halfH0 * (W / H);

    // ---------- seeded 3D gradient noise ----------
    const perm = new Uint8Array(512);
    { const r = rng(4417), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) perm[i] = a[i & 255]; }
    const fade = (x) => x * x * x * (x * (x * 6 - 15) + 10);
    const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
    const noise3 = (x, y, z) => {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
      x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      const u = fade(x), v = fade(y), w = fade(z);
      const a = perm[X] + Y, aa = perm[a] + Z, ab = perm[a + 1] + Z, b = perm[X + 1] + Y, ba = perm[b] + Z, bb = perm[b + 1] + Z;
      return lerp(lerp(lerp(grad(perm[aa], x, y, z), grad(perm[ba], x - 1, y, z), u), lerp(grad(perm[ab], x, y - 1, z), grad(perm[bb], x - 1, y - 1, z), u), v),
        lerp(lerp(grad(perm[aa + 1], x, y, z - 1), grad(perm[ba + 1], x - 1, y, z - 1), u), lerp(grad(perm[ab + 1], x, y - 1, z - 1), grad(perm[bb + 1], x - 1, y - 1, z - 1), u), v), w);
    };

    // ---------- indexed icosphere (smooth shared normals, no seams) ----------
    const icosphere = (detail) => {
      const tt = (1 + Math.sqrt(5)) / 2;
      let verts = [[-1, tt, 0], [1, tt, 0], [-1, -tt, 0], [1, -tt, 0], [0, -1, tt], [0, 1, tt], [0, -1, -tt], [0, 1, -tt], [tt, 0, -1], [tt, 0, 1], [-tt, 0, -1], [-tt, 0, 1]]
        .map(([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; });
      let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      for (let d = 0; d < detail; d++) {
        const cache = new Map(), next = [];
        const mid = (a, b) => {
          const k = a < b ? a * 100000 + b : b * 100000 + a; if (cache.has(k)) return cache.get(k);
          const va = verts[a], vb = verts[b], m = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2, (va[2] + vb[2]) / 2], l = Math.hypot(...m);
          verts.push([m[0] / l, m[1] / l, m[2] / l]); cache.set(k, verts.length - 1); return verts.length - 1;
        };
        for (const [a, b, c] of faces) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
        faces = next;
      }
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(verts.length * 3); verts.forEach((v, i) => pos.set(v, i * 3));
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(pos.slice(), 3));
      geo.setIndex(faces.flat());
      return { geo, base: pos.slice() };
    };

    // ---------- backdrop poster (canvas texture, laid out in screen space) ----------
    const TW = portrait ? 1152 : 2048, TH = portrait ? 2048 : 1152;
    const disc = portrait ? { x: W * 0.5, y: H * 0.6, r: W * 0.31 } : square ? { x: W * 0.75, y: H * 0.64, r: H * 0.22 } : { x: W * 0.715, y: H * 0.5, r: H * 0.3 };
    const meas = lib.makeCanvas(8, 8).getContext('2d');
    // square: the headline column ends before the glass sphere's left edge in the final hold (disc.x - 0.8 r - margin)
    const tBox = portrait ? { x: safe.x, y: safe.y + 110, w: safe.w, h: H * 0.36 }
      : square ? { x: safe.x, y: safe.y + 120, w: disc.x - disc.r * 0.8 - 40 - safe.x, h: H * 0.42 }
      : { x: safe.x, y: safe.y + 120, w: W * 0.62, h: H * 0.6 };
    const longest = title.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');
    const maxT = Math.max(80, Math.min(portrait ? 210 : 230, longest ? fitText(meas, longest, tBox.w, 240, 40, 900, 'sans') : 230));
    const TP = fitParagraph(meas, title, tBox.w, tBox.h, maxT, 40, 900, 'sans', 0.94, portrait ? 4 : 3);
    const tTop = portrait ? tBox.y : tBox.y + (tBox.h - TP.lines.length * TP.lineHeight) * 0.12;
    const paperCanvas = lib.makeCanvas(TW, TH);
    { const c = paperCanvas.getContext('2d'); lib.paper(c, TW, TH, PAPER, 21); }
    const poster = kit.canvasTexture(TW, TH, (g, w, h, st) => {
      const k = st || { lines: 1, disc: 1, rules: 1 };
      g.drawImage(paperCanvas, 0, 0);
      g.save(); g.scale(w / (M * W), h / (M * H)); g.translate(((M - 1) / 2) * W, ((M - 1) / 2) * H);
      // hairline rules + tiny chrome
      g.strokeStyle = rgba(INK, 0.22); g.lineWidth = 1.5;
      const rows = portrait ? [0.08, 0.6, 0.86] : [0.1, 0.84];
      rows.forEach((fy, i) => { const pr = clamp(k.rules * 1.6 - i * 0.25); g.beginPath(); g.moveTo(-W * 0.1, H * fy); g.lineTo(-W * 0.1 + W * 1.2 * pr, H * fy); g.stroke(); });
      // striped accent disc
      const dr = disc.r * ease.outBack(clamp(k.disc));
      if (dr > 1) {
        g.save(); g.beginPath(); g.arc(disc.x, disc.y, dr, 0, Math.PI * 2); g.clip();
        const dg = g.createLinearGradient(disc.x - dr, disc.y - dr, disc.x + dr, disc.y + dr);
        dg.addColorStop(0, mixColor(A, '#ffffff', 0.18)); dg.addColorStop(1, shade(A, -0.18));
        g.fillStyle = dg; g.fillRect(disc.x - dr, disc.y - dr, dr * 2, dr * 2);
        g.fillStyle = rgba(shade(A, -0.55), 0.55);
        for (let x = disc.x - dr; x < disc.x + dr; x += 26) g.fillRect(x, disc.y - dr, 9, dr * 2);
        g.restore();
        g.strokeStyle = rgba(INK, 0.5); g.lineWidth = 2; g.beginPath(); g.arc(disc.x, disc.y, dr + 18, 0, Math.PI * 2); g.stroke();
      }
      // fine dot grid that bends nicely through the glass
      g.fillStyle = rgba(INK, 0.28);
      for (let y = H * 0.14; y < H * 0.95; y += 36) for (let x = W * 0.03; x < W * 0.99; x += 36) g.fillRect(x, y, 3, 3);
      // the headline
      TP.lines.forEach((ln, i) => {
        const kk = clamp(k.lines * (TP.lines.length + 1) - i);
        if (kk <= 0) return;
        const top = tTop + i * TP.lineHeight;
        g.save(); g.beginPath(); g.rect(tBox.x - 20, top - TP.size * 0.1, W, TP.lineHeight + TP.size * 0.32); g.clip();
        g.translate(0, (1 - ease.outExpo(kk)) * TP.lineHeight * 1.1);
        text(g, ln, tBox.x - TP.size * 0.04, top + TP.size * 0.8, { size: TP.size, weight: 900, color: INK, tracking: -TP.size * 0.045 });
        g.restore();
      });
      g.restore();
    });
    const pH = 2 * (CZ - PZ) * tanH * M, pW = pH * (W / H);
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(pW, pH), new THREE.MeshBasicMaterial({ map: poster.texture, toneMapped: false }));
    backdrop.position.z = PZ; scene.add(backdrop);
    let posterKey = '';
    const posterAt = (t) => {
      const st = { lines: seg(t, 0.0, 1.3, ease.linear), disc: seg(t, 0.1, 1.0, ease.linear), rules: seg(t, 0.0, 1.0, ease.outCubic) };
      const key = `${Math.round(st.lines * 120)}|${Math.round(st.disc * 120)}|${Math.round(st.rules * 60)}`;
      if (key !== posterKey) { posterKey = key; poster.redraw({ lines: Math.round(st.lines * 120) / 120, disc: Math.round(st.disc * 120) / 120, rules: Math.round(st.rules * 60) / 60 }); }
    };

    // soft shadow + caustic that the blob throws on the poster
    const shadowTex = kit.canvasTexture(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, rgba(mixColor(A, '#ffffff', 0.6), 0.55)); gr.addColorStop(0.28, rgba(mixColor(A, '#ffffff', 0.3), 0.18));
      gr.addColorStop(0.55, 'rgba(10,8,6,0.22)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex.texture, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.position.z = PZ + 0.02; scene.add(shadow);

    // ---------- glass ----------
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 1.35, ior: 1.45,
      dispersion: 3.5, iridescence: 0.35, iridescenceIOR: 1.3, iridescenceThicknessRange: [120, 420],
      clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1, envMapIntensity: 1.25,
      attenuationColor: new THREE.Color(mixColor(A, '#ffffff', 0.82)), attenuationDistance: 4,
    });
    const R0 = portrait ? 1.15 : square ? 0.86 : 1.22;
    const big = icosphere(5);
    const blob = new THREE.Mesh(big.geo, glassMat); blob.frustumCulled = false; scene.add(blob);
    const small = icosphere(3);
    const drop = new THREE.Mesh(small.geo, glassMat); drop.frustumCulled = false; scene.add(drop);
    const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(-4, 6, 8); scene.add(key);
    const rim = new THREE.DirectionalLight(mixColor(A, '#ffffff', 0.5), 1.4); rim.position.set(5, -2, -2); scene.add(rim);

    const displace = (mesh, geoInfo, t, amp, freq, seed) => {
      const pos = mesh.geometry.attributes.position.array, b = geoInfo.base, s = t * 0.45;
      for (let i = 0; i < b.length; i += 3) {
        const x = b[i], y = b[i + 1], z = b[i + 2];
        const n = noise3(x * freq + s + seed, y * freq - s * 0.8, z * freq + s * 0.6) * 0.72
          + noise3(x * freq * 2.2 - s * 1.3, y * freq * 2.2 + seed, z * freq * 2.2 + s) * 0.28;
        const d = 1 + amp * n;
        pos[i] = x * d; pos[i + 1] = y * d; pos[i + 2] = z * d;
      }
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    };

    // blob path in screen fractions (u, v) + world z, eased stop-to-stop: each stop is a beat
    const keys = square
      ? [{ t: 0, u: 0.7, v: 0.6, z: 0.6 }, { t: 1.5, u: 0.7, v: 0.6, z: 0.6 }, { t: 3.4, u: 0.3, v: 0.38, z: 0.85 }, { t: 6.0, u: 0.5, v: 0.56, z: 0.7 }, { t: 8.6, u: 0.75, v: 0.64, z: 0.5 }]
      : portrait
      ? [{ t: 0, u: 0.5, v: 0.6, z: 0.6 }, { t: 1.5, u: 0.5, v: 0.6, z: 0.6 }, { t: 3.4, u: 0.34, v: 0.36, z: 0.8 }, { t: 6.0, u: 0.64, v: 0.46, z: 0.7 }, { t: 8.6, u: 0.5, v: 0.6, z: 0.5 }]
      : [{ t: 0, u: 0.6, v: 0.5, z: 0.6 }, { t: 1.5, u: 0.6, v: 0.5, z: 0.6 }, { t: 3.4, u: 0.33, v: 0.42, z: 0.9 }, { t: 6.0, u: 0.5, v: 0.6, z: 0.7 }, { t: 8.6, u: 0.715, v: 0.5, z: 0.5 }];
    const pathAt = (t) => {
      let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], f = a === b ? 0 : ease.inOutCubic(clamp((t - a.t) / (b.t - a.t)));
      const u = lerp(a.u, b.u, f), v = lerp(a.v, b.v, f), z = lerp(a.z, b.z, f);
      const k = (CZ - z) / CZ; // keep the screen position regardless of depth
      return new THREE.Vector3((u - 0.5) * 2 * halfW0 * k, (0.5 - v) * 2 * halfH0 * k, z);
    };
    const proj = (v) => kit.project(v, camera, W, H);
    const tmp = new THREE.Vector3();

    let state = { bc: new THREE.Vector3(), bs: 1, dc: new THREE.Vector3(), ds: 0 };
    return {
      scene, camera,
      update(t) {
        posterAt(t);
        // gentle handheld drift; tiny push-in across the film
        camera.position.set(lib.wobble(t, 0.25, 3) * 0.08, lib.wobble(t, 0.25, 9) * 0.05, CZ - 0.35 * seg(t, 0, 12, ease.inOutSine));
        camera.lookAt(0, 0, PZ);
        // growth from a droplet with an elastic overshoot
        const grow = t < 1.4 ? clamp(ease.outBack(seg(t, 0.0, 1.0), 2.2), 0, 1.3) : 1;
        const splash = Math.exp(-Math.max(0, t) * 2.5) * 0.2;
        const pulse = 0.12 * Math.exp(-Math.max(0, t - 3.6) * 3) * seg(t, 3.5, 3.6) + 0.1 * Math.exp(-Math.max(0, t - 8.3) * 3) * seg(t, 8.2, 8.3);
        const calm = 1 - 0.62 * seg(t, 8.4, 10.2, ease.inOutSine);
        const amp = (0.16 + splash + pulse) * calm;
        displace(blob, big, t, amp, 1.15, 0);
        const c = pathAt(t);
        blob.position.copy(c);
        const sc = R0 * Math.max(0.02, grow);
        // squash and stretch from the path velocity
        const c2 = pathAt(t + 0.05), vx = (c2.x - c.x) / 0.05, vy = (c2.y - c.y) / 0.05, sp = Math.min(0.14, Math.hypot(vx, vy) * 0.035);
        const ang = Math.atan2(vy, vx);
        blob.rotation.set(0, 0, ang);
        blob.scale.set(sc * (1 + sp), sc * (1 - sp * 0.7), sc * (1 - sp * 0.3));
        // satellite drop: pops out at 3.6 s, orbits through depth, re-merges at ~8.3 s
        const out = seg(t, 3.55, 4.2, ease.outBack), back = seg(t, 7.7, 8.35, ease.inCubic);
        const ds = 0.34 * out * (1 - back);
        const orbitA = (t - 3.6) * 1.25 + 0.6, orbitR = R0 * 1.75 * out * (1 - back);
        drop.visible = ds > 0.01;
        drop.position.set(c.x + Math.cos(orbitA) * orbitR, c.y + Math.sin(orbitA) * orbitR * 0.55, c.z + Math.sin(orbitA) * 1.2 * out);
        drop.scale.setScalar(Math.max(0.001, ds));
        if (drop.visible) displace(drop, small, t + 5, 0.2, 1.6, 7);
        // shadow/caustic on the poster, offset down-right from the light
        const sk = (CZ - PZ) / (CZ - c.z);
        shadow.position.set(c.x * sk + 0.45, c.y * sk - 0.6, PZ + 0.02);
        shadow.scale.setScalar(sc * 3.6);
        shadow.material.opacity = clamp(grow);
        state = { bc: c.clone(), bs: sc, dc: drop.position.clone(), ds };
      },
      draw(g, t) {
        // kicker + top rule
        const kk = seg(t, 0.5, 1.2, ease.outCubic);
        const ks = portrait ? 32 : 28;
        if (kk > 0 && kicker) {
          g.save(); g.globalAlpha = kk; g.translate((1 - kk) * -30, 0);
          g.fillStyle = A; g.beginPath(); g.arc(safe.x + 9, safe.y + ks * 0.62, 9, 0, Math.PI * 2); g.fill();
          text(g, kicker.toUpperCase(), safe.x + 32, safe.y + ks, { size: ks, weight: 700, family: 'mono', color: INK, tracking: 3, maxW: safe.w * 0.7 });
          g.restore();
        }
        // corner chrome: a frame counter
        g.save(); g.globalAlpha = seg(t, 0.8, 1.4);
        text(g, `${String(Math.floor(t * 24) % 1000).padStart(3, '0')} / 288`, safe.x + safe.w, safe.y + ks, { size: ks * 0.8, weight: 400, family: 'mono', color: MUTED, align: 'right' });
        g.restore();

        // callout from the blob's upper edge
        const ck = seg(t, 4.0, 4.7, ease.outCubic) * (1 - seg(t, 7.4, 7.8)) + seg(t, 9.4, 10.1, ease.outCubic);
        if (ck > 0 && label) {
          // anchor on the blob's rim: up-right in landscape, down-right in portrait; box clamped to the safe area
          const ang = portrait ? -Math.PI / 4 : Math.PI / 4;
          tmp.set(state.bc.x + Math.cos(ang) * state.bs * 0.95, state.bc.y + Math.sin(ang) * state.bs * 0.95, state.bc.z); const e = proj(tmp);
          const ls = portrait ? 28 : 26;
          g.save(); g.font = font(600, ls, 'mono'); const lw = Math.min(g.measureText(label).width, safe.w - 40); g.restore();
          const bw = lw + 28, bh = ls * 1.7;
          // landscape: a fixed slot above the disc, clear of the headline column; portrait: rides below-right of the blob
          const lx = portrait ? clamp(e.x + 70, safe.x, safe.x + safe.w - bw) : safe.x + safe.w - bw;
          const ly = portrait ? Math.min(e.y + 80, H * 0.76) : safe.y + 86;
          const kc = clamp(ck), wipe = seg(kc, 0.3, 1, ease.outCubic);
          g.save(); g.globalAlpha = Math.min(1, kc * 2);
          const jx = portrait ? lx : lx + bw * (square ? 0.6 : 0.2), jy = portrait ? ly - bh / 2 : ly + bh / 2;
          g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(lerp(e.x, jx, seg(kc, 0, 0.4)), lerp(e.y, jy, seg(kc, 0, 0.4))); g.stroke();
          g.beginPath(); g.arc(e.x, e.y, 7, 0, Math.PI * 2); g.fillStyle = PAPER; g.fill(); g.stroke();
          if (wipe > 0) {
            g.beginPath(); g.rect(lx, ly - bh / 2, bw * wipe, bh); g.clip();
            lib.fillRoundRect(g, lx, ly - bh / 2, bw, bh, 4, INK);
            text(g, label, lx + 14, ly + 1, { size: ls, weight: 600, family: 'mono', color: PAPER, baseline: 'middle', maxW: lw });
          }
          g.restore();
        }

        // final subline
        const sk = seg(t, 8.8, 9.6, ease.outExpo);
        if (sk > 0 && sub) {
          const box = portrait ? { x: safe.x, y: H * 0.805, w: safe.w, h: 150 } : { x: safe.x, y: H * 0.835, w: square ? tBox.w : W * 0.5, h: 110 };
          const sp = fitParagraph(g, sub, box.w, box.h, portrait ? 50 : 46, 20, 600, 'sans', 1.18, 2);
          g.save(); g.globalAlpha = sk; g.translate(0, (1 - sk) * 24);
          g.fillStyle = A; g.fillRect(box.x, box.y - sp.size * 1.0, 64 * sk, 6);
          sp.lines.forEach((ln, i) => text(g, ln, box.x, box.y + sp.size * 0.6 + i * sp.lineHeight, { size: sp.size, weight: 600, color: INK, tracking: -sp.size * 0.01 }));
          g.restore();
        }
      },
    };
  },
};
