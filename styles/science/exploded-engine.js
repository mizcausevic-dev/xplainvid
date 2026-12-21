// Exploded Machine: a gearbox built from primitives (cast housing, bolted cover, meshing spur gears, shafts,
// bearings) explodes along its axis into a classic exploded view, gets part callouts with leader lines,
// turns on a turntable, then snaps back together for a blueprint title-block finish.
export default {
  id: 'exploded-engine',
  title: 'Exploded Machine',
  tagline: 'A gearbox flies apart into a labelled exploded view, turns on its axis, then snaps back together.',
  tech: '3d',
  duration: 14,
  mood: 'tense',
  poster: 6.5,
  palette: ['#0c1824', '#17324a', '#5fd3ff', '#ff7a1a', '#c9cdd3', '#c8a35a'],
  tags: ['engineering', 'machine', 'exploded view', 'mechanical', 'gears', 'hardware', 'teardown', '3d'],
  bestFor: ['How-it-works engineering explainers', 'Hardware teardown intros', 'Product anatomy and part breakdowns'],
  three: { shadows: true, exposure: 1.05 },
  fields: [
    { key: 'title', label: 'Title', type: 'text', max: 32 },
    { key: 'subtitle', label: 'Spec line', type: 'text', max: 48 },
    { key: 'parts', label: 'Part labels', type: 'list', max: 6, maxLen: 22 },
    { key: 'accent', label: 'Cover colour', type: 'color' },
  ],
  defaults: {
    title: 'Inside a gearbox',
    subtitle: '3 gears  /  2.5:1 reduction  /  1 job: torque',
    parts: ['Top cover', 'Drive pinion', 'Output gear', 'Idler gear', 'Ball bearing', 'Input shaft'],
    accent: '#ff7a1a',
  },
  prompt: 'Make a 14-second Exploded Machine video titled "{title}": the gearbox explodes along its axis, callouts label {parts}, it turns, then reassembles and lands on "{subtitle}".',
  sfx: () => [{ t: 0.2, id: 'swell' }, { t: 1.35, id: 'whoosh' }, { t: 1.6, id: 'glitch' }, { t: 3.7, id: 'tick' }, { t: 4.7, id: 'tick' }, { t: 5.7, id: 'tick' }, { t: 9.2, id: 'riser' }, { t: 10.45, id: 'impact' }, { t: 11.2, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe, THREE, kit, renderer }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, TAU, rng } = lib;
    const A = p.accent, CY = '#5fd3ff', BG = '#0c1824';

    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.85);
    const lights = kit.studio(scene, { bg: BG, floor: false, key: 2.6, fill: 0.35, rim: 2.2, shadowSize: 7, keyPos: [5, 9, 7], warm: '#fff1e0' });
    lights.rim.color.set(CY); lights.rim.position.set(-7, 5, -6);
    scene.fog = new THREE.Fog(BG, 16, 40);
    const camera = kit.makeCamera(W, H, 34);
    // 1:1: use the 16:9 horizontal field of view as the vertical one, so the whole assembly stays in frame
    const sq = !portrait && W / H < 1.2;
    if (sq) { camera.fov = (2 * Math.atan(Math.tan((34 * Math.PI) / 360) * (16 / 9)) * 180) / Math.PI; camera.updateProjectionMatrix(); }

    // blueprint floor: grid texture + shadow catcher
    const gridTex = kit.canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = '#0f2131'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(95,211,255,0.16)'; g.lineWidth = 1;
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
      g.strokeStyle = 'rgba(95,211,255,0.38)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    });
    gridTex.texture.wrapS = gridTex.texture.wrapT = THREE.RepeatWrapping; gridTex.texture.repeat.set(12, 12);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: gridTex.texture, roughness: 0.9, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // ---------- gear train ----------
    const M = 0.1;
    const gearGeo = (N, thick, spokes) => {
      const rp = (M * N) / 2, ra = rp + M, rr = rp - 1.25 * M, tw = TAU / N, sh = new THREE.Shape();
      for (let i = 0; i < N; i++) {
        const a0 = i * tw;
        const P = [[a0, rr], [a0 + tw * 0.1, rr], [a0 + tw * 0.2, ra], [a0 + tw * 0.4, ra], [a0 + tw * 0.5, rr]];
        P.forEach(([a, r], k) => (i === 0 && k === 0 ? sh.moveTo(Math.cos(a) * r, Math.sin(a) * r) : sh.lineTo(Math.cos(a) * r, Math.sin(a) * r)));
      }
      sh.closePath();
      const hole = new THREE.Path(); hole.absarc(0, 0, 0.13, 0, TAU, true); sh.holes.push(hole);
      if (spokes) for (let k = 0; k < spokes; k++) { const a = (k / spokes) * TAU, hp = new THREE.Path(); hp.absarc(Math.cos(a) * rp * 0.56, Math.sin(a) * rp * 0.56, rp * 0.2, 0, TAU, true); sh.holes.push(hp); }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1, curveSegments: 10 });
      geo.translate(0, 0, -thick / 2);
      return { geo, rp };
    };
    const steel = kit.metal('#c9cdd3', 0.28), brass = kit.metal('#c8a35a', 0.3), dark = kit.metal('#5b6470', 0.4), polish = kit.metal('#e6e9ee', 0.12);
    const G = [
      { N: 12, th: 0.5, mat: steel, spokes: 0 },
      { N: 18, th: 0.36, mat: dark, spokes: 0 },
      { N: 30, th: 0.4, mat: brass, spokes: 5 },
    ].map((d) => ({ ...d, ...gearGeo(d.N, d.th, d.spokes) }));
    // centres: pinion -> idler -> output, laid out on a gentle zig-zag
    G[0].c = new THREE.Vector2(-2.05, -0.45);
    const dir1 = 0.62, dir2 = -0.42;
    G[1].c = G[0].c.clone().add(new THREE.Vector2(Math.cos(dir1), Math.sin(dir1)).multiplyScalar(G[0].rp + G[1].rp));
    G[2].c = G[1].c.clone().add(new THREE.Vector2(Math.cos(dir2), Math.sin(dir2)).multiplyScalar(G[1].rp + G[2].rp));
    const cx0 = (G[0].c.x - G[0].rp + G[2].c.x + G[2].rp) / 2; G.forEach((gg) => { gg.c.x -= cx0; });
    const turntable = new THREE.Group(), orient = new THREE.Group(), assembly = new THREE.Group();
    scene.add(turntable); turntable.add(orient); orient.add(assembly);
    if (portrait) orient.rotation.set(-1.12, 0.4, 0, 'YXZ'); else orient.rotation.set(0, 1.0, 0);
    const parts = [];
    const addPart = (obj, explode, delay = 0) => { assembly.add(obj); const part = { obj, home: obj.position.clone(), exp: new THREE.Vector3(...explode), delay }; parts.push(part); return part; };
    const gearMeshes = G.map((gg, i) => {
      const grp = new THREE.Group(); grp.position.set(gg.c.x, gg.c.y, 0);
      const m = kit.mesh(gg.geo, gg.mat); grp.add(m);
      const hub = kit.mesh(new THREE.CylinderGeometry(0.24, 0.24, gg.th + 0.12, 24), gg.mat); hub.rotation.x = Math.PI / 2; grp.add(hub);
      return { grp, m, part: addPart(grp, [0, 0, [2.15, 1.05, 0.0][i]], [0.25, 0.4, 0.3][i]) };
    });
    // housing outline around the gears
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    G.forEach((gg) => { minX = Math.min(minX, gg.c.x - gg.rp); maxX = Math.max(maxX, gg.c.x + gg.rp); minY = Math.min(minY, gg.c.y - gg.rp); maxY = Math.max(maxY, gg.c.y + gg.rp); });
    const mg0 = 0.42; minX -= mg0; maxX += mg0; minY -= mg0; maxY += mg0;
    const rr = (x0, y0, x1, y1, r) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
    const castAl = kit.metal('#8d97a3', 0.5);
    // rear case: back plate + perimeter wall
    const back = kit.mesh(new THREE.ExtrudeGeometry(rr(minX, minY, maxX, maxY, 0.45), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), castAl);
    back.position.z = -0.75;
    const wallShape = rr(minX, minY, maxX, maxY, 0.45); wallShape.holes.push(rr(minX + 0.16, minY + 0.16, maxX - 0.16, maxY - 0.16, 0.32));
    const wall = kit.mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 1.0, bevelEnabled: false, curveSegments: 8 }), castAl); wall.position.z = -0.55;
    const rearCase = new THREE.Group(); rearCase.add(back, wall);
    // mounting feet
    for (const fx of [minX + 0.5, maxX - 0.5]) { const ft = kit.mesh(kit.roundedBox(0.9, 0.22, 1.5, 0.05), castAl); ft.position.set(fx, minY - 0.08, -0.05); rearCase.add(ft); }
    addPart(rearCase, [0, 0, -2.5], 0);
    // front cover with shaft bosses + stiffening ribs
    const coverShape = rr(minX, minY, maxX, maxY, 0.45);
    [0, 2].forEach((k) => { const hp = new THREE.Path(); hp.absarc(G[k].c.x, G[k].c.y, 0.2, 0, TAU, true); coverShape.holes.push(hp); });
    const coverMat = kit.plastic(A, { roughness: 0.42, metalness: 0.25 });
    const cover = new THREE.Group();
    const plate = kit.mesh(new THREE.ExtrudeGeometry(coverShape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 }), coverMat); cover.add(plate);
    [0, 2].forEach((k) => { const boss = kit.mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.22, 32, 1, true), coverMat); boss.rotation.x = Math.PI / 2; boss.position.set(G[k].c.x, G[k].c.y, 0.32); cover.add(boss); });
    for (let k = 0; k < 4; k++) { const rib = kit.mesh(new THREE.BoxGeometry(0.08, maxY - minY - 0.6, 0.12), coverMat); rib.position.set(lerp(minX + 1.0, maxX - 1.0, k / 3) + (k === 0 ? 0.6 : 0), (minY + maxY) / 2, 0.28); if (k === 0 || k === 3) { rib.scale.y = 0.55; } cover.add(rib); }
    cover.position.z = 0.45;
    addPart(cover, [0, 0, 3.75], 0.12);
    // bolts (instanced hex heads + shanks)
    const boltPts = []; const bx = [minX + 0.22, (minX + maxX) / 2, maxX - 0.22], by = [minY + 0.22, maxY - 0.22];
    for (const x of bx) for (const y of by) boltPts.push([x, y]);
    boltPts.push([minX + 0.22, (minY + maxY) / 2], [maxX - 0.22, (minY + maxY) / 2]);
    const boltGrp = new THREE.Group();
    const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 6), steel, boltPts.length), shanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 10), steel, boltPts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), one = new THREE.Vector3(1, 1, 1);
    boltPts.forEach(([x, y], i) => { heads.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, 0.72), q, one)); shanks.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, 0.34), q, one)); });
    heads.castShadow = shanks.castShadow = true; boltGrp.add(heads, shanks);
    addPart(boltGrp, [0, 0, 5.3], 0.05);
    // shafts
    const shaftGeo = (len) => new THREE.CylinderGeometry(0.12, 0.12, len, 24);
    const shafts = G.map((gg, i) => {
      const len = i === 0 ? 3.2 : i === 2 ? 2.6 : 1.5;
      const s = kit.mesh(shaftGeo(len), polish); s.rotation.x = Math.PI / 2;
      const grp = new THREE.Group(); grp.add(s); grp.position.set(gg.c.x, gg.c.y, i === 0 ? 0.65 : i === 2 ? 0.35 : 0);
      if (i === 0) { const key = kit.mesh(new THREE.BoxGeometry(0.06, 0.05, 0.8), dark); key.position.set(0, 0.12, 1.1); grp.add(key); }
      return addPart(grp, [0, 0, [3.0, 1.55, -1.25][i]], [0.2, 0.32, 0.36][i]);
    });
    // bearings (front + rear for pinion and output)
    const bearingGeo = new THREE.TorusGeometry(0.27, 0.075, 12, 36), raceGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 24, 1, true);
    const bearings = [];
    [0, 2].forEach((k) => [-1, 1].forEach((sd) => {
      const grp = new THREE.Group();
      grp.add(kit.mesh(bearingGeo, polish));
      const race = kit.mesh(raceGeo, dark); race.rotation.x = Math.PI / 2; grp.add(race);
      grp.position.set(G[k].c.x, G[k].c.y, sd * 0.5);
      bearings.push({ k, sd, part: addPart(grp, [0, 0, sd > 0 ? 2.75 : -1.75], 0.15 + k * 0.03) });
    }));

    turntable.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(turntable);
    floor.position.y = bb.min.y - (portrait ? 2.6 : 0.04);
    const ctr = bb.getCenter(new THREE.Vector3());

    // ---------- choreography ----------
    const T = { boom: 1.0, labels: 3.2, back: 9.15, snap: 10.45 };
    const maxDelay = 0.45;
    const explodeK = (t, d) => seg(t, T.boom + d, T.boom + 1.25 + d, (x) => ease.outBack(x, 1.25)) * (1 - seg(t, T.back + (maxDelay - d) * 0.6, T.back + 1.05 + (maxDelay - d) * 0.6, ease.inOutCubic));
    const toothC = (gg) => 0.25 * TAU / gg.N;
    const gearAngles = (t) => {
      const spin = t * 1.1 + 0.25 * seg(t, T.boom, T.boom + 1) * 0;
      const th = [spin];
      const phi1 = Math.atan2(G[1].c.y - G[0].c.y, G[1].c.x - G[0].c.x);
      const tau0 = th[0] + toothC(G[0]);
      const tau1 = phi1 + Math.PI + Math.PI / G[1].N - (tau0 - phi1) * G[0].N / G[1].N; th[1] = tau1 - toothC(G[1]);
      const phi2 = Math.atan2(G[2].c.y - G[1].c.y, G[2].c.x - G[1].c.x);
      const tau2 = phi2 + Math.PI + Math.PI / G[2].N - (tau1 - phi2) * G[1].N / G[2].N; th[2] = tau2 - toothC(G[2]);
      return th;
    };
    const camKeysSq = [{ t: 0, pos: [-0.4, 1.4, 8.2], look: [0.2, 0, 0] }, { t: 1.2, pos: [-0.6, 2.4, 11.5], look: [0.6, 0, 0.3] }, { t: 3.0, pos: [-1.6, 3.8, 15.0], look: [1.4, -0.3, 0.8] }, { t: 8.8, pos: [2.2, 3.4, 15.0], look: [1.4, -0.3, 0.8] }, { t: 10.6, pos: [-1.0, 2.5, 12.4], look: [1.5, -1.1, 0.2] }, { t: 14, pos: [-1.4, 2.3, 12.0], look: [1.7, -1.2, 0.2] }];
    const camKeys = sq ? camKeysSq : portrait
      ? [{ t: 0, pos: [1.2, 6.0, 12.6], look: [0, 0.0, 0] }, { t: 1.2, pos: [1.6, 6.6, 15.5], look: [0, 0.8, 0] }, { t: 3.0, pos: [3.6, 8.2, 19.0], look: [0, 2.0, 0.6] }, { t: 8.8, pos: [-2.6, 7.6, 19.0], look: [0, 2.0, 0.6] }, { t: 10.6, pos: [1.6, 6.8, 15.0], look: [0, -0.9, 0] }, { t: 14, pos: [1.0, 6.4, 14.4], look: [0, -1.0, 0] }]
      : [{ t: 0, pos: [-0.4, 1.4, 8.2], look: [0.2, 0, 0] }, { t: 1.2, pos: [-0.6, 2.4, 11.5], look: [0.6, 0, 0.3] }, { t: 3.0, pos: [-1.6, 3.8, 15.0], look: [1.4, -0.3, 0.8] }, { t: 8.8, pos: [2.2, 3.4, 15.0], look: [1.4, -0.3, 0.8] }, { t: 10.6, pos: [-1.0, 2.5, 12.4], look: [2.7, 0.1, 0.2] }, { t: 14, pos: [-1.4, 2.3, 12.0], look: [2.95, 0.15, 0.2] }];

    // ---------- overlay helpers ----------
    const mg = lib.makeCanvas(8, 8).getContext('2d');
    const names = p.parts.map((s) => String(s || '').trim());
    const tmpV = new THREE.Vector3();
    const wp = (obj, x = 0, y = 0, z = 0) => obj.localToWorld(tmpV.set(x, y, z)).clone();
    const anchors = [
      () => wp(cover, maxX - 0.7, maxY - 0.3, 0.25),
      () => wp(gearMeshes[0].grp, 0, G[0].rp * 0.7, 0.25),
      () => wp(gearMeshes[2].grp, G[2].rp * 0.75, G[2].rp * 0.45, 0.2),
      () => wp(gearMeshes[1].grp, 0, 0, 0.2),
      () => wp(bearings[3].part.obj, 0.2, 0.2, 0),
      () => wp(shafts[0].obj, 0, 0, 1.55),
    ];
    const titleS = fitText(mg, p.title, portrait ? safe.w : W * 0.5, portrait ? 150 : 140, 40, 400, 'bebas');
    // spec line: wrap only at the " / " separators (never inside a segment); fall back to word wrap for one long segment
    const sepWrap = (str, maxW, max, min, maxLines) => {
      const segs = String(str || '').split(/\s+\/\s+/).map((x) => x.trim()).filter(Boolean);
      if (segs.length < 2) return fitParagraph(mg, str, maxW, 999, max, min, 500, 'mono', 1.3, maxLines);
      for (let sz = max; sz >= min; sz--) {
        mg.font = lib.font(500, sz, 'mono');
        const lines = []; let cur = '';
        for (const sg of segs) { const tryL = cur ? cur + '  /  ' + sg : sg; if (!cur || mg.measureText(tryL).width <= maxW) cur = tryL; else { lines.push(cur); cur = sg; } }
        lines.push(cur);
        if (lines.length <= maxLines && lines.every((ln) => mg.measureText(ln).width <= maxW)) return { size: sz, lines, lineHeight: sz * 1.3 };
      }
      return fitParagraph(mg, str, maxW, 999, min, min, 500, 'mono', 1.3, maxLines);
    };
    const subP = sepWrap(p.subtitle, portrait || sq ? safe.w : W * 0.46, portrait ? 34 : 28, 14, 2);
    const labS = portrait ? 34 : 33;

    return {
      scene, camera,
      update(t) {
        const th = gearAngles(t);
        gearMeshes.forEach((gm, i) => { gm.m.rotation.z = th[i]; });
        shafts.forEach((s, i) => { s.obj.rotation.z = th[i]; });
        for (const part of parts) part.obj.position.copy(part.home).addScaledVector(part.exp, explodeK(t, part.delay));
        // turntable + snap shake
        const spinY = lerp(-0.35, 0.28, seg(t, 0, T.back, ease.inOutSine)) - 0.2 * seg(t, T.back, 12, ease.inOutCubic);
        turntable.rotation.y = spinY * 0.6;
        const sh = lib.shake(t, T.snap, 0.05, 0.45, 3);
        turntable.position.set(sh[0], sh[1], 0);
        kit.cameraPath(camera, camKeys, t);
      },
      draw(g, t) {
        // blueprint frame: corner ticks
        const fr = seg(t, 0, 0.8, ease.outCubic), m = portrait ? 40 : 46, L = 46 * fr;
        g.save(); g.strokeStyle = rgba(CY, 0.7); g.lineWidth = 3;
        for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * L); g.lineTo(x, y); g.lineTo(x + sx * L, y); g.stroke(); }
        g.restore();

        // ---------- title (hook) ----------
        const tk = seg(t, 0.15, 0.9, ease.outCubic) * (1 - seg(t, 3.0, 3.5));
        if (tk > 0) {
          const y = portrait ? safe.y + titleS * 0.85 : safe.y + titleS * 0.8;
          g.save(); g.globalAlpha = tk;
          g.beginPath(); g.rect(0, y - titleS, W, titleS * 1.2); g.clip();
          text(g, p.title.toUpperCase(), safe.x, y + (1 - tk) * titleS, { size: titleS, weight: 400, family: 'bebas', color: '#eaf6ff', tracking: titleS * 0.02 });
          g.restore();
          g.save(); g.globalAlpha = tk; g.fillStyle = A; g.fillRect(safe.x, y + 18, 120 * tk, 6); g.restore();
          subP.lines.forEach((ln, i) => text(g, ln, safe.x, y + 34 + subP.size * (1.1 + i * 1.3), { size: subP.size, weight: 500, family: 'mono', color: rgba(CY, 0.9), alpha: tk }));
        }

        // ---------- callouts (column layout, de-overlapped) ----------
        const lk = (i) => Math.min(seg(t, T.labels + i * 0.42, T.labels + i * 0.42 + 0.5, ease.outCubic), 1 - seg(t, T.back - 0.4, T.back + 0.05));
        const items = [];
        names.forEach((nm, i) => {
          if (!nm || !anchors[i]) return; const k = lk(i); if (k <= 0) return;
          const pr = kit.project(anchors[i](), camera, W, H); if (!pr.visible) return;
          items.push({ i, nm, k, ax: pr.x, ay: pr.y });
        });
        const byX = items.slice().sort((a2, b2) => a2.ax - b2.ax), half = Math.ceil(names.filter(Boolean).length / 2);
        byX.forEach((it) => { it.left = it.ax < W / 2; });
        { const nl = byX.filter((it) => it.left).length; if (nl > half) byX.slice(half, nl).forEach((it) => { it.left = false; }); else if (nl < half - (names.filter(Boolean).length % 2 ? 1 : 0)) byX.slice(nl, half).forEach((it) => { it.left = true; }); }
        const top = portrait ? H * 0.2 : safe.y + 30, bot = portrait ? H * 0.82 : H - safe.y * 1.2, gap = portrait ? 96 : 84;
        for (const side of [true, false]) {
          const col = items.filter((it) => it.left === side).sort((a, b) => a.ay - b.ay);
          col.forEach((it, j) => { it.ly = clamp(it.ay, top, bot); if (j && it.ly < col[j - 1].ly + gap) it.ly = col[j - 1].ly + gap; });
          for (let j = col.length - 1; j >= 0; j--) { if (col[j].ly > bot - (col.length - 1 - j) * gap) col[j].ly = bot - (col.length - 1 - j) * gap; }
        }
        for (const it of items) {
          const colX = it.left ? safe.x : W - safe.x, maxW = portrait ? W * 0.34 : W * 0.2;
          const sz = Math.min(labS, fitText(g, it.nm, maxW, labS, 12, 600, 'sans'));
          g.save(); g.font = lib.font(600, sz, 'sans'); const tw = Math.min(maxW, g.measureText(it.nm).width); g.restore();
          const endX = it.left ? colX + tw + 18 : colX - tw - 18, elbowX = it.left ? endX + 40 : endX - 40;
          g.save(); g.globalAlpha = it.k;
          lib.polyline(g, [[it.ax, it.ay], [elbowX, it.ly], [endX, it.ly]], it.k, { color: rgba(CY, 0.85), width: 2 });
          g.strokeStyle = CY; g.lineWidth = 2; g.beginPath(); g.arc(it.ax, it.ay, 8, 0, TAU); g.stroke(); lib.circle(g, it.ax, it.ay, 3, '#ffffff');
          const px0 = it.left ? colX - 14 : colX - tw - 14; lib.fillRoundRect(g, px0, it.ly - sz * 1.45, tw + 28, sz * 2.25, 8, rgba('#081521', 0.78), rgba(CY, 0.35), 1.5);
          text(g, `${String(it.i + 1).padStart(2, '0')}`, colX, it.ly - sz * 0.75, { size: sz * 0.62, weight: 700, family: 'mono', color: A, align: it.left ? 'left' : 'right', tracking: 2 });
          text(g, it.nm, colX, it.ly + sz * 0.38, { size: sz, weight: 600, color: '#eaf6ff', align: it.left ? 'left' : 'right' });
          g.restore();
        }

        // ---------- final title block ----------
        const fk = seg(t, 10.9, 11.7, ease.outCubic);
        if (fk > 0) {
          const bw = portrait ? safe.w : sq ? safe.w * 0.7 : W * 0.4, bh = portrait ? 300 : 236;
          const x0 = portrait ? safe.x : W - safe.x - bw, y0 = portrait ? H * 0.69 : H - safe.y - bh + 10;
          g.save(); g.globalAlpha = fk; g.translate(0, (1 - fk) * 30);
          lib.fillRoundRect(g, x0, y0, bw, bh, 6, rgba('#081521', 0.82), rgba(CY, 0.75), 2);
          const rowH = bh * 0.62;
          g.strokeStyle = rgba(CY, 0.5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0 + rowH); g.lineTo(x0 + bw, y0 + rowH);
          for (let k = 1; k < 3; k++) { g.moveTo(x0 + (bw * k) / 3, y0 + rowH); g.lineTo(x0 + (bw * k) / 3, y0 + bh); }
          g.stroke();
          const tt = p.title.toUpperCase(), ts = fitText(g, tt, bw - 56 - 2 * tt.length, portrait ? 110 : sq ? 80 : 92, 20, 400, 'bebas');
          text(g, tt, x0 + 28, y0 + 26 + ts * 0.8, { size: ts, weight: 400, family: 'bebas', color: '#ffffff', tracking: 2, maxW: bw - 56 });
          const ss = Math.min(portrait ? 28 : 22, fitText(g, p.subtitle, bw - 56, portrait ? 28 : 22, 10, 500, 'mono'));
          text(g, p.subtitle, x0 + 28, y0 + rowH - 22, { size: ss, weight: 500, family: 'mono', color: rgba(CY, 0.95) });
          const cells = ['REV A', 'SCALE 1:4', 'SHEET 01'];
          cells.forEach((c, k) => text(g, c, x0 + (bw * k) / 3 + bw / 6, y0 + rowH + (bh - rowH) / 2, { size: portrait ? 24 : 19, weight: 700, family: 'mono', color: k === 0 ? A : rgba('#eaf6ff', 0.8), align: 'center', baseline: 'middle', tracking: 2 }));
          g.restore();
        }
        lib.vignette(g, W, H, 0.5, '#02070c');
        lib.grain(g, W, H, t, 0.045);
      },
    };
  },
};
