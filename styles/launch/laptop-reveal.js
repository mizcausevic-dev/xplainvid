// Studio Laptop Reveal: a machined laptop opens on a turntable under soft studio light.
// Its live screen draws the product name; the camera orbits, then settles for the call-to-action line.
import { drawImageIn } from '../../engine/images.js';

export default {
  id: 'laptop-reveal',
  title: 'Studio Laptop Reveal',
  tagline: 'A machined laptop opens on a turntable; its live screen carries your product into frame.',
  tech: '3d',
  duration: 14,
  mood: 'uplift',
  palette: ['#f4f1ec', '#d6d3cf', '#1c1c20', '#3b6cff', '#5b5b66'],
  tags: ['product', 'launch', 'saas', '3d', 'hardware'],
  bestFor: ['SaaS and desktop app launches', 'Announcement teasers', 'Feature reveal intros'],
  three: { shadows: true, exposure: 1.05 },
  fields: [
    { key: 'title', label: 'Product name', type: 'text', max: 24 },
    { key: 'tagline', label: 'Tagline', type: 'text', max: 60 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 44 },
    { key: 'image', label: 'Screenshot on the screen (PNG, JPEG, WebP)', type: 'image' },
    { key: 'accent', label: 'Screen accent', type: 'color' },
  ],
  defaults: { title: 'XplainVid', tagline: 'Explainer videos, rendered from code.', cta: 'Free and open source', image: '', accent: '#3b6cff' },
  prompt: 'Make a 14-second Studio Laptop Reveal for {title}: the lid opens, the screen shows the product name, orbit once, finish on "{cta}".',
  sfx: () => [{ t: 0.8, id: 'whoosh' }, { t: 2.2, id: 'click' }, { t: 9.6, id: 'riser' }, { t: 11, id: 'ding' }],

  setup({ W, H, portrait, p, lib, safe, THREE, kit, renderer, images }) {
    const { ease, seg, lerp, text, rgba, fitText, mixColor } = lib;
    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.6);
    // Camera keys below are authored for 16:9, where the turning laptop spans about 68% of the frame's half-width.
    // On-screen size scales with H / (W * distance), so narrower frames (1:1, 9:16) pull every key back along
    // its own view direction by `reach` until the widest pose still fits inside the side margins.
    // The floor (and with it the studio fog band) grows by the same factor so the longer throw is not fogged out.
    const reach = Math.max(1, 1.41 * H / W);
    const lights = kit.studio(scene, { bg: '#f1eee9', key: 3.1, fill: 0.36, rim: 0.9, shadowSize: 4.2, floorSize: 60 * reach, keyPos: [4.5, 9, 5] });
    lights.key.shadow.radius = 4;
    // fixed vertical FOV for every aspect; narrower frames get a longer camera throw instead (see keysPath)
    const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 400);

    // turntable
    const table = kit.mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.22, 96), kit.matte('#e7e3dd', { roughness: 0.6 }));
    table.position.y = 0.11; scene.add(table);
    // turntable detailing: brushed top inset + a thin accent light ring around the rim
    const inset = kit.mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.012, 96), kit.matte('#dcd7cf', { roughness: 0.5 }), { cast: false });
    inset.position.y = 0.226; scene.add(inset);
    const rimGlow = new THREE.Mesh(new THREE.TorusGeometry(3.28, 0.014, 8, 160), kit.glow(p.accent, 1.6));
    rimGlow.rotation.x = Math.PI / 2; rimGlow.position.y = 0.2; scene.add(rimGlow);
    // soft contact shadow that rides with the laptop
    const contactTex = kit.canvasTexture(256, 256, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(20,18,16,0.5)'); gr.addColorStop(0.55, 'rgba(20,18,16,0.2)'); gr.addColorStop(1, 'rgba(20,18,16,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), new THREE.MeshBasicMaterial({ map: contactTex.texture, transparent: true, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = 0.234; scene.add(contact);
    const rig = new THREE.Group(); rig.position.y = 0.22; scene.add(rig);

    // base
    const alu = kit.metal('#c9ccd2', 0.32), dark = kit.matte('#1d1e22', { roughness: 0.6 });
    const base = kit.mesh(kit.roundedBox(3.2, 0.12, 2.2, 0.06), alu); base.position.y = 0.06; rig.add(base);
    const deck = kit.mesh(new THREE.BoxGeometry(2.9, 0.01, 1.05), dark, { cast: false }); deck.position.set(0, 0.125, -0.32); rig.add(deck);
    // instanced keycaps
    const keyGeo = kit.roundedBox(0.17, 0.03, 0.17, 0.02, 2), keys = new THREE.InstancedMesh(keyGeo, kit.matte('#2a2b30', { roughness: 0.45 }), 14 * 5);
    const mtx = new THREE.Matrix4(); let n = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { mtx.makeTranslation(-1.3 + c * 0.2, 0.14, -0.72 + r * 0.2); keys.setMatrixAt(n++, mtx); }
    keys.castShadow = true; rig.add(keys);
    const pad = kit.mesh(kit.roundedBox(1.1, 0.01, 0.6, 0.03), kit.metal('#bfc3c9', 0.18), { cast: false }); pad.position.set(0, 0.125, 0.58); rig.add(pad);

    // lid on a hinge pivot
    const hinge = new THREE.Group(); hinge.position.set(0, 0.12, -1.08); rig.add(hinge);
    const lid = kit.mesh(kit.roundedBox(3.2, 2.1, 0.08, 0.05), alu); lid.position.set(0, 1.05, 0); hinge.add(lid);
    const bezel = kit.mesh(new THREE.PlaneGeometry(3.08, 1.98), dark, { cast: false }); bezel.position.set(0, 1.05, 0.041); hinge.add(bezel);
    const screen = kit.canvasTexture(1536, 960, (g, w, h, t) => {
      const sx = w / 1920, k = (n) => n * sx;
      g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
      // flowing ribbons
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = h * 0.62 + Math.sin(x * 0.004 + t * 0.9 + i * 0.5) * k(90) + Math.sin(x * 0.011 - t * 0.6 + i) * k(30) + i * k(18);
          x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.strokeStyle = rgba(mixColor(p.accent, '#ffffff', i / 9), 0.55 - i * 0.05); g.lineWidth = k(10 - i); g.stroke();
      }
      const on = seg(t, 2.4, 3.4, ease.outCubic);
      if (images.image) { g.globalAlpha = on; drawImageIn(g, images.image, 0, 0, w, h); g.globalAlpha = 1; return; }
      g.globalAlpha = on;
      const s = fitText(g, p.title, w * 0.8, k(200), 24, 900, 'sans');
      text(g, p.title, w / 2, h * 0.38, { size: s, weight: 900, color: '#ffffff', align: 'center', baseline: 'middle', tracking: -s * 0.02 });
      text(g, p.tagline, w / 2, h * 0.38 + s * 0.75, { size: k(54), weight: 500, color: '#b8c4ff', align: 'center', baseline: 'middle', maxW: w * 0.86 });
      g.globalAlpha = 1;
    });
    const display = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.85), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
    display.position.set(0, 1.08, 0.043); hinge.add(display);
    const glowLight = new THREE.PointLight(p.accent, 0, 4); glowLight.position.set(0, 1.0, 0.8); hinge.add(glowLight);

    const keysPath = [
      { t: 0, pos: [1.2, 3.4, 8.4], look: [0, 0.6, 0] }, { t: 4, pos: [4.2, 2.4, 6.2], look: [0, 1.0, 0] },
      { t: 9, pos: [-4.6, 2.2, 6.2], look: [0, 0.95, 0] }, { t: 14, pos: [0, 2.1, 8.2], look: [0, 1.0, 0] },
    ].map((k) => ({ t: k.t, look: k.look, pos: k.pos.map((v, i) => k.look[i] + (v - k.look[i]) * reach) }));

    const pose = (t) => {
      const open = seg(t, 0.8, 2.6, ease.inOutCubic);
      hinge.rotation.x = lerp(Math.PI / 2 - 0.02, -0.28, open);
      rig.rotation.y = lerp(-0.5, 0.18, seg(t, 0, 10, ease.inOutSine)) - 0.18 * seg(t, 10, 14, ease.inOutSine);
      table.rotation.y = rig.rotation.y;
      contact.rotation.z = rig.rotation.y;
      kit.cameraPath(camera, keysPath, t);
      return open;
    };

    // CTA pill: sized per aspect, and parked just below the lowest projected point of the laptop base over the
    // whole time it is on screen (sampled once here, so it never covers the laptop and stays still).
    const CTA_T0 = 10.4;
    const ctaSize = portrait ? 46 : H < W ? 36 : 40, ctaH = ctaSize * 1.9;
    const corner = new THREE.Vector3();
    let baseBottom = 0;
    for (let s = CTA_T0; s <= 14.001; s += 0.2) {
      pose(s); rig.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) {
        corner.set(x, 0, z).applyMatrix4(rig.matrixWorld);
        baseBottom = Math.max(baseBottom, kit.project(corner, camera, W, H).y);
      }
    }
    const safeBottom = safe.y + safe.h;
    const ctaY = Math.min(Math.max(baseBottom + (portrait ? 56 : 16) + ctaH / 2, H * 0.5), safeBottom - ctaH / 2);

    return {
      scene, camera,
      update(t) {
        const open = pose(t);
        rimGlow.material.emissiveIntensity = 0.6 + 1.4 * open + 0.6 * seg(t, 10.2, 11.2, ease.outCubic);
        glowLight.intensity = 3 * open;
        screen.redraw(t);
      },
      draw(g, t) {
        // CTA lower third
        const k = seg(t, CTA_T0, 11.2, ease.outExpo);
        if (k > 0 && String(p.cta).trim()) {
          const size = ctaSize, y = ctaY;
          g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 30);
          g.font = lib.font(600, size, 'mono'); const w = Math.min(safe.w, g.measureText(p.cta).width + size * 1.6);
          lib.fillRoundRect(g, W / 2 - w / 2, y - ctaH / 2, w, ctaH, ctaH / 2, '#16171b');
          text(g, p.cta, W / 2, y, { size, weight: 600, family: 'mono', color: '#ffffff', align: 'center', baseline: 'middle', maxW: w - size * 1.6 });
          g.restore();
        }
        // tagline: opens the piece, returns larger for the held final frame
        const tk = Math.max(lib.window01(t, 0.3, 3.4, 0.6, 0.6), seg(t, 10.6, 11.6, ease.outCubic));
        if (tk > 0 && String(p.tagline).trim()) {
          const fin = seg(t, 10.6, 11.6, ease.outCubic);
          const maxS = portrait ? lerp(52, 66, fin) : lerp(46, 52, fin);
          const para = lib.fitParagraph(g, p.tagline, W * (portrait ? 0.84 : 0.7), portrait ? 220 : 130, maxS, 22, 800, 'sans', 1.15, portrait ? 3 : 2);
          const y0 = portrait ? H * 0.13 : H * 0.1;
          g.save(); g.globalAlpha = tk; g.translate(0, (1 - tk) * -16);
          para.lines.forEach((ln, i) => text(g, ln, W / 2, y0 + i * para.lineHeight, { size: para.size, weight: 800, color: '#1c1c20', align: 'center', tracking: -para.size * 0.02 }));
          if (fin > 0) { g.fillStyle = p.accent; const lw = 90 * fin; g.fillRect(W / 2 - lw / 2, y0 + (para.lines.length - 1) * para.lineHeight + para.size * 0.55, lw, 6); }
          g.restore();
        }
      },
    };
  },
};
