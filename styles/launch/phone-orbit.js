// Floating Phone Orbit: a sleek, generic smartphone floats in a plum studio. Its live app screen lists your
// features; each feature card peels off the glass, orbits the device, then docks back before a hero angle
// with the product name and CTA.
import { drawImageIn } from '../../engine/images.js';
import { drawIcon, iconFor } from './_shared.js';

export default {
  id: 'phone-orbit',
  title: 'Floating Phone Orbit',
  tagline: 'A floating smartphone turns in studio light while its feature cards peel off the screen and orbit it.',
  tech: '3d',
  duration: 14,
  mood: 'cinematic',
  palette: ['#140d26', '#2c1b55', '#ff6a3d', '#f5f3fa', '#8f7dff'],
  tags: ['app', 'mobile', 'launch', 'product', '3d', 'features', 'phone'],
  bestFor: ['Mobile app launches', 'App store preview videos', 'Feature roundups for a new release'],
  featured: true,
  poster: 12.6,
  three: { shadows: true, exposure: 1.0 },
  fields: [
    { key: 'title', label: 'App name', type: 'text', max: 22 },
    { key: 'kicker', label: 'Kicker', type: 'text', max: 28 },
    { key: 'tagline', label: 'Tagline', type: 'text', max: 64 },
    { key: 'features', label: 'Feature cards', type: 'list', max: 5, maxLen: 26 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 32 },
    { key: 'image', label: 'Screenshot in the phone (portrait works best)', type: 'image' },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'Driftwell',
    kicker: 'Introducing',
    tagline: 'Your whole day, beautifully in sync.',
    features: ['Smart daily planner', 'Deep focus timer', 'Shared family lists', 'Weekly insights', 'Private by design'],
    cta: 'Download free today',
    image: '', accent: '#ff6a3d',
  },
  prompt: 'Make a 14-second Floating Phone Orbit video for {title}: the phone rises into frame, its app cards ({features}) peel off and orbit it, dock back, and it ends on the hero angle with "{tagline}" and "{cta}".',
  sfx: (p) => {
    const n = Math.max(1, (p.features || []).length);
    const cues = [{ t: 0.15, id: 'swell' }, { t: 1.2, id: 'shutter' }];
    for (let i = 0; i < n; i++) cues.push({ t: 4.2 + i * 0.3, id: 'pop' });
    cues.push({ t: 9.4, id: 'whoosh' }, { t: 11.1, id: 'click' }, { t: 11.5, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, THREE, kit, renderer, images }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, font, fillRoundRect, roundRect, onColor, window01, wobble } = lib;
    const A = p.accent;
    const feats = (p.features || []).filter((s) => String(s).trim().length).slice(0, 5);
    if (!feats.length) feats.push(p.title || ' ');
    const N = feats.length;
    const UI = { bg: '#f4f2f9', ink: '#17142a', sub: '#7d7896', line: '#e4e0ef' };
    // square-ish frames reuse the landscape choreography with a longer camera throw (on-screen width scales with
    // H / (W * distance)) plus a tighter card orbit and a narrower ghost title, so nothing leaves the frame
    const square = !portrait && H / W > 0.8;
    const reach = portrait ? 1 : Math.max(1, 1.42 * H / W);

    // ---------- scene + light ----------
    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.55);
    const rigLights = kit.studio(scene, { bg: null, floor: false, key: 2.6, fill: 0.35, rim: 0, shadowSize: 3.2, keyPos: [3.5, 7, 4.5], warm: '#fff1e6' });
    rigLights.key.shadow.radius = 10;
    const rimA = new THREE.DirectionalLight(mixColor(A, '#ffffff', 0.2), 3.2); rimA.position.set(-5, 3, -3); scene.add(rimA);
    const rimB = new THREE.DirectionalLight('#8f7dff', 2.4); rimB.position.set(5, 1.5, -4); scene.add(rimB);

    // backdrop: radial plum gradient with a soft accent bloom (screen-space background texture)
    const bgTex = kit.canvasTexture(portrait ? 540 : 960, portrait ? 960 : 540, (g, w, h) => {
      const r = Math.hypot(w, h) * 0.62;
      const gr = g.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, r);
      gr.addColorStop(0, '#3a2468'); gr.addColorStop(0.45, '#22143f'); gr.addColorStop(1, '#0b0716');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const b = g.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, Math.min(w, h) * 0.55);
      b.addColorStop(0, rgba(A, 0.22)); b.addColorStop(1, rgba(A, 0));
      g.fillStyle = b; g.fillRect(0, 0, w, h);
    });
    scene.background = bgTex.texture;

    // shadow catcher + glow pool on an invisible floor
    const floorY = 0;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: '#05020c', opacity: 0.32 }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = floorY; catcher.receiveShadow = true; scene.add(catcher);
    const poolTex = kit.canvasTexture(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, rgba(A, 0.55)); gr.addColorStop(0.4, rgba(A, 0.18)); gr.addColorStop(1, rgba(A, 0));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), new THREE.MeshBasicMaterial({ map: poolTex.texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = floorY + 0.003; scene.add(pool);

    // giant background title: a parallax layer far behind the phone
    const BTW = portrait ? 2.95 : square ? 4.6 : 6.9;
    const bigTitle = kit.labelPlane(BTW, BTW / 4, 2048, (g, w, h) => {
      const s = fitText(g, p.title, w * 0.96, h * 0.86, 20, 800, 'round');
      const gr = g.createLinearGradient(0, h * 0.2, 0, h * 0.85);
      gr.addColorStop(0, rgba('#ffffff', 0.32)); gr.addColorStop(1, rgba(A, 0.08));
      text(g, p.title, w / 2, h * 0.54, { size: s, weight: 800, family: 'round', color: gr, align: 'center', baseline: 'middle', tracking: -s * 0.03 });
    });
    bigTitle.material.depthWrite = false;
    bigTitle.position.set(0, portrait ? 2.9 : 1.75, -2.6); scene.add(bigTitle);

    // halo: thin accent ring + bloom disc behind the phone (hook + hero)
    const halo = new THREE.Group(); scene.add(halo);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.007, 8, 180), new THREE.MeshBasicMaterial({ color: shade(A, 0.25), transparent: true, toneMapped: false, depthWrite: false }));
    const haloRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.003, 6, 180), new THREE.MeshBasicMaterial({ color: '#cfc6ff', transparent: true, toneMapped: false, depthWrite: false }));
    const bloomTex = kit.canvasTexture(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, rgba(A, 0.5)); gr.addColorStop(0.5, rgba(mixColor(A, '#8f7dff', 0.5), 0.16)); gr.addColorStop(1, rgba('#8f7dff', 0));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const bloom = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: bloomTex.texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    halo.add(bloom, haloRing, haloRing2);

    // ---------- geometry helpers ----------
    const rrShape = (w, h, r) => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    };
    const flatUV = (geo, w, h) => {
      const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / w + 0.5; uv[i * 2 + 1] = pos.getY(i) / h + 0.5; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return geo;
    };
    const plate = (w, h, r, depth, bevel) => {
      const geo = new THREE.ExtrudeGeometry(rrShape(w, h, r), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
      geo.center(); return geo;
    };

    // ---------- phone ----------
    const PW = 0.8, PH = 1.66, PD = 0.05, PB = 0.018, FZ = PD / 2 + PB; // FZ: front face z
    const phone = new THREE.Group(); scene.add(phone);
    const sideMat = kit.metal('#6c6876', 0.24);
    const backMat = new THREE.MeshPhysicalMaterial({ color: '#3d3260', sheen: 1, sheenColor: new THREE.Color(A), sheenRoughness: 0.5, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
    const body = kit.mesh(plate(PW, PH, 0.12, PD, PB), [backMat, sideMat]); phone.add(body);
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#050409', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02 });
    const bezel = kit.mesh(new THREE.ShapeGeometry(rrShape(PW + 0.02, PH + 0.02, 0.125), 12), glassMat, { cast: false }); bezel.position.z = FZ + 0.0004; phone.add(bezel);
    const SW = 0.762, SH = 1.622;
    const SPX = 600, SPY = 1280; // screen texture pixels
    const slot = { x: 40, w: 520, y0: 500, h: 112, gap: 14 };
    const slotY = (i) => slot.y0 + i * (slot.h + slot.gap);
    const px2w = SW / SPX;

    const drawSlotCard = (g, x, y, w, h, label, i, s = 1) => {
      // one feature card in "slot pixel" units scaled by s
      g.save(); g.translate(x, y); g.scale(s, s);
      g.save(); g.shadowColor = 'rgba(40,24,90,0.12)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
      fillRoundRect(g, 0, 0, w, h, 26, '#ffffff'); g.restore();
      fillRoundRect(g, 0.5, 0.5, w - 1, h - 1, 26, null, 'rgba(23,20,42,0.06)', 1);
      const ic = 70, ix = 22, iy = (h - ic) / 2;
      const tile = g.createLinearGradient(ix, iy, ix + ic, iy + ic);
      tile.addColorStop(0, shade(A, 0.12)); tile.addColorStop(1, shade(A, -0.12));
      fillRoundRect(g, ix, iy, ic, ic, 20, tile);
      drawIcon(g, iconFor(label, i), ix + ic / 2, iy + ic / 2, 38, onColor(A, '#1a1020', '#ffffff'), 3);
      const tx = ix + ic + 22, tw = w - tx - 108;
      const fs = fitText(g, label, tw, 34, 16, 800, 'round');
      text(g, label, tx, h / 2 - 6, { size: fs, weight: 800, family: 'round', color: UI.ink, baseline: 'middle' });
      // progress hairline (decorative)
      fillRoundRect(g, tx, h / 2 + 22, tw * 0.9, 7, 4, UI.line);
      fillRoundRect(g, tx, h / 2 + 22, tw * 0.9 * (0.35 + ((i * 37) % 55) / 100), 7, 4, rgba(A, 0.85));
      // toggle
      const tgx = w - 92, tgy = h / 2 - 18;
      fillRoundRect(g, tgx, tgy, 68, 36, 18, A);
      g.beginPath(); g.arc(tgx + 50, tgy + 18, 14, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      g.restore();
    };

    let peelState = new Array(N).fill(0);
    const screen = kit.canvasTexture(SPX, SPY, (g, w, h, t) => {
      g.fillStyle = UI.bg; g.fillRect(0, 0, w, h);
      if (images.image) { drawImageIn(g, images.image, 0, 0, w, h); return; }
      // status bar + island
      text(g, '9:41', 62, 62, { size: 30, weight: 800, family: 'round', color: UI.ink, baseline: 'middle' });
      fillRoundRect(g, w / 2 - 80, 36, 160, 50, 25, '#050409');
      for (let b = 0; b < 4; b++) fillRoundRect(g, 448 + b * 11, 70 - (b + 1) * 6, 7, (b + 1) * 6, 2, UI.ink);
      fillRoundRect(g, 502, 50, 48, 24, 7, null, UI.ink, 2.5); fillRoundRect(g, 506, 54, 34, 16, 4, UI.ink);
      // header
      const hs = fitText(g, p.title, 380, 52, 20, 800, 'round');
      text(g, p.title, 40, 170, { size: hs, weight: 800, family: 'round', color: UI.ink, baseline: 'middle', tracking: -1 });
      const av = g.createLinearGradient(500, 140, 560, 200); av.addColorStop(0, shade(A, 0.3)); av.addColorStop(1, '#8f7dff');
      g.beginPath(); g.arc(530, 170, 30, 0, Math.PI * 2); g.fillStyle = av; g.fill();
      // hero widget
      const hx = 40, hy = 230, hw = 520, hh = 240;
      const hg = g.createLinearGradient(hx, hy, hx + hw, hy + hh);
      hg.addColorStop(0, shade(A, 0.08)); hg.addColorStop(1, mixColor(A, '#6a3cff', 0.55));
      g.save(); g.shadowColor = rgba(A, 0.35); g.shadowBlur = 30; g.shadowOffsetY = 12; fillRoundRect(g, hx, hy, hw, hh, 34, hg); g.restore();
      g.save(); roundRect(g, hx, hy, hw, hh, 34); g.clip();
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        for (let x = 0; x <= hw; x += 8) {
          const y = hy + hh * 0.66 + Math.sin(x * 0.018 + t * 1.6 + k * 0.9) * (16 + k * 6) - k * 18;
          x === 0 ? g.moveTo(hx + x, y) : g.lineTo(hx + x, y);
        }
        g.strokeStyle = `rgba(255,255,255,${0.5 - k * 0.1})`; g.lineWidth = 4 - k * 0.6; g.stroke();
      }
      g.restore();
      lib.ring(g, hx + 92, hy + 92, 50, 0.72 + 0.1 * Math.sin(t * 0.8), '#ffffff', 12, 'rgba(255,255,255,0.25)');
      drawIcon(g, 'spark', hx + hw - 62, hy + 78, 48, '#ffffff', 4); // no number here: nobody stated one
      for (let b = 0; b < 6; b++) { const bh = 18 + ((b * 29) % 46); fillRoundRect(g, hx + hw - 200 + b * 28, hy + 150 - bh, 16, bh, 5, 'rgba(255,255,255,0.75)'); }
      // feature slots
      for (let i = 0; i < 5; i++) {
        const y = slotY(i);
        if (i < N) {
          const out = peelState[i];
          if (out > 0.001) {
            g.save(); g.setLineDash([10, 9]); fillRoundRect(g, slot.x + 2, y + 2, slot.w - 4, slot.h - 4, 26, rgba(A, 0.06), rgba(A, 0.45), 3); g.restore();
          } else drawSlotCard(g, slot.x, y, slot.w, slot.h, feats[i], i);
        } else {
          fillRoundRect(g, slot.x, y, slot.w, slot.h, 26, 'rgba(23,20,42,0.035)');
          fillRoundRect(g, slot.x + 22, y + 22, 68, 68, 20, 'rgba(23,20,42,0.05)');
          fillRoundRect(g, slot.x + 112, y + 36, 230 - i * 20, 16, 8, 'rgba(23,20,42,0.06)');
          fillRoundRect(g, slot.x + 112, y + 64, 150, 12, 6, 'rgba(23,20,42,0.045)');
        }
      }
      // tab bar
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(0, 1146, w, h - 1146);
      g.fillStyle = UI.line; g.fillRect(0, 1146, w, 2);
      ['check', 'chart', 'users', 'spark'].forEach((k, i) => drawIcon(g, k, 75 + i * 150, 1196, 40, i === 0 ? A : '#a9a4bf', 3));
      fillRoundRect(g, w / 2 - 90, h - 26, 180, 9, 5, UI.ink);
    });
    const scr = new THREE.Mesh(flatUV(new THREE.ShapeGeometry(rrShape(SW, SH, 0.1), 12), SW, SH), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
    scr.position.z = FZ + 0.0012; phone.add(scr);
    // glass sheen over the screen (static diagonal highlight)
    const sheenTex = kit.canvasTexture(128, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h * 0.7);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.16)'); gr.addColorStop(0.62, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const sheen = new THREE.Mesh(flatUV(new THREE.ShapeGeometry(rrShape(SW, SH, 0.1), 12), SW, SH), new THREE.MeshBasicMaterial({ map: sheenTex.texture, transparent: true, depthWrite: false, toneMapped: false }));
    sheen.position.z = FZ + 0.002; phone.add(sheen);
    // camera bump + lenses on the back
    const bump = kit.mesh(plate(0.34, 0.34, 0.09, 0.012, 0.008), [new THREE.MeshPhysicalMaterial({ color: '#3a3352', roughness: 0.18, clearcoat: 1 }), sideMat]);
    bump.position.set(0.17, 0.56, -FZ - 0.012); phone.add(bump);
    const lensGeo = new THREE.CylinderGeometry(0.058, 0.062, 0.03, 32), ringGeo = new THREE.TorusGeometry(0.062, 0.008, 8, 32);
    const lensMat = new THREE.MeshPhysicalMaterial({ color: '#07060c', roughness: 0.05, clearcoat: 1, metalness: 0.4 });
    [[0.09, 0.64], [0.09, 0.48], [0.25, 0.56]].forEach(([x, y]) => {
      const l = kit.mesh(lensGeo, lensMat); l.rotation.x = Math.PI / 2; l.position.set(x, y, -FZ - 0.03); phone.add(l);
      const r = kit.mesh(ringGeo, sideMat); r.position.set(x, y, -FZ - 0.045); phone.add(r);
    });
    // side buttons
    const btnGeo = kit.roundedBox(0.02, 0.16, 0.026, 0.009, 2);
    [[-1, 0.46, 0.12], [-1, 0.24, 0.16], [1, 0.34, 0.22]].forEach(([sx, y, len]) => {
      const b = kit.mesh(btnGeo, sideMat); b.scale.y = len / 0.16; b.position.set(sx * (PW / 2 + PB + 0.006), y, 0); phone.add(b);
    });
    const screenLight = new THREE.PointLight(A, 0, 3); screenLight.position.set(0, 0, 0.6); phone.add(screenLight);

    // ---------- feature cards (separate scene objects, posed from the phone every frame) ----------
    const CW = slot.w * px2w, CH = slot.h * px2w * (SH / SW) / (SPY / SPX); // world size of a slot card
    const cardFaceGeo = flatUV(new THREE.ShapeGeometry(rrShape(CW, CH, 26 * px2w), 10), CW, CH);
    const slabGeo = plate(CW * 0.985, CH * 0.97, 24 * px2w, 0.012, 0.006);
    const slabMat = kit.plastic('#f2eef9', { roughness: 0.4 });
    const cards = feats.map((label, i) => {
      const tex = kit.canvasTexture(1040, 224, (g) => { g.scale(2, 2); drawSlotCard(g, 0, 0, 520, 112, label, i); });
      const grp = new THREE.Group();
      const face = new THREE.Mesh(cardFaceGeo, new THREE.MeshBasicMaterial({ map: tex.texture, transparent: true, toneMapped: false }));
      face.position.z = 0.0125; grp.add(face);
      const slab = kit.mesh(slabGeo, slabMat, { cast: false }); grp.add(slab);
      grp.visible = false; scene.add(grp);
      // slot centre in phone-local space (texture y grows downward)
      const ly = SH / 2 - (slotY(i) + slot.h / 2) / SPY * SH;
      return { grp, local: new THREE.Vector3(0, ly, FZ + 0.004) };
    });

    // ---------- timing ----------
    const T = { rise: [0, 1.8], peel0: 4.1, peelGap: 0.3, peelDur: 0.95, dock0: 9.3, dockGap: 0.22, dockDur: 0.9, hero: 10.6 };
    const dockEnd = T.dock0 + (N - 1) * T.dockGap + T.dockDur;
    const peelK = (i, t) => {
      const a = seg(t, T.peel0 + i * T.peelGap, T.peel0 + i * T.peelGap + T.peelDur, ease.inOutCubic);
      const j = N - 1 - i; // dock back in reverse order
      const b = seg(t, T.dock0 + j * T.dockGap, T.dock0 + j * T.dockGap + T.dockDur, ease.inOutCubic);
      return clamp(a - b);
    };
    const orbitRx = portrait ? 0.74 : square ? 1.15 : 1.5, orbitRz = portrait ? 1.15 : square ? 1.2 : 1.4, orbitTilt = portrait ? 0.5 : 0.2, orbitScale = portrait ? 1.5 : square ? 1.6 : 1.85;
    const omega = 0.55;

    // ---------- camera ----------
    const camera = kit.makeCamera(W, H, 30);
    const heroX = portrait ? 0 : 1.12;
    const path = portrait
      ? [
        { t: 0, pos: [0.3, 1.2, 4.0], look: [0, 1.62, 0] },
        { t: 3.2, pos: [0.8, 1.6, 4.4], look: [0, 1.7, 0] },
        { t: 5.6, pos: [0, 2.25, 5.5], look: [0, 1.52, 0] },
        { t: 9.2, pos: [-0.8, 2.0, 5.3], look: [0, 1.52, 0] },
        { t: 11.4, pos: [0.15, 1.64, 4.35], look: [0, 1.58, 0] },
        { t: 14, pos: [0.05, 1.62, 4.15], look: [0, 1.58, 0] },
      ]
      : [
        { t: 0, pos: [0.3, 1.3, 5.1], look: [0, 1.42, 0] },
        { t: 3.2, pos: [1.1, 1.75, 5.3], look: [0, 1.55, 0] },
        { t: 5.6, pos: [0, 2.5, 6.9], look: [0, 1.55, 0] },
        { t: 9.2, pos: [-1.2, 2.05, 6.5], look: [0, 1.55, 0] },
        { t: 11.4, pos: [-0.3, 1.74, 4.95], look: [0.15, 1.55, 0] },
        { t: 14, pos: [-0.4, 1.7, 4.7], look: [0.15, 1.55, 0] },
      ].map((k) => ({ t: k.t, look: k.look, pos: k.pos.map((v, i) => k.look[i] + (v - k.look[i]) * reach) }));

    const tmpV = new THREE.Vector3(), tmpO = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
    const dockQ = new THREE.Quaternion(), bbQ = new THREE.Quaternion(), tiltQ = new THREE.Quaternion();
    const baseY = 1.52;

    // overlay layout
    const S = lib.safeArea(W, H);
    const titleFam = 'round';

    return {
      scene, camera,
      update(t) {
        // phone pose
        const rise = seg(t, T.rise[0], T.rise[1], ease.outCubic);
        const turn = seg(t, 4.0, 9.6, ease.inOutSine);
        const toHero = seg(t, T.hero - 0.6, T.hero + 1.2, ease.inOutCubic);
        const bob = Math.sin(t * 1.3) * 0.035 * (1 - toHero * 0.6);
        phone.position.set(lerp(0, heroX, toHero), lerp(baseY - 0.9, baseY, rise) + bob, 0);
        const ry = lerp(-1.25, -0.32, rise) + 0.35 * seg(t, 1.6, 4.0, ease.inOutSine) + turn * Math.PI * 2 + lerp(0, -0.38 - 0.03, toHero) + wobble(t, 0.3, 4) * 0.04;
        phone.rotation.set(lerp(0.22, 0.04, rise) + Math.sin(t * 0.9) * 0.02, ry, lerp(-0.08, 0.0, rise) + Math.sin(t * 0.7) * 0.015);
        phone.updateMatrixWorld(true);
        screenLight.intensity = 1.6 * rise;
        pool.position.x = phone.position.x; pool.material.opacity = 0.75 + 0.25 * Math.sin(t * 1.3);
        const bs = lerp(1.25, 1, seg(t, 0, 2.2, ease.outCubic));
        bigTitle.scale.set(bs, bs, 1);
        bigTitle.material.opacity = seg(t, 0.1, 1.2, ease.outCubic) * (1 - toHero);
        sheenTex.texture.offset.set(0, t < 6 ? lerp(0.75, -0.75, seg(t, 0.4, 1.9, ease.inOutCubic)) : lerp(0.75, -0.75, seg(t, 11.0, 12.4, ease.inOutCubic)));
        bigTitle.position.x = lerp(0, -0.6, toHero);

        kit.cameraPath(camera, path, t);
        camera.updateMatrixWorld(true);
        // halo sits behind the phone, always facing the lens
        const hIn = seg(t, 0.2, 1.6, ease.outCubic) * (1 - seg(t, 3.6, 4.6, ease.inOutSine)), hHero = seg(t, T.hero - 0.2, T.hero + 1.2, ease.outCubic);
        const hk = Math.max(hIn, hHero);
        halo.visible = hk > 0.001;
        tmpV.set(0, 0, -0.75).applyQuaternion(camera.quaternion);
        halo.position.copy(phone.position).add(tmpV);
        halo.quaternion.copy(camera.quaternion);
        const hs = lerp(0.55, 1, hk) * (portrait ? 0.92 : lerp(1.02, 0.88, hHero));
        halo.scale.set(hs, hs, hs);
        haloRing.material.opacity = 0.9 * hk; haloRing2.material.opacity = 0.45 * hk; bloom.material.opacity = hk;
        haloRing2.rotation.z = t * 0.2;

        // cards
        for (let i = 0; i < N; i++) peelState[i] = peelK(i, t);
        screen.redraw(t);
        bbQ.copy(camera.quaternion);
        tiltQ.setFromAxisAngle(tmpV.set(1, 0, 0), orbitTilt);
        dockQ.copy(phone.quaternion);
        fwd.set(0, 0, 1).applyQuaternion(phone.quaternion);
        cards.forEach((c, i) => {
          const k = peelState[i];
          c.grp.visible = k > 0.002;
          if (!c.grp.visible) return;
          const a = -Math.PI / 2 + 0.55 + (i * Math.PI * 2) / N + omega * (t - T.peel0);
          tmpO.set(Math.cos(a) * orbitRx, 0, Math.sin(a) * orbitRz).applyQuaternion(tiltQ);
          tmpO.x += phone.position.x; tmpO.y += phone.position.y + (portrait ? 0.05 : 0.02); tmpO.z += phone.position.z;
          tmpV.copy(c.local).applyMatrix4(phone.matrixWorld);
          c.grp.position.lerpVectors(tmpV, tmpO, k);
          up.copy(fwd).multiplyScalar(Math.sin(Math.PI * k) * 0.55);
          c.grp.position.add(up);
          c.grp.quaternion.slerpQuaternions(dockQ, bbQ, ease.inOutSine(k));
          const sc = lerp(1, orbitScale, k) * (1 + 0.05 * Math.sin(Math.PI * k));
          c.grp.scale.set(sc, sc, sc);
        });
      },
      draw(g, t) {
        const heroK = seg(t, T.hero + 0.2, T.hero + 1.1, ease.outCubic);
        // hook: kicker + title lock-up while the phone rises
        const hook = window01(t, 1.0, 3.7, 0.6, 0.5);
        if (hook > 0 && String(p.kicker).trim()) {
          const y = portrait ? S.y + S.h - 30 : H * 0.9, ks = portrait ? 36 : 30;
          const kw = kicker(g, W / 2, y, ks, 'center', W * 0.62, '#ffffff', hook, 10);
          const lw = lerp(0, portrait ? 90 : 140, seg(t, 1.1, 1.9, ease.outCubic)), gap = Math.min(kw, W * 0.7) / 2 + 30;
          g.save(); g.globalAlpha = hook; g.fillStyle = A;
          g.fillRect(W / 2 - gap - lw, y - 2, lw, 4); g.fillRect(W / 2 + gap, y - 2, lw, 4);
          g.restore();
        }
        // orbit phase: tagline + feature counter dots
        const mid = window01(t, T.peel0 + 0.2, T.dock0 + 0.4, 0.6, 0.5);
        if (mid > 0) {
          const y = portrait ? S.y + S.h - 40 : H * 0.9;
          const para = fitParagraph(g, p.tagline, portrait ? W * 0.84 : W * 0.6, portrait ? 130 : 70, portrait ? 52 : 44, 18, 700, titleFam, 1.2, 2);
          g.save(); g.globalAlpha = mid; g.translate(0, (1 - mid) * 20);
          para.lines.forEach((ln, i) => text(g, ln, W / 2, y - (para.lines.length - 1 - i) * para.lineHeight, { size: para.size, weight: 700, family: titleFam, color: '#f5f3fa', align: 'center', baseline: 'middle', shadow: { color: 'rgba(0,0,0,0.4)', blur: 24, y: 4 } }));
          const dy = y - (para.lines.length - 1) * para.lineHeight - para.size - 26;
          for (let i = 0; i < N; i++) {
            const on = seg(t, T.peel0 + i * T.peelGap + 0.4, T.peel0 + i * T.peelGap + 0.7);
            const dw = lerp(14, 40, on), dx = W / 2 + (i - (N - 1) / 2) * 54;
            fillRoundRect(g, dx - dw / 2, dy - 7, dw, 14, 7, on > 0.5 ? A : 'rgba(255,255,255,0.28)');
          }
          g.restore();
        }
        // hero end card
        if (heroK > 0) {
          g.save(); g.globalAlpha = heroK;
          if (portrait) {
            // top title block
            const y0 = S.y + 10;
            kicker(g, W / 2, y0 + 20, 32, 'center', W * 0.8, A, 1, 8);
            const sz = fitText(g, p.title, W * 0.84, 132, 28, 800, titleFam);
            g.save(); g.translate(0, (1 - heroK) * 30);
            text(g, p.title, W / 2, y0 + 60 + sz * 0.5, { size: sz, weight: 800, family: titleFam, color: '#ffffff', align: 'center', baseline: 'middle', tracking: -sz * 0.025, shadow: { color: 'rgba(0,0,0,0.35)', blur: 30, y: 8 } });
            const para = fitParagraph(g, p.tagline, W * 0.8, 130, 50, 20, 600, titleFam, 1.22, 2);
            para.lines.forEach((ln, i) => text(g, ln, W / 2, y0 + 80 + sz + para.lineHeight * (i + 0.5), { size: para.size, weight: 600, family: titleFam, color: 'rgba(245,243,250,0.82)', align: 'center', baseline: 'middle' }));
            g.restore();
            drawCta(g, W / 2, S.y + S.h - 30, 46, seg(t, T.hero + 0.6, T.hero + 1.3, ease.outBack), 'center');
          } else {
            const x0 = W * 0.075, colW = W * 0.43;
            const sz = fitText(g, p.title, colW, 150, 30, 800, titleFam);
            const para = fitParagraph(g, p.tagline, colW * 0.92, 140, 46, 20, 600, titleFam, 1.25, 3);
            const blockH = 46 + sz * 1.0 + 24 + para.lines.length * para.lineHeight + 56 + 96;
            let y = H * 0.5 - blockH / 2;
            kicker(g, x0, y + 16, 28, 'left', colW, A, 1, 8);
            y += 46;
            g.save(); g.translate((1 - heroK) * -40, 0);
            text(g, p.title, x0 - sz * 0.04, y + sz * 0.5, { size: sz, weight: 800, family: titleFam, color: '#ffffff', baseline: 'middle', tracking: -sz * 0.03, shadow: { color: 'rgba(0,0,0,0.35)', blur: 30, y: 8 } });
            y += sz + 24;
            para.lines.forEach((ln, i) => text(g, ln, x0, y + para.lineHeight * (i + 0.5), { size: para.size, weight: 600, family: titleFam, color: 'rgba(245,243,250,0.82)', baseline: 'middle' }));
            y += para.lines.length * para.lineHeight + 56;
            g.restore();
            drawCta(g, x0, y + 40, 40, seg(t, T.hero + 0.6, T.hero + 1.3, ease.outBack), 'left');
          }
          g.restore();
        }
        // flash on the hook
        const flash = 1 - seg(t, 0, 0.45, ease.outQuad);
        if (flash > 0) { g.fillStyle = rgba('#0b0716', flash); g.fillRect(0, 0, W, H); }
        lib.vignette(g, W, H, 0.42, '#05020c');
        lib.grain(g, W, H, t, 0.05);
      },
    };

    // tracked uppercase kicker that never exceeds maxW (letter spacing included); returns drawn width
    function kicker(g, x, y, size, align, maxW, color, alpha, track) {
      const str = String(p.kicker || '').toUpperCase();
      if (!str.trim()) return 0;
      const extra = track * str.length;
      const sz = Math.min(size, fitText(g, str, Math.max(40, maxW - extra), size, 10, 800, titleFam));
      text(g, str, x + (align === 'center' ? track / 2 : 0), y, { size: sz, weight: 800, family: titleFam, color, align, baseline: 'middle', tracking: track, alpha });
      g.save(); g.font = font(800, sz, titleFam); const w = g.measureText(str).width + extra; g.restore();
      return w;
    }

    function drawCta(g, x, y, size, k, align) {
      if (k <= 0) return;
      const label = String(p.cta || '');
      if (!label.trim()) return;
      g.save();
      g.font = font(800, size, titleFam);
      const maxW = portrait ? W * 0.84 : W * 0.42;
      const tw = Math.min(g.measureText(label).width, maxW - size * 3.2);
      const w = tw + size * 3.2, h = size * 2.1;
      const x0 = align === 'center' ? x - w / 2 : x;
      g.translate(x0 + w / 2, y); g.scale(lerp(0.85, 1, clamp(k)), lerp(0.85, 1, clamp(k))); g.translate(-(x0 + w / 2), -y);
      g.globalAlpha *= clamp(k);
      g.save(); g.shadowColor = rgba(A, 0.55); g.shadowBlur = 40; g.shadowOffsetY = 10;
      fillRoundRect(g, x0, y - h / 2, w, h, h / 2, A); g.restore();
      const fg = onColor(A, '#1a1020', '#ffffff');
      text(g, label, x0 + size * 1.05, y + 1, { size, weight: 800, family: titleFam, color: fg, baseline: 'middle', maxW: tw });
      lib.arrow(g, x0 + w - size * 1.75, y, x0 + w - size * 0.85, y, { color: fg, width: size * 0.12, head: size * 0.4 });
      g.restore();
    }
  },
};
