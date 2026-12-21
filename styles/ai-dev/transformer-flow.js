// Transformer Flow: labelled token cubes drop onto a dark stage, then rise through a stack of glass
// attention layers. At every layer, glowing beams arc from each token back to the tokens before it.
// At the top an empty slot fills: the predicted next token emerges, with a probability read-out.

export default {
  id: 'transformer-flow',
  title: 'Transformer Flow',
  tagline: 'Token cubes rise through glass attention layers, beams link every word to its context, and the next token emerges at the top.',
  tech: '3d',
  duration: 16,
  mood: 'cinematic',
  palette: ['#0b0816', '#1a1236', '#f3efe6', '#ff6b4a', '#8f7bff', '#ffd166'],
  tags: ['llm', 'transformer', 'attention', 'ai', 'machine learning', '3d', 'explainer'],
  bestFor: ['Explaining how language models work', 'AI course intros', 'Model launch teasers'],
  poster: 14.6,
  three: { shadows: true, exposure: 1.0 },
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 44 },
    { key: 'tokens', label: 'Input tokens', type: 'list', max: 6, maxLen: 10 },
    { key: 'next', label: 'Predicted next token', type: 'text', max: 12 },
    { key: 'confidence', label: 'Confidence %', type: 'number', min: 1, max: 99 },
    { key: 'alts', label: 'Runner-up tokens', type: 'list', max: 3, maxLen: 10 },
    { key: 'layers', label: 'Layers shown (2-6)', type: 'number', min: 2, max: 6 },
    { key: 'layerLabel', label: 'Layer name', type: 'text', max: 14 },
    { key: 'caption', label: 'Caption', type: 'text', max: 70 },
    { key: 'accent', label: 'Beam accent', type: 'color' },
  ],
  defaults: {
    title: 'How a model picks the next word',
    tokens: ['The', 'cat', 'sat', 'on', 'the'],
    next: 'mat',
    confidence: 64,
    alts: ['rug', 'floor', 'sofa'],
    layers: 4,
    layerLabel: 'Attention',
    caption: 'At every layer, each word looks back at the words before it.',
    accent: '#ff6b4a',
  },
  prompt: 'Make a 16-second Transformer Flow video titled "{title}": the tokens {tokens} rise through {layers} {layerLabel} layers with glowing attention beams, caption "{caption}", and the next token "{next}" emerges at {confidence}% confidence ahead of {alts}.',
  sfx: (p) => {
    const L = Math.max(2, Math.min(6, Math.round(p.layers || 4)));
    const cues = [{ t: 0.15, id: 'whoosh' }];
    for (let i = 0; i < Math.min(6, (p.tokens || []).length || 1); i++) cues.push({ t: 0.35 + i * 0.13, id: 'thud' });
    const dt = 8.6 / L;
    for (let k = 0; k < L; k++) cues.push({ t: 1.9 + k * dt, id: k === 0 ? 'swell' : 'tick' });
    cues.push({ t: 10.6, id: 'riser' }, { t: 11.4, id: 'impact' }, { t: 12.4, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, fitText, fitParagraph, mixColor, TAU } = lib;
    const A = p.accent, VIO = '#8f7bff', INK = '#1a1430', PAPER = '#f3efe6';
    const str = (v) => String(v ?? '');
    let toks = (p.tokens || []).map(str).slice(0, 6);
    if (!toks.length) toks = [''];
    const N = toks.length, L = clamp(Math.round(Number(p.layers) || 4), 2, 6);
    const conf = clamp(Math.round(Number(p.confidence) || 0), 1, 99);
    const alts = (p.alts || []).map(str).filter((s) => s.length).slice(0, 3);

    // ---------- timeline ----------
    const T = { drop: 0.25, rise: 1.9, layersEnd: 10.5, top: 11.1, emerge: 11.3, pull: [11.6, 13.4], panel: 12.6 };
    const dt = (T.layersEnd - T.rise) / L, travel = Math.min(0.9, dt * 0.45);
    const layerY = (k) => 2.1 + k * 1.8, topY = layerY(L - 1) + 1.7;
    const arriveAt = (k) => T.rise + k * dt + travel;
    const groupY = (t) => {
      let y = 0;
      for (let k = 0; k < L; k++) { const a = arriveAt(k); y = lerp(y, layerY(k), seg(t, a - travel, a, ease.inOutCubic)); }
      return lerp(y, topY, seg(t, T.layersEnd, T.top, ease.inOutCubic));
    };
    const stageAt = (t) => { let s = -1; for (let k = 0; k < L; k++) if (t >= arriveAt(k) - 0.05) s = k; return t >= T.top ? L : s; };

    // ---------- scene ----------
    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.35);
    const rig = kit.studio(scene, { bg: '#0b0816', floor: '#120d22', key: 1.5, fill: 0.35, rim: 1.4, shadowSize: 9, floorSize: 90, keyPos: [5, 16, 8], warm: '#ffe9da' });
    rig.rim.color.set(VIO);
    scene.fog = new THREE.Fog('#0b0816', 22, 52);
    const camera = kit.makeCamera(W, H, 34);

    const SP = portrait ? 1.26 : 1.4, slots = N + 1, rowW = slots * SP;
    const xOf = (i) => (i - (slots - 1) / 2) * SP;

    // floor grid accent
    const gridTex = kit.canvasTexture(1024, 1024, (g, w, h) => {
      g.fillStyle = '#120d22'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(143,123,255,0.16)'; g.lineWidth = 2;
      for (let i = 0; i <= 32; i++) { const v = (i / 32) * w; g.beginPath(); g.moveTo(v, 0); g.lineTo(v, h); g.stroke(); g.beginPath(); g.moveTo(0, v); g.lineTo(w, v); g.stroke(); }
      const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); rg.addColorStop(0, 'rgba(18,13,34,0)'); rg.addColorStop(1, 'rgba(11,8,22,1)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
    gridTex.texture.wrapS = gridTex.texture.wrapT = THREE.ClampToEdgeWrapping;
    rig.floor.material.map = gridTex.texture; rig.floor.material.color.set('#ffffff'); rig.floor.material.needsUpdate = true;
    rig.floor.scale.set(0.5, 0.5, 1);

    // ---------- tokens ----------
    const row = new THREE.Group(); scene.add(row);
    const cubeGeo = kit.roundedBox(1, 1, 1, 0.12, 3);
    const faceGeo = new THREE.PlaneGeometry(0.86, 0.86);
    const drawFace = (word, stage, col, glow, g, w, h) => {
      g.clearRect(0, 0, w, h);
      const s = fitText(g, word || ' ', w * 0.82, w * 0.36, 14, 700, 'grotesk');
      text(g, word, w / 2, h * 0.42, { size: s, weight: 700, family: 'grotesk', color: glow ? '#ffffff' : INK, align: 'center', baseline: 'middle' });
      // embedding strip: 8 cells whose colours shift as the token passes each layer
      const cells = 8, cw = w * 0.72 / cells, x0 = w * 0.14, y0 = h * 0.72;
      for (let c = 0; c < cells; c++) {
        const v = lib.noise1(c * 1.7 + stage * 3.1, lib.hashString(word) % 97);
        g.fillStyle = stage < 0 ? 'rgba(26,20,48,0.18)' : rgba(mixColor(VIO, col, v), 0.35 + 0.6 * v);
        g.fillRect(x0 + c * cw + 2, y0, cw - 4, h * 0.08);
      }
    };
    const tokens = toks.map((word, i) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.42, metalness: 0.02, emissive: new THREE.Color(A), emissiveIntensity: 0 });
      const body = kit.mesh(cubeGeo, mat); grp.add(body);
      const tk = { grp, mat, word, stage: -1, seed: lib.hashString(word + i) };
      const front = kit.canvasTexture(256, 256, (g, w, h) => drawFace(word, tk.stage, A, false, g, w, h));
      tk.front = front;
      const fm = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: front.texture, transparent: true, toneMapped: false }));
      fm.position.z = 0.505; grp.add(fm);
      const top = new THREE.Mesh(faceGeo, fm.material); top.rotation.x = -Math.PI / 2; top.position.y = 0.505; grp.add(top);
      grp.position.x = xOf(i);
      row.add(grp);
      return tk;
    });
    // empty slot for the next token
    const slotMat = new THREE.LineBasicMaterial({ color: A, transparent: true, opacity: 0.5 });
    const slot = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), slotMat);
    slot.position.x = xOf(N); row.add(slot);

    // ---------- attention beams (precomputed causal pairs j -> i, j < i) ----------
    const beamMats = [];
    const pairs = [];
    const arc = (x0, x1, hgt) => new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, 0.56, 0.05), new THREE.Vector3((x0 + x1) / 2, 0.56 + hgt, 0.05), new THREE.Vector3(x1, 0.56, 0.05));
    for (let i = 0; i < slots; i++) for (let j = 0; j < i; j++) {
      const mat = new THREE.MeshBasicMaterial({ color: i === N ? A : mixColor(A, '#ffd166', 0.25), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const geo = new THREE.TubeGeometry(arc(xOf(j), xOf(i), 0.4 + 0.34 * (i - j)), 28, i === N ? 0.055 : 0.042, 6, false);
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; row.add(m);
      beamMats.push(mat);
      pairs.push({ i, j, mat });
    }
    // per-layer weights (normalised per query token)
    const weight = (k, i, j) => {
      const raw = pairs.filter((q) => q.i === i).map((q) => 0.15 + lib.noise1(q.j * 1.9 + k * 4.3 + i * 0.7, 11));
      const tot = raw.reduce((a, b) => a + b, 0) || 1;
      return (0.15 + lib.noise1(j * 1.9 + k * 4.3 + i * 0.7, 11)) / tot;
    };

    // ---------- attention layers ----------
    const slabs = [];
    const slabW = rowW + 1.0, slabD = 2.1;
    const slabGeo = kit.roundedBox(slabW, 0.16, slabD, 0.06, 2);
    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(slabW, 0.16, slabD));
    for (let k = 0; k < L; k++) {
      const col = mixColor(VIO, A, k / Math.max(1, L - 1) * 0.55);
      const m = new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.2, roughness: 0.15, metalness: 0.1, emissive: new THREE.Color(col), emissiveIntensity: 0.25, depthWrite: false });
      const slab = new THREE.Mesh(slabGeo, m); slab.position.y = layerY(k); slab.renderOrder = 2; scene.add(slab);
      const em = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 });
      const edges = new THREE.LineSegments(edgeGeo, em); edges.position.y = layerY(k); slab.add(edges); edges.position.y = 0;
      slabs.push({ slab, m, em, col, y: layerY(k), vis: 0 });
    }

    // ---------- next token ----------
    const nextGrp = new THREE.Group(); row.add(nextGrp);
    const nextMat = new THREE.MeshStandardMaterial({ color: lib.shade(A, -0.2), roughness: 0.35, emissive: new THREE.Color(lib.shade(A, -0.1)), emissiveIntensity: 0.6 });
    nextGrp.add(kit.mesh(cubeGeo, nextMat));
    const nextFace = kit.canvasTexture(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const s = fitText(g, str(p.next) || ' ', w * 0.82, w * 0.38, 14, 800, 'grotesk');
      text(g, str(p.next), w / 2, h / 2, { size: s, weight: 800, family: 'grotesk', color: '#ffffff', align: 'center', baseline: 'middle' });
    });
    const nf = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: nextFace.texture, transparent: true, toneMapped: false }));
    nf.position.z = 0.505; nextGrp.add(nf);
    const nfTop = new THREE.Mesh(faceGeo, nf.material); nfTop.rotation.x = -Math.PI / 2; nfTop.position.y = 0.505; nextGrp.add(nfTop);
    nextGrp.position.x = xOf(N);
    const ringMat = new THREE.MeshBasicMaterial({ color: A, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 64), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(xOf(N), 0.02, 0); row.add(ring);
    const nextLight = new THREE.PointLight(A, 0, 7); nextLight.position.set(xOf(N), 1.2, 0.9); row.add(nextLight);

    // ---------- dust ----------
    const R = lib.rng(99 + N * 7 + L);
    const dpos = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) { dpos[i * 3] = R.range(-14, 14); dpos[i * 3 + 1] = R.range(0, topY + 6); dpos[i * 3 + 2] = R.range(-12, 6); }
    const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
    const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ color: '#b9a9ff', size: 0.05, transparent: true, opacity: 0.55, depthWrite: false }));
    scene.add(dust);

    // ---------- camera ----------
    const tmp = new THREE.Vector3();
    const fitDist = (wWorld, hWorld) => {
      const vf = (camera.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
      return Math.max(wWorld / (2 * Math.tan(hf / 2)), hWorld / (2 * Math.tan(vf / 2)));
    };
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const dRow = fitDist(rowW + (portrait ? 0.6 : 3.4), 3.2) + 1.6;
    const dStack = fitDist(rowW + 2.6, topY + 6.5);

    // ---------- overlay layout ----------
    const mc = lib.makeCanvas(8, 8).getContext('2d');
    const titleFit = fitParagraph(mc, str(p.title), portrait ? W * 0.86 : W * 0.84, portrait ? 260 : 190, portrait ? 92 : 84, 30, 800, 'grotesk', 1.04, portrait ? 3 : 2);
    const capFit = fitParagraph(mc, str(p.caption), portrait ? W * 0.84 : W * 0.56, portrait ? 130 : 96, portrait ? 44 : 38, 18, 500, 'sans', 1.25, 2);
    const cands = [{ w: str(p.next), v: conf, main: true }];
    const rest = 100 - conf, shares = [0.46, 0.24, 0.12];
    alts.forEach((w, i) => cands.push({ w, v: Math.max(1, Math.round(rest * shares[i])) }));

    let lastT = -1;
    return {
      scene, camera,
      update(t) {
        lastT = t;
        const gy = groupY(t), st = stageAt(t);
        row.position.y = gy;
        // drop-in hook
        tokens.forEach((tk, i) => {
          const d = seg(t, T.drop + i * 0.13, T.drop + i * 0.13 + 0.7, ease.outBounce);
          tk.grp.position.y = 0.5 + (1 - d) * 7;
          tk.grp.rotation.y = (1 - d) * 0.9 * (i % 2 ? 1 : -1);
          tk.grp.visible = t >= T.drop + i * 0.13 - 0.05;
          // glow when this layer's attention fires
          let fire = 0;
          for (let k = 0; k < L; k++) fire = Math.max(fire, lib.window01(t, arriveAt(k) - 0.05, arriveAt(k) + dt - travel, 0.25, 0.4));
          tk.mat.emissiveIntensity = 0.06 + 0.22 * fire * (0.6 + 0.4 * Math.sin(t * 6 + i));
          tk.mat.color.set(mixColor(PAPER, mixColor(VIO, A, 0.5), clamp(st / L) * 0.25));
          if (tk.stage !== st) { tk.stage = st; tk.front.redraw(0); } // face depends only on stage -> deterministic
        });
        slot.visible = t > T.drop && t < T.emerge + 0.4;
        slotMat.opacity = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 4));
        slot.position.y = 0.5;
        // beams per layer
        for (const q of pairs) {
          let o = 0;
          if (q.i < N) for (let k = 0; k < L; k++) {
            const env = lib.window01(t, arriveAt(k) - 0.1, arriveAt(k) + dt - travel + 0.05, 0.35, 0.35);
            if (env > 0) { const flick = 0.75 + 0.25 * Math.sin(t * 9 + q.i * 2 + q.j); o = Math.max(o, env * clamp(weight(k, q.i, q.j) * 2.2) * flick); }
          }
          else { // beams into the predicted token
            const env = seg(t, T.top - 0.2, T.emerge + 0.3, ease.outCubic) * (1 - 0.6 * seg(t, T.pull[1], T.pull[1] + 1.2));
            o = env * clamp(0.35 + weight(L, q.i, q.j) * 1.6);
          }
          q.mat.opacity = o;
        }
        // slab glow as the tokens pass through
        slabs.forEach((s, k) => {
          const on = lib.window01(t, arriveAt(k) - travel * 0.6, arriveAt(k) + dt - travel * 0.2, 0.3, 0.5);
          // landscape: each layer materialises as the row approaches; portrait: the whole stack builds early
          const vis = portrait ? seg(t, 1.5 + k * 0.25, 2.3 + k * 0.25, ease.outCubic) : seg(t, arriveAt(k) - travel - 1.0, arriveAt(k) - travel + 0.1, ease.outCubic);
          s.vis = vis; s.on = on;
          s.slab.visible = vis > 0.01;
          s.slab.scale.set(lerp(0.6, 1, vis), 1, lerp(0.6, 1, vis));
          s.m.opacity = (0.16 + 0.16 * on) * vis;
          s.m.emissiveIntensity = 0.2 + 0.9 * on;
          s.em.opacity = (0.45 + 0.5 * on) * vis;
        });
        // next token emerges out of the slot
        const e = seg(t, T.emerge, T.emerge + 0.8, ease.outBack), ea = seg(t, T.emerge, T.emerge + 0.2);
        nextGrp.visible = ea > 0;
        nextGrp.scale.setScalar(Math.max(0.001, e));
        nextGrp.position.y = 0.5 + (1 - e) * -0.4 + 0.06 * Math.sin(t * 2.2) * seg(t, T.emerge + 0.8, T.emerge + 1.6);
        nextGrp.rotation.y = (1 - seg(t, T.emerge, T.emerge + 1.2, ease.outCubic)) * Math.PI * 1.5;
        nextMat.emissiveIntensity = 0.5 + 0.6 * (1 - seg(t, T.emerge + 0.3, T.emerge + 2)) + 0.15 * Math.sin(t * 3);
        nextLight.intensity = 6 * ea;
        const rk = seg(t, T.emerge, T.emerge + 1.1, ease.outCubic);
        ring.scale.setScalar(1 + rk * 2.6); ringMat.opacity = 0.9 * (1 - rk) * ea;
        dust.rotation.y = t * 0.02; dust.position.y = -t * 0.05;

        // camera: hook close-up -> glide alongside the rising row -> pull back to the whole stack
        const pull = seg(t, T.pull[0], T.pull[1], ease.inOutCubic);
        const intro = seg(t, 0, T.rise + 0.5, ease.inOutSine);
        const side = Math.sin(t * 0.35) * 0.5;
        let ride, lookRide;
        if (portrait) { // frame the whole stack; the row climbs through it
          const k2 = seg(t, 1.2, 3.0, ease.inOutCubic), cy = topY * 0.5 + 0.2;
          ride = { x: lerp(0, 0.7, k2) + side * 0.5, y: lerp(1.8, cy + 2.2, k2), z: lerp(dRow * 0.98, dStack, k2) - 0.6 * seg(t, 3, 11, ease.inOutSine) };
          lookRide = { x: 0, y: lerp(0.7, cy, k2), z: 0 };
        } else {
          ride = { x: lerp(-1.2, 1.6, seg(t, 0, T.layersEnd, ease.inOutSine)) + side, y: gy + lerp(1.0, 2.2, intro), z: lerp(dRow * 0.8, dRow, intro) };
          lookRide = { x: lerp(0, 0.4, intro), y: gy + lerp(0.6, 0.35, intro), z: 0 };
        }
        const fin = portrait
          ? { x: 1.2 + Math.sin(t * 0.3) * 0.25, y: topY + 3.0, z: dRow * 0.98 }
          : { x: 2.4 + Math.sin(t * 0.3) * 0.3, y: topY + 3.4, z: dRow * 1.0 };
        const lookFin = portrait ? { x: 0.1, y: topY - 0.4, z: 0 } : { x: 0.5, y: topY + 0.15, z: 0 };
        camera.position.set(lerp(ride.x, fin.x, pull), lerp(ride.y, fin.y, pull), lerp(ride.z, fin.z, pull));
        tmp.set(lerp(lookRide.x, lookFin.x, pull), lerp(lookRide.y, lookFin.y, pull), 0);
        camera.lookAt(tmp);
      },
      draw(g, t) {
        // title: big hook, then tucks away; returns for the final hold
        const tIn = seg(t, 0, 0.6, ease.outExpo), tOut = seg(t, 2.6, 3.2, ease.inCubic), tBack = seg(t, T.panel, T.panel + 0.8, ease.outExpo);
        const a = Math.max(tIn * (1 - tOut), tBack);
        if (a > 0) {
          const y0 = portrait ? H * 0.11 : H * 0.11;
          titleFit.lines.forEach((ln, i) => {
            const k = Math.max(seg(t, i * 0.1, 0.6 + i * 0.1, ease.outExpo) * (1 - tOut), seg(t, T.panel + i * 0.1, T.panel + 0.8 + i * 0.1, ease.outExpo));
            text(g, ln, W / 2, y0 + titleFit.lineHeight * (i + 0.75) + (1 - k) * 30, { size: titleFit.size, weight: 800, family: 'grotesk', color: '#fbf7ff', align: 'center', alpha: k, tracking: -titleFit.size * 0.025, shadow: { color: 'rgba(0,0,0,.6)', blur: 30, y: 6 } });
          });
        }
        // layer HUD: which layer we are in
        const st = stageAt(t);
        // projected layer labels beside each slab (skipped where there is no room)
        slabs.forEach((sl, k) => {
          if (sl.vis <= 0.05) return;
          const pt = kit.project([-slabW / 2 - 0.15, sl.y, slabD / 2], camera, W, H);
          const label = `${str(p.layerLabel)} ${k + 1}`.trim();
          const sz = portrait ? 30 : 30;
          g.font = lib.font(700, sz, 'grotesk'); const lw = g.measureText(label).width;
          if (!pt.visible || pt.x - 24 < lw + 40 || pt.y < 0 || pt.y > H) return;
          text(g, label, pt.x - 24, pt.y + 2, { size: sz, weight: 700, family: 'grotesk', color: k <= stageAt(t) ? '#f1ecff' : '#9a8fbd', align: 'right', baseline: 'middle', alpha: sl.vis * (0.55 + 0.45 * (sl.on || 0)) });
          g.fillStyle = rgba(sl.col, 0.8 * sl.vis); g.fillRect(pt.x - 14, pt.y, 10, 2);
        });
        const hudA = seg(t, 3.1, 3.6) * (1 - seg(t, T.top, T.top + 0.4));
        if (hudA > 0) {
          const hx = portrait ? W / 2 : 120, hy = portrait ? H * 0.11 : H * 0.12;
          g.save(); g.globalAlpha = hudA;
          const label = `${str(p.layerLabel)} ${clamp(st + 1, 1, L)} / ${L}`.trim(); // st is L once the stack is done
          const s = portrait ? 40 : 34;
          g.font = lib.font(700, s, 'grotesk'); const lw = Math.min(W * 0.7, g.measureText(label).width);
          const bw = lw + 60 + L * 26, bx = portrait ? hx - bw / 2 : hx;
          lib.fillRoundRect(g, bx, hy - s, bw, s * 2, s, 'rgba(14,10,30,.78)', rgba(A, 0.5), 2);
          text(g, label, bx + 30, hy + 1, { size: s, weight: 700, family: 'grotesk', color: '#f3efff', baseline: 'middle', maxW: W * 0.7 });
          for (let k = 0; k < L; k++) lib.circle(g, bx + 30 + lw + 24 + k * 26, hy, 7, k <= st ? A : 'rgba(255,255,255,.2)');
          g.restore();
        }
        // caption lower third during the climb
        const cA = lib.window01(t, 3.4, 10.6, 0.6, 0.5);
        if (cA > 0 && capFit.lines.length) {
          const cy = portrait ? H * 0.79 : H * 0.86, bh = capFit.lines.length * capFit.lineHeight + 44;
          g.save(); g.globalAlpha = cA; g.translate(0, (1 - cA) * 20);
          const bw = Math.max(...capFit.lines.map((ln) => { g.font = lib.font(500, capFit.size, 'sans'); return g.measureText(ln).width; })) + 80;
          lib.fillRoundRect(g, W / 2 - bw / 2, cy - bh / 2, bw, bh, 20, 'rgba(12,9,26,.72)');
          g.fillStyle = A; g.fillRect(W / 2 - bw / 2, cy - bh / 2 + 16, 5, bh - 32);
          capFit.lines.forEach((ln, i) => text(g, ln, W / 2, cy - bh / 2 + 22 + capFit.lineHeight * (i + 0.5), { size: capFit.size, weight: 500, color: '#ece7fb', align: 'center', baseline: 'middle' }));
          g.restore();
        }
        // probability panel
        const pk = seg(t, T.panel, T.panel + 0.7, ease.outCubic);
        if (pk > 0) {
          const rowsN = cands.length;
          const pw = portrait ? W * 0.86 : 600, rh = portrait ? 86 : 74, ph = 40 + rowsN * rh + 20;
          const px = portrait ? (W - pw) / 2 : W - 120 - pw, py = portrait ? H * 0.84 - ph : H * 0.9 - ph;
          g.save(); g.globalAlpha = pk; g.translate((1 - pk) * (portrait ? 0 : 60), (1 - pk) * (portrait ? 40 : 0));
          g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; lib.fillRoundRect(g, px, py, pw, ph, 24, 'rgba(16,11,34,.86)'); g.restore();
          lib.fillRoundRect(g, px, py, pw, ph, 24, null, 'rgba(255,255,255,.1)', 1.5);
          cands.forEach((c, i) => {
            const ry = py + 30 + i * rh + rh / 2, bk = seg(t, T.panel + 0.25 + i * 0.15, T.panel + 1.2 + i * 0.15, ease.outCubic);
            const fs = c.main ? (portrait ? 46 : 40) : (portrait ? 36 : 31);
            const wordW = pw * 0.3;
            text(g, c.w, px + 34, ry, { size: fs, weight: c.main ? 800 : 600, family: 'grotesk', color: c.main ? '#ffffff' : '#b7acd8', baseline: 'middle', maxW: wordW });
            const bx = px + 34 + wordW + 16, bwMax = pw - (bx - px) - 120, bhh = c.main ? 22 : 14;
            lib.fillRoundRect(g, bx, ry - bhh / 2, bwMax, bhh, bhh / 2, 'rgba(255,255,255,.07)');
            lib.fillRoundRect(g, bx, ry - bhh / 2, Math.max(bhh, bwMax * (c.v / 100) * bk), bhh, bhh / 2, c.main ? A : rgba(VIO, 0.8));
            text(g, `${Math.round(c.v * bk)}%`, px + pw - 30, ry, { size: c.main ? (portrait ? 40 : 34) : (portrait ? 30 : 26), weight: 700, family: 'mono', color: c.main ? A : '#9a8fbd', align: 'right', baseline: 'middle' });
          });
          g.restore();
        }
        // subtle letterbox glow + vignette
        const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,2,10,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
        lib.grain(g, W, H, t, 0.05);
        void lastT;
      },
    };
  },
};
