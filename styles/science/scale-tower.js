// Scale Tower: a stack of money (or any unit) towers beside a person, a car and a generic city.
// The stack is drawn with its real footprint (default: one $100 bill wide). The camera rises on a logarithmic
// climb past height markers for generic landmarks while an altitude ruler and a running total track the climb
// (both from the same altitude, so they always agree). Ends looking down onto the top bill with the total.
export default {
  id: 'scale-tower',
  title: 'Scale Tower',
  tagline: 'A towering stack of units rises past a person, buildings and masts as the camera climbs to a top-down total.',
  tech: '3d',
  duration: 14,
  mood: 'epic',
  poster: 13,
  palette: ['#cfe3f2', '#f4efe6', '#6f9a6a', '#f2c14e', '#14213d', '#b9b4ab'],
  tags: ['scale', 'money', 'comparison', 'height', 'data', 'economics', '3d', 'city'],
  bestFor: ['"What does a billion look like" explainers', 'Budget and debt comparisons', 'Scale-of-things science videos'],
  three: { shadows: false, exposure: 1.0 },
  fields: [
    { key: 'title', label: 'Question / title', type: 'text', max: 40 },
    { key: 'unit', label: 'Stacked unit', type: 'text', max: 30 },
    { key: 'prefix', label: 'Total prefix', type: 'text', max: 3 },
    { key: 'total', label: 'Total amount', type: 'number', min: 1, max: 1e15 },
    { key: 'height', label: 'Stack height (m)', type: 'number', min: 3, max: 20000 },
    { key: 'width', label: 'Stack width (m)', type: 'number', min: 0.05, max: 100 },
    { key: 'landmarks', label: 'Landmarks (person, building, mast, tower)', type: 'list', max: 4, maxLen: 24 },
    { key: 'h1', label: 'Landmark 1 height (m)', type: 'number', min: 0.5, max: 20000 },
    { key: 'h2', label: 'Landmark 2 height (m)', type: 'number', min: 0.5, max: 20000 },
    { key: 'h3', label: 'Landmark 3 height (m)', type: 'number', min: 0.5, max: 20000 },
    { key: 'h4', label: 'Landmark 4 height (m)', type: 'number', min: 0.5, max: 20000 },
    { key: 'accent', label: 'Strap colour', type: 'color' },
  ],
  defaults: {
    title: 'What does a billion look like?',
    unit: 'in one stack of $100 bills',
    prefix: '$',
    total: 1000000000,
    height: 1090,
    width: 0.156,
    landmarks: ['Person', 'Ten-storey block', 'Radio mast', 'Tallest skyscraper'],
    h1: 1.8, h2: 32, h3: 300, h4: 828,
    accent: '#f2c14e',
  },
  prompt: 'Make a 14-second Scale Tower video asking "{title}": a stack of {prefix}{total} {unit}, {width} m wide, rises {height} m; the camera climbs past {landmarks} and ends on a top-down shot with the total.',
  sfx: () => [{ t: 0.3, id: 'thud' }, { t: 1.4, id: 'riser' }, { t: 4, id: 'tick' }, { t: 7, id: 'tick' }, { t: 9.5, id: 'tick' }, { t: 11.4, id: 'whoosh' }, { t: 12.3, id: 'impact' }],

  setup({ W, H, portrait, p, lib, safe, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, rng, TAU } = lib;
    const A = p.accent, INK = '#14213d', BILL = '#5f8f5a';
    const TOP = clamp(Number(p.height) || 100, 3, 20000);
    const names = p.landmarks.map((s) => String(s || '').trim());
    const LM = [p.h1, p.h2, p.h3, p.h4].map((h, i) => ({ i, name: names[i] || '', h: clamp(Number(h) || 1, 0.5, 20000) })).filter((l) => l.name);

    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.5);
    // sky: screen-space gradient
    const sky = kit.canvasTexture(16, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#8fb8db'); gr.addColorStop(0.55, '#cfe3f2'); gr.addColorStop(0.8, '#f4efe6'); gr.addColorStop(1, '#efe6d6');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    scene.background = sky.texture;
    scene.fog = new THREE.Fog('#e9eef0', 50, 400);
    scene.add(new THREE.HemisphereLight('#f4f8ff', '#a39a88', 1.25));
    const sun = new THREE.DirectionalLight('#fff3df', 2.4); sun.position.set(40, 80, 25); scene.add(sun);
    const camera = kit.makeCamera(W, H, 42); camera.far = 60000;

    // ---------- ground + city ----------
    const groundTex = kit.canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = '#d9d3c6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8c1b2'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 14, h); g.fillRect(0, i * 128, w, 14); }
      g.fillStyle = '#e4dfd4'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(i * 128 + 22, j * 128 + 22, 98, 98);
    });
    groundTex.texture.wrapS = groundTex.texture.wrapT = THREE.RepeatWrapping; groundTex.texture.repeat.set(440, 440);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(44000, 44000, 24, 24), kit.matte('#ffffff', { map: groundTex.texture }));
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(9, 48), kit.matte('#efeae0')); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.01; scene.add(plaza);

    const R = rng(31);
    const winTex = kit.canvasTexture(128, 256, (g, w, h) => {
      g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, w, h);
      for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 20) { g.fillStyle = (x * 7 + y * 3) % 5 === 0 ? '#9fb7c9' : '#6e8597'; g.fillRect(x, y, 12, 9); }
    });
    winTex.texture.wrapS = winTex.texture.wrapT = THREE.RepeatWrapping;
    const nCity = 420, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), kit.matte('#ffffff', { map: winTex.texture, roughness: 0.8 }), nCity);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < nCity; i++) {
      const a = R() * TAU, d = 40 + Math.pow(R(), 0.8) * 1800, w = R.range(12, 34), hh = 6 + Math.pow(R(), 3) * 70;
      m4.compose(new THREE.Vector3(Math.cos(a) * d, hh / 2, Math.sin(a) * d), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.round(a / (Math.PI / 2)) * Math.PI / 2), new THREE.Vector3(w, hh, w * R.range(0.7, 1.3)));
      city.setMatrixAt(i, m4); city.setColorAt(i, col.set(mixColor('#f2eee6', '#c6cdd3', R())));
    }
    scene.add(city);

    // ---------- the tower of stacked units ----------
    // The footprint is real: by default one $100 bill (156 x 66 mm), so the stack is drawn exactly one bill wide.
    // Its depth keeps a bill's proportions. When the camera is far away the mesh is widened just enough to stay
    // a few pixels wide on screen (like a map drawing a road wider than it is); near shots are true to scale.
    const TW = clamp(Number(p.width) || 0.156, 0.05, 100), TD = TW * (66.3 / 156), R0 = Math.max(TW, TD) / 2;
    const ROW = 0.109;   // one texture row = 10 bundles of 100 bills (10.9 mm each)
    const stackTex = (strap) => kit.canvasTexture(64, 256, (g, w, h) => {
      for (let r = 0; r < 4; r++) for (let b = 0; b < 10; b++) {
        const y0 = r * 64 + b * 6.4;
        g.fillStyle = mixColor(BILL, '#e9efe2', 0.14 + ((b + r) % 2) * 0.08); g.fillRect(0, y0, w, 6.4);
        g.fillStyle = rgba('#3c5a3a', 0.28); g.fillRect(0, y0 + 2.2, w, 0.8); g.fillRect(0, y0 + 4.4, w, 0.8);
        g.fillStyle = rgba('#000', 0.22); g.fillRect(0, y0 + 5.6, w, 0.8);
        if (strap) { g.fillStyle = A; g.fillRect(w * 0.41, y0 + 0.6, w * 0.18, 5); }
      }
      g.fillStyle = rgba('#000', 0.2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    });
    const longTex = stackTex(true), endTex = stackTex(false);
    for (const tx of [longTex, endTex]) { tx.texture.wrapS = tx.texture.wrapT = THREE.RepeatWrapping; tx.texture.repeat.set(1, TOP / (ROW * 4)); }
    const topTex = kit.canvasTexture(312, 132, (g, w, h) => {   // the top bill, seen face-on (generic design)
      g.fillStyle = mixColor(BILL, '#f1f4ec', 0.45); g.fillRect(0, 0, w, h);
      g.strokeStyle = rgba('#2f4a2e', 0.55); g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = rgba('#2f4a2e', 0.45); g.beginPath(); g.ellipse(w * 0.3, h / 2, 26, 34, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(w * 0.78, h / 2, 16, 16, 0, 0, TAU); g.fill();
      g.fillStyle = A; g.fillRect(w * 0.44, 0, w * 0.12, h);
    });
    const longMat = kit.matte('#e2e8dc', { map: longTex.texture, roughness: 0.9 }), endMat = kit.matte('#e2e8dc', { map: endTex.texture, roughness: 0.9 });
    const topMat = kit.matte('#ffffff', { map: topTex.texture, roughness: 0.9 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [endMat, endMat, topMat, topMat, longMat, longMat]);
    scene.add(tower);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), kit.glow(A, 1.2)); scene.add(cap);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: A, transparent: true, opacity: 0 })); capRing.rotation.x = Math.PI / 2; scene.add(capRing);
    const aoTex = kit.canvasTexture(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(30,25,20,.55)'); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const ao = (sz, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshBasicMaterial({ map: aoTex.texture, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m); return m; };
    ao(R0 * 6 + 0.2, 0, 0);

    // ---------- human-scale props, placed relative to the opening camera direction ----------
    const az0 = lerp(0.25, 1.35, Math.log(1.6) / Math.log(Math.max(TOP, 2))), dx = Math.cos(az0), dz = Math.sin(az0), px0 = -dz, pz0 = dx;
    const at = (fw, side) => [dx * fw + px0 * side, dz * fw + pz0 * side];
    // loose bundles of 100 bills at true size beside the base (instanced), and one that drops onto the pile
    const BW = 0.156, BH = 0.0109, BD = 0.0663;
    const [lX, lZ] = at(R0 + 0.12, R0 + 0.22);
    const nLoose = 9, loose = new THREE.InstancedMesh(kit.roundedBox(BW, BH, BD, 0.002, 2), kit.matte(mixColor(BILL, '#e9efe2', 0.35)), nLoose);
    for (let i = 0; i < nLoose; i++) {
      const lay = Math.floor(i / 3), k = i % 3;
      m4.compose(new THREE.Vector3(lX + (k - 1) * 0.07 * dz, BH / 2 + lay * BH, lZ + (k - 1) * 0.07 * -dx), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -az0 + (k - 1) * 0.08 + lay * 0.25), new THREE.Vector3(1, 1, 1));
      loose.setMatrixAt(i, m4);
    }
    scene.add(loose);
    const dropper = new THREE.Mesh(kit.roundedBox(BW, BH, BD, 0.002, 2), kit.matte(mixColor(BILL, '#e9efe2', 0.3))); scene.add(dropper);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, BH * 1.06, BD * 1.02), kit.matte(A)); dropper.add(strap);
    ao(0.5, lX, lZ);

    const skin = kit.matte('#3d4a5c'), coat = kit.matte('#e4572e');
    const person = new THREE.Group();
    const hp = LM.find((l) => l.i === 0)?.h || 1.8, ps = hp / 1.8;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 12), coat); body.position.y = 1.1; person.add(body);
    const headM = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), skin); headM.position.y = 1.64; person.add(headM);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.62, 4, 8), skin); leg.position.set(s * 0.1, 0.42, 0); person.add(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), coat); arm.position.set(s * 0.27, 1.1, 0); arm.rotation.z = s * 0.12; person.add(arm);
    }
    const [pX, pZ] = at(R0 + 0.5, -(R0 + 0.75));
    person.scale.setScalar(ps); person.position.set(pX, 0, pZ); person.rotation.y = -az0 + Math.PI / 2 + 0.35; scene.add(person); ao(1.2, pX, pZ);
    const car = new THREE.Group();
    const carBody = new THREE.Mesh(kit.roundedBox(4.2, 0.8, 1.8, 0.2, 3), kit.plastic('#2f6fb3')); carBody.position.y = 0.65; car.add(carBody);
    const cab = new THREE.Mesh(kit.roundedBox(2.2, 0.62, 1.6, 0.22, 3), kit.plastic('#1b2533', { roughness: 0.15 })); cab.position.set(-0.2, 1.3, 0); car.add(cab);
    for (const [x, z] of [[-1.35, 0.9], [1.35, 0.9], [-1.35, -0.9], [1.35, -0.9]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), kit.matte('#1a1a1a')); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.36, z); car.add(wh); }
    const [cX, cZ] = at(-(R0 + 10), -(R0 + 5.5));
    car.position.set(cX, 0, cZ); car.rotation.y = -az0 + 0.25; scene.add(car); ao(5.5, cX, cZ);

    // ---------- landmarks (generic) ----------
    const glassMat = kit.metal('#9fb8cc', 0.15, { metalness: 0.6 });
    const azOf = (h) => lerp(0.25, 1.35, Math.log(Math.max(1.5, h)) / Math.log(Math.max(TOP, 2)));
    const placed = LM.filter((l) => l.i > 0).map((l) => {
      const az = azOf(l.h) + Math.PI + (l.i % 2 ? 0.42 : -0.42), d = Math.max(42, l.h * (l.i === 1 ? 1.4 : l.i === 3 ? 0.5 : 0.55));
      const x = Math.cos(az) * d, z = Math.sin(az) * d, grp = new THREE.Group(); grp.position.set(x, 0, z);
      if (l.i === 1) {
        const w = clamp(l.h * 0.55, 8, 70), b = new THREE.Mesh(new THREE.BoxGeometry(w, l.h, w * 0.8), kit.matte('#ffffff', { map: (() => { const t2 = winTex.texture.clone(); t2.needsUpdate = true; t2.repeat.set(w / 10, l.h / 12); return t2; })() }));
        b.position.y = l.h / 2; grp.add(b);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, l.h * 0.02 + 0.4, w * 0.82), kit.matte('#9a958c')); roof.position.y = l.h; grp.add(roof);
      } else if (l.i === 2) {
        const mastTex = kit.canvasTexture(16, 256, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f3f1ec' : '#d2412d'; g.fillRect(0, k * 32, w, 32); } });
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(8, l.h * 0.004), Math.min(24, l.h * 0.012), l.h, 8), kit.matte('#ffffff', { map: mastTex.texture })); mast.position.y = l.h / 2; grp.add(mast);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(l.h * 0.012, 10, 8), kit.glow('#ff3b2f', 3)); lamp.position.y = l.h; grp.add(lamp);
        const wireM = new THREE.LineBasicMaterial({ color: '#7d8590', transparent: true, opacity: 0.6 });
        for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, l.h * 0.8, 0), new THREE.Vector3(Math.cos(a) * l.h * 0.45, 0, Math.sin(a) * l.h * 0.45)]), wireM)); }
      } else {
        const tiers = 5; let y = 0, w = clamp(l.h * 0.09, 10, 140);
        for (let k = 0; k < tiers; k++) { const th = l.h * (k === tiers - 1 ? 0.12 : 0.2); const b = new THREE.Mesh(new THREE.BoxGeometry(w, th, w), glassMat); b.position.y = y + th / 2; grp.add(b); y += th; w *= 0.74; }
        const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.3, l.h - y, 8), kit.metal('#d7dde3', 0.2)); spire.position.y = y + (l.h - y) / 2; grp.add(spire);
      }
      scene.add(grp);
      return { ...l, x, z };
    });
    if (LM[0] && LM[0].i === 0) placed.unshift({ ...LM[0], x: pX, z: pZ });
    // height marker collars around the tower (sized per frame so they read at any distance)
    const markers = LM.map((l) => {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: A, transparent: true, opacity: 0 }));
      ring.position.y = Math.min(l.h, TOP); scene.add(ring); return ring;
    });

    // ---------- camera: logarithmic climb, then a dive onto the top of the stack ----------
    const y0 = 1.6, climb = [1.5, 11.0], d0 = (portrait ? 5.6 : 4.6) + R0 * 4;
    const camY = (t) => Math.exp(lerp(Math.log(y0), Math.log(TOP), ease.inOutSine(seg(t, climb[0], climb[1]))));
    const look = new THREE.Vector3(), cpos = new THREE.Vector3(), topPt = new THREE.Vector3(0, TOP, 0);
    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), lk1 = new THREE.Vector3();
    const tanF = Math.tan((camera.fov * Math.PI) / 360), wpp = (dist) => (2 * dist * tanF) / H;   // world units per screen pixel
    const foot = (TW + TD) / 2;
    const vis = { sv: 1, hd: 1 };
    const hd = 0.75 + R0 * 7;
    const pose = (t) => {
      const y = camY(t), az = azOf(y) + Math.sin(t * 0.4) * 0.03;
      const d = d0 + y * (portrait ? 0.4 : 0.32);
      cpos.set(Math.cos(az) * d, y + 0.4 + y * 0.06, Math.sin(az) * d);
      look.set(0, y * (t < climb[0] ? 0.75 : 0.82) + 0.6, 0);
      const fin = seg(t, 11.0, 12.8, ease.inOutCubic);
      if (fin > 0) {
        // direction blends, distance to the top shrinks logarithmically: a smooth dive onto the top bill
        const fa = az + 0.6 + 0.15 * seg(t, 12.8, 14);
        v0.copy(cpos).sub(topPt); v1.set(Math.cos(fa) * hd * 0.8, hd * 1.5, Math.sin(fa) * hd * 0.8);
        const r0 = v0.length(), r1 = v1.length();
        v0.normalize().lerp(v1.normalize(), fin).normalize().multiplyScalar(Math.exp(lerp(Math.log(r0), Math.log(r1), fin)));
        cpos.copy(topPt).add(v0);
        lk1.set(0, TOP + hd * (portrait ? 0.45 : 0.35), 0); look.lerp(lk1, fin);
      }
      camera.position.copy(cpos); camera.lookAt(look);
      const hz = Math.hypot(cpos.x, cpos.z);
      vis.hz = hz; vis.sv = Math.max(1, (5 * wpp(Math.hypot(hz, cpos.y - clamp(cpos.y, 0, TOP)))) / foot);
      camera.near = clamp(Math.min(cpos.y, Math.hypot(hz, cpos.y - TOP)) * 0.02, 0.02, 20); camera.far = Math.max(3000, cpos.y * 30); camera.updateProjectionMatrix();
      scene.fog.near = 30 + cpos.y * 1.2; scene.fog.far = Math.min(500 + cpos.y * 7, 19000); scene.fog.near = Math.min(scene.fog.near, scene.fog.far * 0.5);
    };

    // ---------- overlay ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const head = fitParagraph(mg, p.title, portrait ? safe.w : W * 0.56, portrait ? 220 : 170, portrait ? 92 : 80, 26, 800, 'sans', 1.04, 2);
    const fmtM = (m) => (m >= 10000 ? `${(m / 1000).toFixed(m >= 100000 ? 0 : 1)} km` : m >= 100 ? `${Math.round(m).toLocaleString('en-US')} m` : `${m.toFixed(m < 10 ? 1 : 0)} m`);
    const totalStr = (p.prefix || '') + lib.countUp(p.total, 1);
    const totalSize = fitText(mg, totalStr, portrait ? safe.w : W * 0.8, portrait ? 150 : 170, 30, 400, 'condensed');
    const unitLine = `${p.unit || ''}`.trim();
    const rul = portrait ? { x: safe.x + 6, y0: H * 0.8, y1: H * 0.32 } : { x: safe.x + 6, y0: H * 0.88, y1: H * 0.36 };
    const logMax = Math.log(Math.max(TOP, 2) * 1.05), logMin = Math.log(1);
    const rulY = (m) => lerp(rul.y0, rul.y1, clamp((Math.log(Math.max(1, m)) - logMin) / (logMax - logMin)));

    return {
      scene, camera,
      update(t) {
        pose(t);
        const sv = vis.sv;
        tower.scale.set(TW * sv, TOP, TD * sv); tower.position.y = TOP / 2;
        const capH = Math.max(BH, 0.004 * sv);
        cap.scale.set(TW * sv * 1.08, capH, TD * sv * 1.08); cap.position.y = TOP - capH / 2 - 0.002;
        const pk = seg(t, 12.2, 13.6); capRing.position.y = TOP; capRing.scale.setScalar(R0 * sv * 1.6 * (1 + pk * 2.5)); capRing.material.opacity = pk > 0 && pk < 1 ? 0.8 * (1 - pk) : 0;
        const dk = seg(t, 0.15, 0.75, ease.outBounce);
        dropper.position.set(lX, lerp(0.9, BH * 3 + BH / 2, dk), lZ); dropper.rotation.set(0, -az0 + 0.1 + (1 - dk) * 1.2, (1 - dk) * 0.5);
        const cy = camY(t);
        markers.forEach((m, i) => {
          const l = LM[i], mh = Math.min(l.h, TOP), k = seg(Math.log(cy + 0.01), Math.log(mh) - 0.25, Math.log(mh) + 0.05);
          const w = wpp(Math.hypot(vis.hz, camera.position.y - mh)), svm = Math.max(1, (4 * w) / foot);
          m.scale.set(TW * svm + 16 * w, 3 * w, TD * svm + 16 * w); m.material.opacity = 0.9 * k;
        });
      },
      draw(g, t) {
        const W2 = W, cy = camY(t);
        const out = seg(t, 10.6, 11.1, ease.inCubic), fin = seg(t, 11.2, 12.1, ease.outCubic);
        // soft top scrim for type
        const sc = g.createLinearGradient(0, 0, 0, H * 0.3); sc.addColorStop(0, 'rgba(244,239,230,.75)'); sc.addColorStop(1, 'rgba(244,239,230,0)'); g.fillStyle = sc; g.fillRect(0, 0, W, H * 0.3);

        // ---------- title ----------
        const tk = seg(t, 0.1, 0.9, ease.outCubic) * (1 - seg(t, 10.6, 11.2));
        head.lines.forEach((ln, i) => text(g, ln, safe.x, safe.y + head.size * 0.85 + i * head.lineHeight, { size: head.size, weight: 800, color: INK, tracking: -head.size * 0.025, alpha: tk }));
        if (unitLine) text(g, unitLine.toUpperCase(), safe.x, safe.y + head.size * 0.85 + head.lines.length * head.lineHeight + 8, { size: portrait ? 32 : 26, weight: 700, family: 'mono', color: shade(INK, 0.3), tracking: 3, alpha: tk, maxW: portrait ? safe.w : W * 0.5 });

        // ---------- altitude ruler + running total (both driven by the same altitude) ----------
        const rk = seg(t, 0.8, 1.6, ease.outCubic) * (1 - out);
        if (rk > 0) {
          g.save(); g.globalAlpha = rk;
          g.strokeStyle = rgba(INK, 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(rul.x, rul.y0); g.lineTo(rul.x, lerp(rul.y0, rul.y1, rk)); g.stroke();
          for (let e = 0; Math.pow(10, e) <= TOP * 1.05; e++) {
            const y = rulY(Math.pow(10, e)); g.fillStyle = INK; g.fillRect(rul.x, y - 1.5, 16, 3);
            text(g, fmtM(Math.pow(10, e)), rul.x + 24, y, { size: portrait ? 22 : 18, weight: 600, family: 'mono', color: rgba(INK, 0.7), baseline: 'middle' });
          }
          // landmark ticks
          LM.forEach((l) => {
            const y = rulY(Math.min(l.h, TOP)), on = cy >= Math.min(l.h, TOP) * 0.96;
            lib.circle(g, rul.x, y, on ? 8 : 5, on ? A : '#ffffff', INK, 2.5);
          });
          // needle
          const ny = rulY(cy);
          g.fillStyle = INK; g.beginPath(); g.moveTo(rul.x - 4, ny); g.lineTo(rul.x - 22, ny - 11); g.lineTo(rul.x - 22, ny + 11); g.closePath(); g.fill();
          const altS = portrait ? 64 : 58, ax = rul.x + (portrait ? 150 : 140);
          const halo = { color: 'rgba(244,239,230,.9)', width: 8 };
          text(g, fmtM(cy), ax, ny - altS * 0.12, { size: altS, weight: 400, family: 'condensed', color: INK, baseline: 'middle', stroke: halo });
          const so = (p.prefix || '') + lib.countUp(p.total, cy / TOP);
          text(g, so, ax + 2, ny + altS * 0.62, { size: portrait ? 30 : 26, weight: 700, family: 'mono', color: shade(INK, 0.2), baseline: 'middle', stroke: { ...halo, width: 6 }, maxW: W - safe.x - ax });
          g.restore();
        }

        // ---------- landmark labels (projected) ----------
        const titleBottom = safe.y + head.size * 0.85 + head.lines.length * head.lineHeight + 60;
        const boxes = [];
        placed.slice().sort((a2, b2) => a2.h - b2.h).forEach((l) => {
          const k = seg(Math.log(cy), Math.log(l.h) - 0.5, Math.log(l.h) - 0.1, ease.outCubic) * (1 - out) * (1 - seg(cy, l.h * 6, l.h * 12));
          if (k <= 0) return;
          const pr = kit.project([l.x, l.h, l.z], camera, W, H);
          if (!pr.visible || pr.x < -50 || pr.x > W + 50 || pr.y < -50 || pr.y > H + 50) return;
          const s1 = portrait ? 34 : 32, lbl = `${l.name}`, mw = portrait ? W * 0.5 : W * 0.26;
          const sz = Math.min(s1, fitText(g, lbl, mw, s1, 12, 700, 'sans'));
          g.font = lib.font(700, sz, 'sans'); const w1 = Math.min(mw, g.measureText(lbl).width) + 36, h1 = sz * 2.9;
          let bx = clamp(pr.x - w1 / 2, rul.x + (portrait ? 290 : 330), W - safe.x - w1), by = clamp(pr.y - 80 - h1, Math.max(safe.y, tk > 0.3 ? titleBottom : safe.y), H * 0.84 - h1);
          for (let it = 0; it < 4; it++) {
            const hit = boxes.find((o) => bx < o.x + o.w + 12 && bx + w1 + 12 > o.x && by < o.y + o.h + 12 && by + h1 + 12 > o.y);
            if (!hit) break; by = hit.y - h1 - 14;
          }
          boxes.push({ x: bx, y: by, w: w1, h: h1 });
          g.save(); g.globalAlpha = k;
          g.strokeStyle = rgba(INK, 0.7); g.lineWidth = 2; g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(clamp(pr.x, bx + 10, bx + w1 - 10), by + h1); g.stroke();
          lib.circle(g, pr.x, pr.y, 6, A, INK, 2);
          g.save(); g.shadowColor = 'rgba(20,33,61,.18)'; g.shadowBlur = 16; g.shadowOffsetY = 6; lib.fillRoundRect(g, bx, by, w1, h1, 10, '#ffffff'); g.restore();
          g.fillStyle = A; g.fillRect(bx, by, 6, h1);
          text(g, lbl, bx + 18, by + h1 * 0.36, { size: sz, weight: 700, color: INK, baseline: 'middle', maxW: mw });
          text(g, fmtM(l.h), bx + 18, by + h1 * 0.74, { size: sz * 0.8, weight: 600, family: 'mono', color: shade(INK, 0.35), baseline: 'middle' });
          g.restore();
        });

        // ---------- finale: the camera has reached the top, so the total is the whole stack ----------
        if (fin > 0) {
          const cyy = portrait ? H * 0.2 : H * 0.18;
          g.save(); g.globalAlpha = fin; g.translate(0, (1 - fin) * -24);
          const sc2 = g.createLinearGradient(0, 0, 0, H * 0.45); sc2.addColorStop(0, 'rgba(244,239,230,.85)'); sc2.addColorStop(1, 'rgba(244,239,230,0)'); g.fillStyle = sc2; g.fillRect(0, 0, W, H * 0.45);
          text(g, totalStr, W2 / 2, cyy + totalSize * 0.5, { size: totalSize, weight: 400, family: 'condensed', color: INK, align: 'center', baseline: 'middle' });
          const sub = `${unitLine ? unitLine + '  =  ' : ''}${fmtM(TOP)} tall`;
          const ss = Math.min(portrait ? 44 : 40, fitText(g, sub, portrait ? safe.w : W * 0.7, portrait ? 44 : 40, 14, 700, 'sans'));
          g.font = lib.font(700, ss, 'sans'); const sw = g.measureText(sub).width + 48;
          lib.fillRoundRect(g, W / 2 - sw / 2, cyy + totalSize * 1.05, sw, ss * 1.8, ss * 0.9, A);
          text(g, sub, W / 2, cyy + totalSize * 1.05 + ss * 0.92, { size: ss, weight: 700, color: lib.onColor(A, INK, '#ffffff'), align: 'center', baseline: 'middle' });
          g.restore();
        }
        lib.vignette(g, W, H, 0.22, '#3a3020');
      },
    };
  },
};
