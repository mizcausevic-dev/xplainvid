// Studio Laptop Reveal: a machined laptop opens on a turntable under soft studio light.
// Its live screen draws the product name; the camera orbits, then settles for the install line.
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
    { key: 'cta', label: 'Install / CTA line', type: 'text', max: 44 },
    { key: 'accent', label: 'Screen accent', type: 'color' },
  ],
  defaults: { title: 'XplainVid', tagline: 'Explainer videos, rendered from code.', cta: 'npx xplainvid studio', accent: '#3b6cff' },
  prompt: 'Make a 14-second Studio Laptop Reveal for {title}: the lid opens, the screen shows the product name, orbit once, finish on "{cta}".',
  sfx: () => [{ t: 0.8, id: 'whoosh' }, { t: 2.2, id: 'click' }, { t: 9.6, id: 'riser' }, { t: 11, id: 'ding' }],

  setup({ W, H, portrait, p, lib, THREE, kit, renderer }) {
    const { ease, seg, lerp, text, rgba, fitText, mixColor } = lib;
    const scene = new THREE.Scene();
    kit.envMap(renderer, scene, 0.6);
    kit.studio(scene, { bg: '#f1eee9', key: 2.4, fill: 0.55, rim: 0.8, shadowSize: 6, floorSize: 60 });
    const camera = kit.makeCamera(W, H, 30);

    // turntable
    const table = kit.mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.22, 96), kit.matte('#e7e3dd', { roughness: 0.6 }));
    table.position.y = 0.11; scene.add(table);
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
      g.globalAlpha = on;
      const s = fitText(g, p.title, w * 0.8, k(200), 24, 900, 'sans');
      text(g, p.title, w / 2, h * 0.38, { size: s, weight: 900, color: '#ffffff', align: 'center', baseline: 'middle', tracking: -s * 0.02 });
      text(g, p.tagline, w / 2, h * 0.38 + s * 0.75, { size: k(54), weight: 500, color: '#b8c4ff', align: 'center', baseline: 'middle', maxW: w * 0.86 });
      g.globalAlpha = 1;
    });
    const display = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.85), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
    display.position.set(0, 1.08, 0.043); hinge.add(display);
    const glowLight = new THREE.PointLight(p.accent, 0, 4); glowLight.position.set(0, 1.0, 0.8); hinge.add(glowLight);

    const keysPath = portrait
      ? [{ t: 0, pos: [0.6, 4.6, 10.5], look: [0, 0.9, 0] }, { t: 4, pos: [3.6, 3.2, 8.2], look: [0, 1.1, 0] }, { t: 9, pos: [-4.2, 2.8, 7.6], look: [0, 1.2, 0] }, { t: 14, pos: [0, 3.0, 9.6], look: [0, 1.5, 0] }]
      : [{ t: 0, pos: [1.2, 3.4, 8.4], look: [0, 0.6, 0] }, { t: 4, pos: [4.2, 2.4, 6.2], look: [0, 1.0, 0] }, { t: 9, pos: [-4.6, 2.2, 5.8], look: [0, 1.1, 0] }, { t: 14, pos: [0, 2.1, 7.4], look: [0, 1.25, 0] }];

    return {
      scene, camera,
      update(t) {
        const open = seg(t, 0.8, 2.6, ease.inOutCubic);
        hinge.rotation.x = lerp(Math.PI / 2 - 0.02, -0.28, open);
        rig.rotation.y = lerp(-0.5, 0.18, seg(t, 0, 10, ease.inOutSine)) - 0.18 * seg(t, 10, 14, ease.inOutSine);
        table.rotation.y = rig.rotation.y;
        glowLight.intensity = 3 * open;
        screen.redraw(t);
        kit.cameraPath(camera, keysPath, t);
      },
      draw(g, t) {
        // CTA lower third
        const k = seg(t, 10.4, 11.2, ease.outExpo);
        if (k > 0) {
          const y = portrait ? H * 0.86 : H * 0.88, size = portrait ? 46 : 40;
          g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 30);
          g.font = lib.font(600, size, 'mono'); const w = Math.min(W * 0.86, g.measureText(p.cta).width + 64);
          lib.fillRoundRect(g, W / 2 - w / 2, y - size * 1.05, w, size * 1.9, size * 0.95, '#16171b');
          text(g, p.cta, W / 2, y, { size, weight: 600, family: 'mono', color: '#ffffff', align: 'center', baseline: 'middle', maxW: w - 64 });
          g.restore();
        }
        const tk = lib.window01(t, 0.3, 3.4, 0.6, 0.6);
        if (tk > 0) text(g, p.tagline, W / 2, portrait ? H * 0.12 : H * 0.1, { size: portrait ? 52 : 46, weight: 700, color: '#1c1c20', align: 'center', alpha: tk, maxW: W * 0.86 });
      },
    };
  },
};
