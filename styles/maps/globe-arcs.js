// Globe Arcs: a dot-matrix globe turns in deep space while glowing arcs launch from hub cities to
// destinations, pulses travel the network, and per-hub counters climb to a final total.
import { locate, lonLatToVec3, landMask, compact, balancedParagraph } from './_shared.js';

const HUB_COLORS = (accent) => [accent, '#ff5ecf', '#ffc857'];

export default {
  id: 'globe-arcs',
  title: 'Globe Arcs',
  tagline: 'A dot-matrix globe turns in deep space as glowing arcs launch between cities and per-hub counters climb.',
  tech: '3d',
  duration: 14,
  mood: 'epic',
  featured: true,
  poster: 11,
  palette: ['#050a1a', '#0d1b3d', '#38e1ff', '#ff5ecf', '#ffc857', '#e8f0ff'],
  tags: ['globe', 'map', 'network', 'data', '3d', 'world', 'global', 'arcs'],
  bestFor: ['Global reach and network announcements', 'Payments, logistics or traffic stats', 'Company milestone reels'],
  three: { shadows: false, exposure: 1.0, toneMapping: 'aces' },
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 44 },
    { key: 'hubs', label: 'Hub cities (1-3)', type: 'list', max: 3, maxLen: 18 },
    { key: 'destinations', label: 'Destination cities', type: 'list', max: 8, maxLen: 18 },
    { key: 'total', label: 'Total count', type: 'number', min: 0, max: 1e12 },
    { key: 'metric', label: 'Metric label', type: 'text', max: 28 },
    { key: 'caption', label: 'Closing line', type: 'text', max: 48 },
    { key: 'accent', label: 'Arc color', type: 'color' },
  ],
  defaults: {
    title: 'One network, every time zone',
    hubs: ['London', 'Singapore', 'New York'],
    destinations: ['Lagos', 'São Paulo', 'Tokyo', 'Dubai', 'Sydney', 'Mumbai', 'Mexico City', 'Seoul'],
    total: 4820000,
    metric: 'Transfers per day',
    caption: 'Settled in under two seconds, anywhere.',
    accent: '#38e1ff',
  },
  prompt: 'Make a 14-second Globe Arcs video titled "{title}": a dot-matrix globe turns while arcs launch from {hubs} to {destinations}, hub counters climb, and the total {total} {metric} lands with "{caption}".',
  sfx: () => [{ t: 0.2, id: 'swell' }, { t: 1.0, id: 'whoosh' }, { t: 3.0, id: 'pop' }, { t: 5.5, id: 'pop' }, { t: 8.0, id: 'pop' }, { t: 9.6, id: 'riser' }, { t: 10.4, id: 'impact' }],

  setup({ W, H, portrait, p, lib, safe, THREE, kit }) {
    const { ease, seg, clamp, lerp, text, rgba, fitParagraph, fitText, rng, hashString, mixColor, font, fillRoundRect } = lib;
    const A = p.accent, COLS = HUB_COLORS(A);
    const scene = new THREE.Scene();
    const camera = kit.makeCamera(W, H, 35);

    // ---------- payload -> network ----------
    const clean = (arr, fb) => { const a = (arr || []).map((s) => String(s).trim()).filter(Boolean); return a.length ? a : fb; };
    const hubNames = clean(p.hubs, ['London']).slice(0, 3);
    const destNames = clean(p.destinations, ['Tokyo', 'Lagos', 'Sydney']).slice(0, 8);
    const hubs = hubNames.map((n, i) => ({ name: n, ll: locate(n, hashString).lonlat, color: COLS[i % 3] }));
    const dests = destNames.map((n) => ({ name: n, ll: locate(n, hashString).lonlat }));
    const R = rng(hashString(hubNames.join('|') + destNames.join('|')));
    const arcs = [];
    Array.from({ length: Math.max(dests.length, hubs.length) }, (_, i) => i).forEach((i) => {
      const h = i % hubs.length, d = dests[i % dests.length];
      if (Math.abs(d.ll[0] - hubs[h].ll[0]) + Math.abs(d.ll[1] - hubs[h].ll[1]) < 2) return;
      arcs.push({ from: hubs[h].ll, to: d.ll, hub: h, dest: d, w: 0.6 + R() * 0.8, color: hubs[h].color });
    });
    for (let i = 0; i + 1 < hubs.length; i++) arcs.push({ from: hubs[i].ll, to: hubs[i + 1].ll, hub: -1, w: 0, color: mixColor(COLS[i], '#ffffff', 0.35), link: true });
    const totalW = arcs.reduce((a, b) => a + b.w, 0) || 1;

    // ---------- orientation: spin so the network sweeps past camera ----------
    const v3 = (ll, r = 1) => new THREE.Vector3(...lonLatToVec3(ll[0], ll[1], r));
    const cen = new THREE.Vector3();
    [...hubs, ...dests].forEach((c) => cen.add(v3(c.ll)));
    if (cen.lengthSq() < 1e-6) cen.set(0, 0, 1);
    const hc = new THREE.Vector3(); hubs.forEach((h) => hc.add(v3(h.ll))); hc.multiplyScalar(2).add(cen);
    if (hc.lengthSq() < 1e-6) hc.set(0, 0, 1);
    const az0 = Math.atan2(hc.x, hc.z), cenLat = Math.atan2(hc.y, Math.hypot(hc.x, hc.z));
    const SPEED = 0.14, TMID = 11.2;
    const spinAt = (t) => -az0 + SPEED * (t - TMID);
    const tilt = clamp(cenLat * 0.75, -0.45, 0.55);
    // when does a point face the camera?
    const faceTime = (v) => {
      const az = Math.atan2(v.x, v.z);
      let dt = (-(az + -az0)) / SPEED; // spin(t) + az = 0
      const period = (Math.PI * 2) / SPEED;
      while (dt < -TMID) dt += period; while (dt > period - TMID) dt -= period;
      return TMID + dt;
    };
    arcs.forEach((a) => { const m = v3(a.from).add(v3(a.to)); a.face = a.link ? -1 : faceTime(m.lengthSq() > 1e-6 ? m : v3(a.to)); });
    const order = arcs.slice().sort((a, b) => a.face - b.face);
    // evenly paced launches (a beat every ~0.8 s) in the order the arcs swing into view
    const L0 = 0.9, L1 = Math.min(8.4, L0 + 0.85 * Math.max(1, order.length - 1));
    order.forEach((a, i) => { a.launch = order.length === 1 ? L0 : lerp(L0, L1, i / (order.length - 1)); });
    const FLY = 1.3;
    arcs.forEach((a) => { a.land = a.launch + FLY; });

    // ---------- backdrop ----------
    const bg = kit.canvasTexture(512, 512, (g, w, h) => {
      const gr = g.createRadialGradient(w * (portrait ? 0.5 : 0.62), h * 0.46, 0, w * 0.5, h * 0.5, w * 0.75);
      gr.addColorStop(0, '#13224a'); gr.addColorStop(0.45, '#0a1430'); gr.addColorStop(1, '#03060f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    scene.background = bg.texture;
    // stars
    const sr = rng(77), starPos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const u = sr() * 2 - 1, th = sr() * Math.PI * 2, rr = 30 + sr() * 20, s = Math.sqrt(1 - u * u);
      starPos.set([rr * s * Math.cos(th), rr * u, rr * s * Math.sin(th) - 10], i * 3);
    }
    const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#9fb6ff', size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false }));
    scene.add(stars);

    // lights
    scene.add(new THREE.HemisphereLight('#bcd2ff', '#0a0f22', 0.9));
    const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(-4, 3, 5); scene.add(key);
    const rimL = new THREE.DirectionalLight(A, 1.6); rimL.position.set(5, 1, -4); scene.add(rimL);

    // ---------- globe ----------
    const tiltG = new THREE.Group(); scene.add(tiltG);
    const globe = new THREE.Group(); tiltG.add(globe);
    tiltG.rotation.x = tilt;
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshStandardMaterial({ color: '#0c1a3c', roughness: 0.55, metalness: 0.1, emissive: '#050b1f', emissiveIntensity: 1 }));
    globe.add(core);
    // graticule
    const gratPts = [];
    for (let lat = -60; lat <= 60; lat += 30) for (let lon = -180; lon < 180; lon += 4) { gratPts.push(v3([lon, lat], 1.002), v3([lon + 4, lat], 1.002)); }
    for (let lon = -180; lon < 180; lon += 30) for (let lat = -80; lat < 80; lat += 4) { gratPts.push(v3([lon, lat], 1.002), v3([lon, lat + 4], 1.002)); }
    const grat = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gratPts), new THREE.LineBasicMaterial({ color: '#3a5aa8', transparent: true, opacity: 0.22, depthWrite: false }));
    globe.add(grat);
    // land dots (instanced)
    const mask = landMask(lib, 1024);
    const dotsLL = [], STEP = 1.55;
    for (let lat = -58; lat <= 80; lat += STEP) {
      const n = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP));
      for (let i = 0; i < n; i++) { const lon = -180 + (i + 0.5 * ((Math.round(lat / STEP)) % 2)) * (360 / n); if (mask.lookup(lon, lat) > 0.5) dotsLL.push([lon, lat]); }
    }
    const dotGeo = new THREE.CircleGeometry(0.0068, 8);
    const dotMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#3d6bd6', emissiveIntensity: 0.55 });
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, dotsLL.length);
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    dotsLL.forEach((ll, i) => {
      const v = v3(ll, 1.004); dummy.position.copy(v); dummy.lookAt(v.clone().multiplyScalar(2)); dummy.updateMatrix();
      dots.setMatrixAt(i, dummy.matrix);
      const k = lib.fbm(ll[0] * 0.05, ll[1] * 0.05, 3);
      col.set(mixColor('#7fa6ff', '#e8f0ff', clamp(k * 1.4 - 0.2))); dots.setColorAt(i, col);
    });
    globe.add(dots);
    // atmosphere (fresnel shells)
    const fres = (color, power, intensity, side) => new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uPow: { value: power }, uInt: { value: intensity }, uFade: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: side === THREE.BackSide
        ? 'uniform vec3 uColor; uniform float uPow; uniform float uInt; uniform float uFade; varying vec3 vN; varying vec3 vV; void main(){ float d = clamp(dot(-vN, vV), 0.0, 1.0); float a = pow(smoothstep(0.0, 0.55, d), uPow) * (1.0 - smoothstep(0.55, 1.0, d) * 0.0); gl_FragColor = vec4(uColor * uInt * a * uFade, a * uFade); }'
        : 'uniform vec3 uColor; uniform float uPow; uniform float uInt; uniform float uFade; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), uPow); gl_FragColor = vec4(uColor * uInt * f * uFade, f * uFade); }',
      side, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.2, 64, 48), fres('#3f7bff', 2.6, 0.55, THREE.BackSide));
    tiltG.add(halo);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(1.006, 64, 48), fres(mixColor(A, '#6aa0ff', 0.5), 3.2, 1.4, THREE.FrontSide));
    tiltG.add(rim);

    // ---------- arcs ----------
    const arcMat = (color) => new THREE.ShaderMaterial({
      uniforms: { uGlow: { value: 1 }, uColor: { value: new THREE.Color(color) }, uHead: { value: 0 }, uTail: { value: 0 }, uPulse: { value: -1 }, uOn: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uGlow; uniform vec3 uColor; uniform float uHead; uniform float uTail; uniform float uPulse; uniform float uOn; varying vec2 vUv;
        void main(){ float a = vUv.x; if (a > uHead || a < uTail) discard;
          float head = smoothstep(uHead - 0.18, uHead, a);
          float pulse = uPulse < 0.0 ? 0.0 : smoothstep(0.07, 0.0, abs(a - uPulse));
          float edge = 1.0 - abs(vUv.y - 0.5) * 0.0;
          vec3 c = uColor * (0.45 + 1.3 * head + 1.8 * pulse) + vec3(1.0) * (0.5 * head * head + 0.6 * pulse);
          gl_FragColor = vec4(c * uOn * edge * uGlow, (0.6 + head + pulse) * uOn * uGlow); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const headGeo = new THREE.SphereGeometry(0.016, 12, 8), ringGeo = new THREE.RingGeometry(0.02, 0.028, 40);
    arcs.forEach((a) => {
      const va = v3(a.from), vb = v3(a.to), ang = va.angleTo(vb), lift = 0.05 + 0.3 * (ang / Math.PI);
      const ptsA = [];
      for (let i = 0; i <= 64; i++) {
        const u = i / 64, v = new THREE.Vector3().copy(va).lerp(vb, u);
        if (v.lengthSq() < 1e-8) v.set(0, 1, 0);
        // slerp direction for a clean great-circle base
        const s = Math.sin(ang) || 1, dir = va.clone().multiplyScalar(Math.sin((1 - u) * ang) / s).add(vb.clone().multiplyScalar(Math.sin(u * ang) / s));
        ptsA.push(dir.normalize().multiplyScalar(1.003 + lift * Math.sin(Math.PI * u)));
      }
      a.curve = new THREE.CatmullRomCurve3(ptsA);
      a.mat = arcMat(a.color);
      a.mesh = new THREE.Mesh(new THREE.TubeGeometry(a.curve, 96, a.link ? 0.0075 : 0.0065, 6, false), a.mat);
      a.mesh.frustumCulled = false; globe.add(a.mesh);
      a.glowMat = arcMat(a.color); a.glowMat.uniforms.uGlow.value = 0.22;
      a.glow = new THREE.Mesh(new THREE.TubeGeometry(a.curve, 96, 0.02, 6, false), a.glowMat);
      a.glow.frustumCulled = false; globe.add(a.glow);
      a.head = new THREE.Mesh(headGeo, new THREE.MeshBasicMaterial({ color: mixColor(a.color, '#ffffff', 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      globe.add(a.head);
      a.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: a.color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      a.ring.position.copy(vb.clone().multiplyScalar(1.006)); a.ring.lookAt(vb.clone().multiplyScalar(2)); globe.add(a.ring);
      a.endV = vb;
    });
    // hub pillars + city dots
    const pillarGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 8); pillarGeo.translate(0, 0.5, 0);
    const up = new THREE.Vector3(0, 1, 0);
    hubs.forEach((h) => {
      const v = v3(h.ll);
      h.v = v;
      h.pillar = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: mixColor(h.color, '#ffffff', 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      h.pillar.position.copy(v); h.pillar.quaternion.setFromUnitVectors(up, v.clone().normalize()); globe.add(h.pillar);
      h.disc = new THREE.Mesh(new THREE.CircleGeometry(0.022, 32), new THREE.MeshBasicMaterial({ color: h.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      h.disc.position.copy(v.clone().multiplyScalar(1.005)); h.disc.lookAt(v.clone().multiplyScalar(2)); globe.add(h.disc);
    });
    const destDotGeo = new THREE.CircleGeometry(0.012, 20);
    dests.forEach((d) => {
      const v = v3(d.ll); d.v = v;
      d.dot = new THREE.Mesh(destDotGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      d.dot.position.copy(v.clone().multiplyScalar(1.006)); d.dot.lookAt(v.clone().multiplyScalar(2)); globe.add(d.dot);
    });

    // ---------- camera framing ----------
    const fovR = (camera.fov * Math.PI) / 360;
    // square: a smaller globe low and to the right, so it (and its arcs) stays clear of the stats column
    const square = !portrait && W / H < 1.4;
    const D0 = portrait ? 5.8 : square ? 7.2 : 4.5, D1 = portrait ? 5.35 : square ? 6.7 : 4.05;
    const screenShift = (dist, yFrac) => {
      const pxPerUnit = (H / 2) / (dist * Math.tan(fovR));
      return portrait ? { x: 0, y: (H * yFrac - H / 2) / pxPerUnit }
        : square ? { x: -(W * 0.69 - W / 2) / pxPerUnit, y: (H * 0.6 - H / 2) / pxPerUnit }
          : { x: -(W * 0.64 - W / 2) / pxPerUnit, y: 0 };
    };
    const tmp = new THREE.Vector3(), camPos = new THREE.Vector3();

    // ---------- overlay layout ----------
    const meas = lib.makeCanvas(8, 8).getContext('2d');
    const mx = safe.x;
    const colW = portrait ? W - mx * 2 : square ? 360 : Math.min(640, W * 0.34);
    const titleW = square ? W * 0.68 : colW; // square: the title runs across the top, above the globe
    const title = balancedParagraph(lib, meas, p.title, titleW, portrait ? 190 : square ? 180 : 250, portrait ? 80 : square ? 76 : 84, 30, 800, 'round', 1.08, square ? 2 : 3);
    const titleY = safe.y;
    const titleBottom = titleY + title.lines.length * title.lineHeight;
    const cardH = portrait ? 80 : square ? 100 : 112, cardGap = portrait ? 10 : 16;
    const cardsY = portrait ? safe.y + safe.h - hubs.length * (cardH + cardGap) + cardGap : titleBottom + (square ? 48 : 56);
    const cards = hubs.map((h, i) => ({ x: mx, y: cardsY + i * (cardH + cardGap), w: portrait ? W - mx * 2 : colW, h: cardH }));
    const totalY = portrait ? titleBottom + 24 : Math.max(cardsY + hubs.length * (cardH + cardGap) + 30, safe.y + safe.h - 250);
    const hubValue = (hi, t) => arcs.reduce((s, a) => s + (a.hub === hi ? a.w * seg(t, a.land - 0.1, a.land + 0.9, ease.outCubic) : 0), 0) / totalW * p.total;
    const totalValue = (t) => arcs.reduce((s, a) => s + a.w * seg(t, a.land - 0.1, a.land + 0.9, ease.outCubic), 0) / totalW * p.total;
    const fmt = (v) => (p.total >= 1e5 ? compact(v, v >= 1e9 ? 2 : 1) : Math.round(v).toLocaleString('en-US'));
    const TOTAL_T = 9.6;

    const screenOf = (v3w) => kit.project(v3w, camera, W, H);
    const facing = (v) => { tmp.copy(v).applyMatrix4(globe.matrixWorld); const n = tmp.clone().normalize(); return n.dot(camPos.clone().sub(tmp).normalize()); };

    return {
      scene, camera,
      update(t) {
        const intro = seg(t, 0, 1.6, ease.outCubic);
        const make = portrait ? seg(t, TOTAL_T - 0.5, TOTAL_T + 0.7, ease.inOutCubic) : 0;
        const dist = lerp(D0 + 1.6, D0, intro) + (D1 - D0) * seg(t, 1.6, 12, ease.inOutSine) + make * 0.55;
        const sh = screenShift(dist, lerp(0.45, 0.525, make));
        camera.position.set(sh.x, sh.y + 0.15 * (1 - intro), dist); camera.lookAt(sh.x, sh.y, 0);
        camera.updateMatrixWorld(); camPos.copy(camera.position);
        globe.rotation.y = spinAt(t);
        tiltG.rotation.x = tilt - 0.25 * (1 - intro);
        halo.material.uniforms.uFade.value = intro; rim.material.uniforms.uFade.value = intro;
        dotMat.emissiveIntensity = 0.35 + 0.35 * intro;
        stars.rotation.y = t * 0.01;
        arcs.forEach((a, i) => {
          const fly = seg(t, a.launch, a.land, ease.inOutCubic);
          const tail = seg(t, a.land + 2.2, a.land + 3.4, ease.inOutCubic) * 0; // keep arcs once drawn
          const lp = t - a.land - 0.3, pulse = lp > 0 ? ((lp * 0.55 + i * 0.17) % 1.25) : -1;
          for (const m of [a.mat, a.glowMat]) { m.uniforms.uHead.value = fly; m.uniforms.uTail.value = tail; m.uniforms.uOn.value = fly > 0 ? 1 : 0; m.uniforms.uPulse.value = pulse; }
          const hp = a.curve.getPointAt(clamp(fly, 0, 1));
          a.head.position.copy(hp); a.head.visible = fly > 0 && fly < 1;
          const rk = seg(t, a.land, a.land + 1.2);
          a.ring.visible = rk > 0 && rk < 1; a.ring.scale.setScalar(1 + rk * 3.2); a.ring.material.opacity = 1 - rk;
        });
        hubs.forEach((h, i) => {
          const k = seg(t, 0.4 + i * 0.2, 1.4 + i * 0.2, ease.outBack);
          h.pillar.scale.set(1, Math.max(0.001, 0.16 * k * (1 + 0.08 * Math.sin(t * 3 + i))), 1);
          h.disc.scale.setScalar(Math.max(0.001, k * (1 + 0.15 * Math.sin(t * 4 + i))));
        });
        dests.forEach((d) => {
          const a = arcs.find((x) => x.dest === d);
          d.dot.material.opacity = a ? seg(t, a.land - 0.2, a.land) : 0.8;
        });
      },
      draw(g, t) {
        globe.updateMatrixWorld(true);
        // title
        title.lines.forEach((ln, i) => {
          const k = seg(t, 0.15 + i * 0.12, 0.85 + i * 0.12, ease.outExpo);
          text(g, ln, portrait ? W / 2 : mx, titleY + (i + 0.82) * title.lineHeight + (1 - k) * 30, { size: title.size, weight: 800, family: 'round', color: '#f3f6ff', align: portrait ? 'center' : 'left', alpha: k, maxW: titleW, shadow: { color: 'rgba(0,0,0,.5)', blur: 24, y: 4 } });
        });
        const lineK = seg(t, 0.7, 1.5, ease.inOutCubic);
        if (lineK > 0 && !portrait && title.lines.length) { g.fillStyle = A; g.fillRect(mx, titleBottom + 16, 90 * lineK, 5); }

        // destination labels while landing (simple collision avoidance)
        const placed = [];
        dests.forEach((d) => {
          const a = arcs.find((x) => x.dest === d); if (!a) return;
          const k = lib.window01(t, a.land - 0.1, a.land + 2.4, 0.3, 0.6);
          if (k <= 0) return;
          tmp.copy(d.v).multiplyScalar(1.01).applyMatrix4(globe.matrixWorld);
          const f = facing(d.v); if (f < 0.15) return;
          const s = screenOf(tmp), al = k * clamp((f - 0.15) * 4);
          const fs = portrait ? 30 : 27;
          g.save(); g.globalAlpha = al; g.font = font(600, fs, 'grotesk');
          const tw = Math.min(g.measureText(d.name.toUpperCase()).width, 360) + 24;
          const lx = clamp(s.x + 16, 10, W - tw - 10); let ly = s.y - fs * 1.9; const lh = fs * 1.5;
          for (let tries = 0; tries < 6; tries++) {
            const hit = placed.find((r) => lx < r.x + r.w + 6 && lx + tw + 6 > r.x && ly < r.y + r.h + 4 && ly + lh + 4 > r.y);
            if (!hit) break; ly = hit.y - lh - 6;
          }
          placed.push({ x: lx, y: ly, w: tw, h: lh });
          fillRoundRect(g, lx, ly, tw, fs * 1.5, 6, 'rgba(6,12,30,0.78)', rgba(a.color, 0.7), 2);
          g.restore();
          text(g, d.name.toUpperCase(), lx + 12, ly + fs * 0.78, { size: fs, weight: 600, family: 'grotesk', color: '#e8f0ff', baseline: 'middle', tracking: 1, alpha: al, maxW: tw - 24 });
        });

        // hub tags on the globe + cards
        hubs.forEach((h, i) => {
          tmp.copy(h.v).multiplyScalar(1.17).applyMatrix4(globe.matrixWorld);
          const f = facing(h.v), s = screenOf(tmp), vis = clamp((f - 0.12) * 7);
          const c = cards[i], k = seg(t, 0.9 + i * 0.25, 1.6 + i * 0.25, ease.outCubic);
          if (k <= 0) return;
          // leader (landscape)
          if (!portrait && vis > 0) {
            g.save(); g.globalAlpha = k * vis * 0.9; g.strokeStyle = h.color; g.lineWidth = 3; g.setLineDash([10, 6]);
            const x0 = c.x + c.w + 8, y0 = c.y + c.h / 2, xm = x0 + 40;
            g.beginPath(); g.moveTo(x0, y0); g.lineTo(xm, y0); g.lineTo(s.x, s.y); g.stroke(); g.setLineDash([]);
            lib.circle(g, s.x, s.y, 6, h.color); g.restore();
          }
          if (portrait && vis > 0) {
            const fs = 26; g.save(); g.globalAlpha = k * vis; g.font = font(700, fs, 'grotesk');
            const tw = Math.min(g.measureText(h.name.toUpperCase()).width, 300) + 24, lx = clamp(s.x - tw / 2, 10, W - tw - 10);
            fillRoundRect(g, lx, s.y - fs * 1.9, tw, fs * 1.5, 6, h.color); g.restore();
            text(g, h.name.toUpperCase(), lx + tw / 2, s.y - fs * 1.15, { size: fs, weight: 700, family: 'grotesk', color: '#06101f', align: 'center', baseline: 'middle', alpha: k * vis, maxW: tw - 20 });
          }
          // card
          g.save(); g.globalAlpha = k; g.translate((1 - k) * -30, 0);
          fillRoundRect(g, c.x, c.y, c.w, c.h, 14, 'rgba(8,16,40,0.72)', 'rgba(140,170,255,0.18)', 2);
          fillRoundRect(g, c.x, c.y, 8, c.h, 4, h.color);
          g.restore();
          const nameFs = portrait ? 30 : 30, numFs = portrait ? 46 : 56;
          const val = fmt(hubValue(i, t));
          g.save(); g.font = font(700, numFs, 'grotesk'); const numW = g.measureText(fmt(p.total)).width; g.restore();
          const nameMax = c.w - numW - 70;
          if (portrait) {
            text(g, h.name.toUpperCase(), c.x + 30, c.y + c.h / 2, { size: nameFs, weight: 600, family: 'grotesk', color: '#c9d6ff', baseline: 'middle', tracking: 2, alpha: k, maxW: nameMax });
          } else {
            text(g, h.name.toUpperCase(), c.x + 30, c.y + 42, { size: nameFs, weight: 600, family: 'grotesk', color: '#c9d6ff', tracking: 2, alpha: k, maxW: nameMax });
            const bw = c.w - 60, frac = clamp(hubValue(i, t) / Math.max(1, p.total));
            fillRoundRect(g, c.x + 30, c.y + c.h - 28, bw, 8, 4, 'rgba(255,255,255,0.08)');
            if (frac > 0) fillRoundRect(g, c.x + 30, c.y + c.h - 28, Math.max(8, bw * frac), 8, 4, h.color);
          }
          text(g, val, c.x + c.w - 24, portrait ? c.y + c.h / 2 + 2 : c.y + 60, { size: numFs, weight: 700, family: 'grotesk', color: '#ffffff', align: 'right', baseline: portrait ? 'middle' : 'alphabetic', alpha: k, maxW: c.w * 0.5 });
        });

        // total block
        const tk = seg(t, TOTAL_T, TOTAL_T + 0.7, ease.outExpo);
        if (tk > 0) {
          const bx = portrait ? W / 2 : mx, al = portrait ? 'center' : 'left', bw = portrait ? W - mx * 2 : colW;
          g.save(); g.globalAlpha = tk; g.translate(0, (1 - tk) * 24);
          text(g, String(p.metric || '').toUpperCase(), bx, totalY + 30, { size: portrait ? 30 : 28, weight: 700, family: 'grotesk', color: A, align: al, tracking: 4, maxW: bw });
          const big = fmt(totalValue(Math.max(t, TOTAL_T + 1.2)) * seg(t, TOTAL_T, TOTAL_T + 1.1, ease.outCubic));
          const bs = fitText(g, fmt(p.total), bw, portrait ? 124 : 132, 40, 700, 'grotesk');
          text(g, big, bx, totalY + 34 + bs * 0.95, { size: bs, weight: 700, family: 'grotesk', color: '#ffffff', align: al, tracking: -bs * 0.02, shadow: { color: rgba(A, 0.55), blur: 40, y: 0 } });
          if (p.caption) {
            const cs = fitParagraph(g, p.caption, bw, portrait ? 80 : 90, portrait ? 34 : 32, 16, 500, 'sans', 1.25, 2);
            cs.lines.forEach((ln, j) => text(g, ln, bx, totalY + 34 + bs * 0.95 + 18 + (j + 0.85) * cs.lineHeight, { size: cs.size, weight: 500, color: '#b9c7ee', align: al, alpha: seg(t, TOTAL_T + 0.6, TOTAL_T + 1.3), maxW: bw }));
          }
          g.restore();
        }
        lib.vignette(g, W, H, 0.45, '#000010');
      },
    };
  },
};
