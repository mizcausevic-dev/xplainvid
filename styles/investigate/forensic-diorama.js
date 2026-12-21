// Forensic Diorama: a miniature cutaway room on a black plinth in a dark studio. A hard spotlight hunts
// across the scene, numbered evidence tents pop up one by one with projected label cards, dust hangs in
// the beam, and the camera orbits slowly before rising for the full reconstruction and its conclusion.
export default {
  id: 'forensic-diorama',
  title: 'Forensic Diorama',
  tagline: 'A spotlight sweeps a miniature crime-scene room as numbered evidence markers pop up with labels under a slow orbiting camera.',
  tech: '3d',
  duration: 14,
  mood: 'cinematic',
  poster: 13.2,
  palette: ['#07080a', '#2c3a36', '#8a6a4a', '#f2c230', '#e9e4d8'],
  tags: ['3d', 'crime scene', 'forensic', 'reconstruction', 'diorama', 'evidence', 'true crime'],
  bestFor: ['Crime-scene reconstructions', 'What-happened-here breakdowns', 'Mystery and cold-case recaps'],
  three: { shadows: true, exposure: 1.15, toneMapping: 'aces' },
  fields: [
    { key: 'caseLabel', label: 'Kicker', type: 'text', max: 28 },
    { key: 'title', label: 'Scene title', type: 'text', max: 36 },
    { key: 'markers', label: 'Evidence markers', type: 'list', max: 5, maxLen: 28 },
    { key: 'conclusion', label: 'Conclusion', type: 'text', max: 44 },
    { key: 'accent', label: 'Marker color', type: 'color' },
  ],
  defaults: {
    caseLabel: 'Scene reconstruction',
    title: 'Room 4B: the last evening',
    markers: ['Overturned chair', 'Unsent letter', 'Clock stopped at 11:42', 'Wet footprints', 'Window left open'],
    conclusion: 'Someone left through the window',
    accent: '#f2c230',
  },
  prompt: 'Make a 14-second Forensic Diorama video titled "{title}": a spotlight sweeps a miniature room, numbered evidence markers pop up labelled with each finding, then the camera rises to show the full scene and the conclusion "{conclusion}".',
  sfx: (p) => {
    const n = (p.markers || []).length, D = n ? Math.min(1.8, 8 / n) : 0, out = [{ t: 0.45, id: 'thud' }, { t: 0.8, id: 'swell' }];
    for (let i = 0; i < n; i++) out.push({ t: 2.0 + i * D, id: 'pop' }, { t: 2.0 + i * D + 0.1, id: 'click' });
    const tF = Math.min(11.4, 2.0 + n * D + 0.4);
    out.push({ t: tF, id: 'riser' }, { t: tF + 0.6, id: 'impact' });
    return out;
  },

  setup({ W, H, portrait, p, lib, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, fitText, rng, TAU } = lib;
    const A = p.accent;
    const marks = (p.markers || []).map((s) => String(s ?? ''));
    const n = marks.length;
    const D = n ? Math.min(1.8, 8 / n) : 0;
    const tM = marks.map((_, i) => 2.0 + i * D);
    const tF = Math.min(11.4, 2.0 + n * D + 0.4);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050607');
    scene.fog = new THREE.Fog('#050607', 22, 48);
    kit.envMap(renderer, scene, 0.12);
    const camera = kit.makeCamera(W, H, 30);

    const hemi = new THREE.HemisphereLight('#9fb4c8', '#1a1410', 0.12); scene.add(hemi);
    const moon = new THREE.DirectionalLight('#8fb2ff', 0.0); moon.position.set(5, 6, -12); scene.add(moon);
    const spot = new THREE.SpotLight('#ffe7c4', 0, 0, 0.36, 0.45, 0);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02;
    spot.shadow.camera.near = 2; spot.shadow.camera.far = 30;
    scene.add(spot); scene.add(spot.target);
    const fillSpot = new THREE.SpotLight('#ffd9a8', 0, 0, 0.9, 0.8, 0); fillSpot.position.set(2, 12, 7); fillSpot.target.position.set(0, 0, 0); scene.add(fillSpot); scene.add(fillSpot.target);

    // ---------- textures ----------
    const tex = (w, h, paint, repeat) => {
      const ct = kit.canvasTexture(w, h, (g) => paint(g, w, h));
      if (repeat) { ct.texture.wrapS = ct.texture.wrapT = THREE.RepeatWrapping; ct.texture.repeat.set(...repeat); }
      return ct.texture;
    };
    const woodTex = tex(512, 512, (g, w, h) => {
      const r = rng(4);
      for (let i = 0; i < 8; i++) {
        const y = (i * h) / 8, base = ['#6e4f33', '#7a583a', '#664830', '#80603f'][i % 4];
        g.fillStyle = base; g.fillRect(0, y, w, h / 8);
        for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(40,25,12,${r.range(0.08, 0.25)})`; g.lineWidth = r.range(0.5, 2); const yy = y + r() * (h / 8); g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.02 + k) * 1.5); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, w, 2);
        const cut = r() * w; g.fillRect(cut, y, 2, h / 8);
      }
    }, [2, 2]);
    const wallTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#34443e'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(x, 0, 14, h); }
      const r = rng(9); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r.range(0.02, 0.08)})`; g.fillRect(r() * w, r() * h, 2, 2); }
    }, [4, 2]);
    const rugTex = tex(256, 192, (g, w, h) => {
      g.fillStyle = '#5a2328'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c49a5a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
      g.strokeStyle = '#2b1416'; g.lineWidth = 3; g.strokeRect(28, 28, w - 56, h - 56);
      g.fillStyle = '#c49a5a'; for (let k = 0; k < 5; k++) lib.polygon(g, w / 2, h / 2, 50 - k * 9, 4, 0), g.globalAlpha = 0.3 + k * 0.14, g.fill();
      g.globalAlpha = 1;
    });
    const clockTex = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#efe9dc'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, TAU); g.fill();
      g.fillStyle = '#1c1c1c';
      for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.fillRect(-3, -w * 0.44, 6, k % 3 ? 14 : 26); g.restore(); }
      const hand = (a, l, wd) => { g.save(); g.translate(w / 2, h / 2); g.rotate(a); g.fillRect(-wd / 2, -l, wd, l); g.restore(); };
      hand((11.7 / 12) * TAU, w * 0.25, 9); hand((42 / 60) * TAU, w * 0.38, 6);
      g.beginPath(); g.arc(w / 2, h / 2, 9, 0, TAU); g.fill();
    });
    const plaqueTex = tex(1024, 160, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8a6a32'); gr.addColorStop(0.5, '#d7b46a'); gr.addColorStop(1, '#7a5a28');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(40,25,5,0.6)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
      const s = fitText(g, p.title.toUpperCase(), w - 120, 64, 18, 800, 'sans');
      text(g, p.title.toUpperCase(), w / 2, h / 2 + 4, { size: s, weight: 800, color: '#2a1c06', align: 'center', baseline: 'middle', tracking: 4 });
    });
    const skyTex = tex(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1a3a'); gr.addColorStop(1, '#22406e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f0dc'; g.beginPath(); g.arc(w * 0.68, h * 0.3, 22, 0, TAU); g.fill();
      const r = rng(2); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${r.range(0.3, 0.9)})`; g.fillRect(r() * w, r() * h * 0.7, 2, 2); }
      g.fillStyle = '#060a12'; for (let x = 0; x < w; x += 28) { const bh = 30 + r() * 70; g.fillRect(x, h - bh, 24, bh); }
    });

    const M = {
      plinth: kit.matte('#121314', { roughness: 0.45, metalness: 0.2 }),
      wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 }),
      wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }),
      trim: kit.matte('#d9d2c2'),
      dark: kit.matte('#2a211b'),
      furn: kit.matte('#5b3e2a', { roughness: 0.6 }),
      fabric: kit.matte('#7d7f86'),
      sheet: kit.matte('#c9c4b8'),
      paper: kit.matte('#efeae0'),
      metal: kit.metal('#a7a9ad', 0.35),
      brass: kit.metal('#c7a35a', 0.3),
      curtain: kit.matte('#6b2a2e'),
      glass: new THREE.MeshStandardMaterial({ color: '#9fc0ff', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0 }),
      print: new THREE.MeshBasicMaterial({ color: '#0c0b0a', transparent: true, opacity: 0.55, depthWrite: false }),
    };
    const box = (w, h, d, mat, x, y, z, parent = scene, o = {}) => { const m = kit.mesh(new THREE.BoxGeometry(w, h, d), mat, o); m.position.set(x, y, z); parent.add(m); return m; };

    // ---------- diorama ----------
    const room = new THREE.Group(); scene.add(room);
    // plinth + plaque
    box(9.4, 1.4, 7.4, M.plinth, 0, -0.7, 0, room);
    box(9.7, 0.08, 7.7, kit.metal('#2a2b2e', 0.4), 0, -1.38, 0, room);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshStandardMaterial({ map: plaqueTex, metalness: 0.6, roughness: 0.35 }));
    plaque.position.set(0, -0.7, 3.71); room.add(plaque);
    // floor + walls
    const floor = box(8, 0.16, 6, M.wood, 0, 0.08, 0, room); floor.castShadow = false;
    const WH = 3.2, wy = 0.16 + WH / 2;
    // back wall with window opening x[0.9,2.9], y[1.1,2.7]
    const bz = -3.0;
    box(4.9, WH, 0.16, M.wall, -1.55, wy, bz, room);
    box(1.1, WH, 0.16, M.wall, 3.45, wy, bz, room);
    box(2.0, 0.94, 0.16, M.wall, 1.9, 0.16 + 0.47, bz, room);
    box(2.0, WH - 2.7 + 0.16, 0.16, M.wall, 1.9, 2.86 + (WH - 2.7) / 2 - 0.08 + 0.08, bz, room);
    // left wall
    const lx = -4.0;
    box(0.16, WH, 6.16, M.wall, lx, wy, 0.0, room);
    // skirting + crown trims
    box(8, 0.14, 0.04, M.trim, 0, 0.23, bz + 0.1, room); box(0.04, 0.14, 6, M.trim, lx + 0.1, 0.23, 0, room);
    box(8, 0.08, 0.06, M.trim, 0, 0.16 + WH - 0.04, bz + 0.1, room); box(0.06, 0.08, 6, M.trim, lx + 0.1, 0.16 + WH - 0.04, 0, room);
    // window: frame, sky, one pane swung open, curtains
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ map: skyTex })); sky.position.set(1.9, 1.9, bz - 0.6); room.add(sky);
    box(2.1, 0.08, 0.2, M.trim, 1.9, 1.1, bz + 0.02, room); box(2.1, 0.08, 0.2, M.trim, 1.9, 2.7, bz + 0.02, room);
    box(0.08, 1.68, 0.2, M.trim, 0.86, 1.9, bz + 0.02, room); box(0.08, 1.68, 0.2, M.trim, 2.94, 1.9, bz + 0.02, room);
    box(0.95, 1.5, 0.03, M.glass, 1.4, 1.9, bz + 0.02, room, { cast: false });
    const paneHinge = new THREE.Group(); paneHinge.position.set(2.9, 1.9, bz + 0.04); paneHinge.rotation.y = -1.05; room.add(paneHinge);
    box(0.95, 1.5, 0.03, M.glass, -0.48, 0, 0, paneHinge, { cast: false }); box(0.95, 0.05, 0.05, M.trim, -0.48, 0.74, 0, paneHinge); box(0.95, 0.05, 0.05, M.trim, -0.48, -0.74, 0, paneHinge);
    const curtainL = box(0.5, 2.0, 0.06, M.curtain, 0.62, 1.95, bz + 0.18, room);
    const curtainR = box(0.5, 2.0, 0.06, M.curtain, 3.2, 1.95, bz + 0.28, room); curtainR.rotation.y = -0.5;
    // door on left wall
    box(0.06, 2.3, 1.1, M.dark, lx + 0.1, 0.16 + 1.15, 0.4, room); box(0.08, 0.08, 0.08, M.brass, lx + 0.16, 1.25, 0.0, room);
    box(0.08, 2.4, 0.08, M.trim, lx + 0.1, 0.16 + 1.2, -0.18, room); box(0.08, 2.4, 0.08, M.trim, lx + 0.1, 0.16 + 1.2, 0.98, room); box(0.08, 0.08, 1.24, M.trim, lx + 0.1, 2.5, 0.4, room);
    // picture frame on left wall
    box(0.05, 0.8, 1.0, M.brass, lx + 0.1, 2.1, -1.4, room); box(0.06, 0.66, 0.86, kit.matte('#3b5a6b'), lx + 0.11, 2.1, -1.4, room);
    // clock on back wall
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 40), [kit.matte('#2a2420'), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.4 }), kit.matte('#2a2420')]);
    clock.rotation.x = Math.PI / 2; clock.position.set(-0.7, 2.35, bz + 0.12); room.add(clock);
    // rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 2.2), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 })); rug.position.set(-0.2, 0.17, 0.4); rug.rotation.y = 0.08; rug.receiveShadow = true; room.add(rug);
    // bed (back-left corner)
    box(1.5, 0.42, 2.3, M.furn, -3.1, 0.37, -1.7, room); box(1.4, 0.14, 2.2, M.sheet, -3.1, 0.65, -1.7, room);
    const blanket = box(1.5, 0.08, 1.3, kit.matte('#46607a'), -3.05, 0.76, -1.15, room); blanket.rotation.y = 0.18; blanket.rotation.z = 0.05;
    box(1.0, 0.16, 0.4, M.paper, -3.1, 0.8, -2.55, room); box(1.6, 0.8, 0.12, M.furn, -3.1, 0.7, -2.9, room);
    // table + papers + mug (centre-left)
    const tx = -0.9, tz = -1.6;
    box(1.8, 0.08, 1.0, M.furn, tx, 0.95, tz, room);
    for (const [ax, az] of [[-0.8, -0.4], [0.8, -0.4], [-0.8, 0.4], [0.8, 0.4]]) box(0.08, 0.8, 0.08, M.furn, tx + ax, 0.55, tz + az, room);
    const pap = box(0.42, 0.01, 0.3, M.paper, tx - 0.3, 1.0, tz + 0.1, room); pap.rotation.y = 0.3;
    const pap2 = box(0.42, 0.01, 0.3, M.paper, tx - 0.15, 1.005, tz + 0.05, room); pap2.rotation.y = -0.2;
    const mug = kit.mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 20), kit.matte('#e9e4d8')); mug.position.set(tx + 0.5, 1.07, tz - 0.1); room.add(mug);
    // overturned chair (lying on its side)
    const chair = new THREE.Group(); chair.position.set(0.55, 0.42, -0.2); chair.rotation.set(0, 0.6, Math.PI / 2 - 0.08); room.add(chair);
    box(0.55, 0.06, 0.55, M.furn, 0, 0, 0, chair); box(0.55, 0.65, 0.06, M.furn, 0, 0.35, -0.25, chair);
    for (const [ax, az] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) box(0.05, 0.45, 0.05, M.furn, ax, -0.24, az, chair);
    // bookshelf on left wall (front part)
    box(0.05, 2.1, 1.3, M.furn, -3.86, 0.16 + 1.05, 2.25, room); box(0.46, 2.1, 0.05, M.furn, -3.62, 0.16 + 1.05, 1.6, room); box(0.46, 2.1, 0.05, M.furn, -3.62, 0.16 + 1.05, 2.9, room);
    const books = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.36, 0.08), kit.matte('#ffffff'), 36); books.castShadow = true; room.add(books);
    { const m4 = new THREE.Matrix4(), col = new THREE.Color(), r = rng(12), pal = ['#7a2e2a', '#2e4a6a', '#c9a24a', '#3d5a3a', '#e3dccb', '#5a3a5a']; let k = 0;
      for (let shelf = 0; shelf < 4; shelf++) for (let b = 0; b < 9; b++) { const hgt = r.range(0.75, 1.0); m4.compose(new THREE.Vector3(-3.6, 0.42 + shelf * 0.5 + 0.18 * hgt, 1.7 + b * 0.12), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.08, 0.08), 0, 0)), new THREE.Vector3(1, hgt, 1)); books.setMatrixAt(k, m4); books.setColorAt(k, col.set(pal[r.int(0, pal.length - 1)])); k++; } }
    for (let shelf = 0; shelf < 5; shelf++) box(0.46, 0.04, 1.3, M.furn, -3.62, 0.2 + shelf * 0.5, 2.25, room);
    // floor lamp (front right), knocked shade
    box(0.04, 1.6, 0.04, M.metal, 3.2, 0.96, 2.2, room);
    const lampShade = kit.mesh(new THREE.ConeGeometry(0.3, 0.35, 24, 1, true), kit.matte('#e6d9b8', { side: THREE.DoubleSide })); lampShade.position.set(3.2, 1.85, 2.2); room.add(lampShade);
    // letter + envelope on the floor near the bed
    const letter = box(0.34, 0.01, 0.44, M.paper, -1.9, 0.17, 0.2, room); letter.rotation.y = 0.5;
    const env = box(0.36, 0.015, 0.24, kit.matte('#d8c7a0'), -2.15, 0.175, -0.15, room); env.rotation.y = -0.3;
    // wet footprints: window -> door
    const fpGeo = new THREE.CircleGeometry(0.1, 16);
    for (let i = 0; i < 9; i++) {
      const f = i / 8, x = lerp(2.0, -3.3, f) + (i % 2 ? 0.1 : -0.1), z = lerp(-2.2, 0.4, f) + (i % 2 ? 0.1 : -0.1);
      const m = new THREE.Mesh(fpGeo, M.print); m.rotation.x = -Math.PI / 2; m.scale.set(0.7, 1.6, 1); m.rotation.z = Math.atan2(0.4 + 2.2, -3.3 - 2.0) + Math.PI / 2; m.position.set(x, 0.175, z); room.add(m);
    }
    // glass shards under window
    { const r = rng(21); for (let i = 0; i < 7; i++) { const s = box(r.range(0.05, 0.12), 0.01, r.range(0.04, 0.09), M.glass, 1.8 + r.range(-0.5, 0.6), 0.18, -2.5 + r.range(-0.3, 0.4), room, { cast: false }); s.rotation.y = r() * 3; } }

    // ---------- evidence markers (yellow tents) ----------
    const SLOTS = [[1.05, 0.55], [-1.55, 0.75], [-0.7, -2.35], [0.35, -1.0], [2.25, -2.1]];
    const markerObjs = marks.map((_, i) => {
      const ct = kit.canvasTexture(128, 128, (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h * 0.82, w, h * 0.18);
        text(g, String(i + 1), w / 2, h * 0.46, { size: 84, weight: 900, color: '#111111', align: 'center', baseline: 'middle' });
      });
      const mat = new THREE.MeshStandardMaterial({ map: ct.texture, roughness: 0.5 });
      const grp = new THREE.Group();
      const s = 0.34, lean = 0.42;
      for (const sgn of [1, -1]) {
        const face = kit.mesh(new THREE.BoxGeometry(s, s * 1.05, 0.012), mat);
        face.position.set(0, s * 0.5 * Math.cos(lean), sgn * s * 0.5 * Math.sin(lean)); face.rotation.x = -sgn * lean;
        if (sgn < 0) face.rotation.y = Math.PI;
        grp.add(face);
      }
      grp.position.set(SLOTS[i][0], 0.17, SLOTS[i][1]); grp.rotation.y = 0.5 - i * 0.12; grp.scale.setScalar(0.001); room.add(grp);
      return grp;
    });

    // ---------- light beam + dust ----------
    const beamGeo = new THREE.CylinderGeometry(0.05, 1, 1, 40, 1, true); beamGeo.translate(0, -0.5, 0); beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ffe2b0', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    scene.add(beam);
    const ND = 320, dustPos = new Float32Array(ND * 3), dr = rng(33), seeds = Array.from({ length: ND }, () => [dr(), dr(), dr(), dr()]);
    const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dotTex = (() => { const ct = kit.canvasTexture(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); return ct.texture; })();
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffe9c8', size: 0.06, map: dotTex, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    dust.frustumCulled = false; scene.add(dust);

    // spotlight path: hovers over the room centre, then visits each marker
    const LP = new THREE.Vector3(1.2, 9.5, 3.2);
    const targets = [[0, 0.2, -0.4], ...SLOTS.slice(0, n).map(([x, z]) => [x, 0.2, z])];
    const spotTarget = (t) => {
      let a = targets[0], b = targets[0], f = 0;
      if (n && t >= tM[0] - 0.7) {
        let i = 0; while (i < n - 1 && t >= tM[i + 1] - 0.7) i++;
        a = i === 0 ? targets[0] : targets[i]; b = targets[i + 1]; f = seg(t, tM[i] - 0.7, tM[i] - 0.05, ease.inOutCubic);
      }
      const v = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
      const k = seg(t, tF - 0.3, tF + 0.8, ease.inOutCubic);
      return [lerp(v[0], 0, k), v[1], lerp(v[2], -0.3, k)];
    };

    // square frames get a stacked end shot (room on top, summary below) like portrait
    const sq = !portrait && W / H < 1.3;
    // camera keys (orbit in the open quadrant). The end shot frames the room below the title band.
    const END_W = { r: 1.5, off: 3.1, y: 1.2 }, END_SQ = { r: 2.3, off: 0, y: -2.0 };
    const cam = (t) => {
      const r0 = portrait ? 15.5 : 12.8;
      const orbit = lerp(0.12, 0.72, seg(t, 0, 14, ease.inOutSine));
      const push = seg(t, 0, 2.4, ease.outCubic);
      const rise = seg(t, tF - 0.2, tF + 1.6, ease.inOutCubic);
      const r = lerp(r0 * 0.7, r0, push) * lerp(1, portrait ? 1.12 : sq ? END_SQ.r : END_W.r, rise);
      const h = lerp(lerp(4.2, 6.0, push), 9.5, rise);
      const off = (portrait ? 0 : sq ? END_SQ.off : END_W.off) * rise;
      const tgt = [lerp(0.2, 0, rise) + Math.cos(orbit) * off, lerp(0.6, portrait ? -1.25 : sq ? END_SQ.y : END_W.y, rise), lerp(-0.4, 0.3, rise) - Math.sin(orbit) * off];
      camera.position.set(tgt[0] + Math.sin(orbit) * r, tgt[1] + h, tgt[2] + Math.cos(orbit) * r);
      camera.lookAt(tgt[0], tgt[1], tgt[2]);
    };
    const _p = new THREE.Vector3();
    const markerTop = (i) => { const [x, z] = SLOTS[i]; return [x, 0.62, z]; };

    // overlay helpers
    const S = lib.safeArea(W, H);
    const badge = (g, x, y, r, num, alpha = 1) => {
      g.save(); g.globalAlpha *= alpha;
      lib.fillRoundRect(g, x - r, y - r, r * 2, r * 2, r * 0.22, A);
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(x - r, y + r * 0.62, r * 2, r * 0.38);
      text(g, String(num), x, y - r * 0.02, { size: r * 1.35, weight: 900, color: '#111111', align: 'center', baseline: 'middle' });
      g.restore();
    };

    return {
      scene, camera,
      update(t) {
        cam(t); camera.updateMatrixWorld();
        const on = t < 0.42 ? 0 : (t < 0.6 ? (Math.floor(t * 40) % 2 ? 0.3 : 1) : 1);
        const fin = seg(t, tF - 0.2, tF + 1.2, ease.inOutCubic);
        const tg = spotTarget(t);
        spot.position.set(LP.x + Math.sin(t * 0.4) * 0.3, LP.y, LP.z);
        spot.target.position.set(tg[0], tg[1], tg[2]); spot.target.updateMatrixWorld();
        spot.intensity = on * lerp(9, 6.5, fin); spot.angle = lerp(0.17, 0.42, fin); spot.penumbra = lerp(0.35, 0.7, fin);
        fillSpot.intensity = 2.4 * fin + 0.25 * on;
        hemi.intensity = lerp(0.1, 0.32, fin) * (0.4 + 0.6 * on);
        moon.intensity = 0.55 * on;
        // beam cone between light and target
        const dx = tg[0] - spot.position.x, dy = tg[1] - spot.position.y, dz = tg[2] - spot.position.z, len = Math.hypot(dx, dy, dz);
        beam.position.copy(spot.position); beam.lookAt(tg[0], tg[1], tg[2]);
        const rad = Math.tan(spot.angle) * len * 0.95; beam.scale.set(rad, rad, len);
        beam.material.opacity = on * lerp(0.075, 0.03, fin);
        // dust inside the beam (analytic drift)
        for (let i = 0; i < ND; i++) {
          const [a, b, c, d] = seeds[i];
          const sAlong = 0.25 + 0.7 * ((a + t * 0.012 * (0.5 + d)) % 1);
          const ang = b * TAU + t * 0.15 * (c - 0.5), rr = Math.sqrt(c) * Math.tan(spot.angle) * len * sAlong * 0.9;
          const px = spot.position.x + dx * sAlong, py = spot.position.y + dy * sAlong, pz = spot.position.z + dz * sAlong;
          dustPos[i * 3] = px + Math.cos(ang) * rr + Math.sin(t * 0.7 + i) * 0.05;
          dustPos[i * 3 + 1] = py + Math.sin(t * 0.5 + i * 1.3) * 0.08;
          dustPos[i * 3 + 2] = pz + Math.sin(ang) * rr;
        }
        dustGeo.attributes.position.needsUpdate = true;
        dust.material.opacity = on * lerp(0.85, 0.4, fin);
        // markers pop
        markerObjs.forEach((m, i) => { const k = seg(t, tM[i], tM[i] + 0.45, (x) => ease.outBack(x, 2.4)); m.scale.setScalar(Math.max(0.001, k)); });
        curtainR.rotation.y = -0.5 + Math.sin(t * 1.3) * 0.08; curtainR.position.z = bz + 0.28 + Math.sin(t * 1.3) * 0.03;
      },
      draw(g, t) {
        const fin = seg(t, tF, tF + 1.0, ease.outCubic);
        // header (with a soft scrim so it never fights the set)
        const hk = seg(t, 0.6, 1.2, ease.outCubic);
        if (hk > 0) { const sg = g.createLinearGradient(0, 0, 0, H * (portrait ? 0.24 : 0.26)); sg.addColorStop(0, `rgba(0,0,0,${0.6 * hk})`); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(0, 0, W, H * (portrait ? 0.24 : 0.26)); }
        if (hk > 0) {
          const hx = S.x, hy = S.y;
          g.save(); g.globalAlpha = hk; g.translate(0, (1 - hk) * -16);
          g.fillStyle = A; g.fillRect(hx, hy - 6, 54, 6);
          text(g, String(p.caseLabel || '').toUpperCase(), hx + 70, hy, { size: portrait ? 28 : 24, weight: 700, family: 'mono', color: A, tracking: 3, baseline: 'middle', maxW: S.w - 80 });
          const ts = fitText(g, p.title, portrait ? S.w : S.w * 0.55, portrait ? 76 : 64, 26, 800, 'sans');
          text(g, p.title, hx, hy + ts * 1.1, { size: ts, weight: 800, color: '#f2efe6', tracking: -ts * 0.01, shadow: { color: 'rgba(0,0,0,0.6)', blur: 20, y: 4 } });
          g.restore();
        }
        // labels
        marks.forEach((m, i) => {
          const pr = kit.project(markerTop(i), camera, W, H);
          if (!pr.visible || t < tM[i]) return;
          const active = t < (i + 1 < n ? tM[i + 1] : tF);
          const k = seg(t, tM[i] + 0.15, tM[i] + 0.55, ease.outCubic);
          if (active && fin <= 0) {
            // large card with leader line
            const right = pr.x < W * 0.55;
            const cw = portrait ? Math.min(S.w * 0.84, 760) : 560, fs0 = portrait ? 46 : 40;
            const fp = lib.fitParagraph(g, m, cw - 130, fs0 * 2.4, fs0, 20, 800, 'sans', 1.1, 2);
            const ch = Math.max(100, fp.lines.length * fp.lineHeight + 48);
            let cx = right ? pr.x + 90 : pr.x - 90 - cw, cy = pr.y - ch - (portrait ? 160 : 120);
            cx = clamp(cx, S.x, S.x + S.w - cw); cy = clamp(cy, S.y + (portrait ? 220 : 170), S.y + S.h - ch);
            g.save(); g.globalAlpha = k;
            g.strokeStyle = rgba(A, 0.9); g.lineWidth = 3;
            const ax = clamp(pr.x, cx, cx + cw), ay = cy + ch;
            g.beginPath(); g.moveTo(pr.x, pr.y - 6); g.lineTo(pr.x + (ax - pr.x) * 0.4, ay + (pr.y - ay) * 0.35); g.lineTo(ax, ay); g.stroke();
            lib.circle(g, pr.x, pr.y - 6, 7, A);
            g.translate(0, (1 - k) * 18);
            lib.fillRoundRect(g, cx, cy, cw, ch, 14, 'rgba(10,11,13,0.86)', rgba(A, 0.6), 2);
            badge(g, cx + 56, cy + ch / 2 - 2, 30, i + 1);
            fp.lines.forEach((ln, li) => text(g, ln, cx + 106, cy + ch / 2 - (fp.lines.length * fp.lineHeight) / 2 + fp.size * 0.86 + li * fp.lineHeight + (fp.lineHeight - fp.size) / 2, { size: fp.size, weight: 800, color: '#f4f1ea', maxW: cw - 130 }));
            g.restore();
          }
        });
        // final: legend + conclusion
        if (fin > 0) {
          const lw = portrait || sq ? S.w : 640;
          const lx = portrait || sq ? S.x : S.x + S.w - lw;
          const cols = sq && n > 2 ? 2 : 1, perCol = Math.ceil(n / cols), gap = 12, colW = (lw - gap * (cols - 1)) / cols;
          const rowH = sq ? 58 : 70, fs1 = portrait ? 38 : sq ? 28 : 36;
          const legendH = perCol * rowH;
          const hasC = String(p.conclusion || '').trim().length > 0;
          const concH = hasC ? (portrait ? 230 : sq ? 150 : 220) : 0;
          const top = portrait ? S.y + S.h - concH - legendH - 30 : S.y + S.h - concH - legendH - 36;
          marks.forEach((m, i) => {
            const k = seg(t, tF + 0.1 + i * 0.08, tF + 0.5 + i * 0.08, ease.outCubic);
            if (k <= 0) return;
            const col = Math.floor(i / perCol), x = lx + col * (colW + gap), y = top + (i % perCol) * rowH;
            g.save(); g.globalAlpha = k; g.translate((1 - k) * 30, 0);
            lib.fillRoundRect(g, x, y, colW, rowH - 10, 10, 'rgba(10,11,13,0.78)');
            const br = sq ? 17 : 21;
            badge(g, x + br + 17, y + (rowH - 10) / 2, br, i + 1);
            text(g, m, x + br * 2 + 36, y + (rowH - 10) / 2 + 1, { size: fs1, weight: 700, color: '#efece4', baseline: 'middle', maxW: colW - br * 2 - 54 });
            g.restore();
          });
          const ck = seg(t, tF + 0.5, tF + 1.1, ease.outExpo);
          if (ck > 0 && hasC) {
            const cy = top + legendH + 6;
            g.save(); g.globalAlpha = ck; g.translate(0, (1 - ck) * 24);
            lib.fillRoundRect(g, lx, cy, lw, concH, 16, A);
            const fp = lib.fitParagraph(g, p.conclusion, lw - 64, concH - 44, portrait ? 70 : sq ? 54 : 62, 22, 900, 'sans', 1.05, 3);
            const th = fp.lines.length * fp.lineHeight;
            fp.lines.forEach((ln, li) => text(g, ln, lx + 32, cy + (concH - th) / 2 + fp.size * 0.86 + li * fp.lineHeight + (fp.lineHeight - fp.size) / 2, { size: fp.size, weight: 900, color: '#111111', maxW: lw - 64, tracking: -fp.size * 0.01 }));
            g.restore();
          }
        }
        // cinematic finish
        lib.vignette(g, W, H, 0.55);
        lib.grain(g, W, H, t, 0.05);
        const fadeIn = 1 - seg(t, 0, 0.45);
        if (fadeIn > 0) { g.fillStyle = `rgba(0,0,0,${fadeIn})`; g.fillRect(0, 0, W, H); }
      },
    };
  },
};
