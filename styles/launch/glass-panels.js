// Frosted Glass Panels: three translucent UI layers float in depth over an aurora. The camera starts from the side,
// where the layers read as a labelled stack, then swings to the front as they compress into one composed
// interface. Feature callouts land on the parts they describe, and the product line closes the shot.
import { drawImageIn } from '../../engine/images.js';
import { drawIcon, iconFor } from './_shared.js';

export default {
  id: 'glass-panels',
  title: 'Frosted Glass Panels',
  tagline: 'Three frosted UI layers swing from an exploded side view into one composed interface, with callouts.',
  tech: '3d',
  duration: 14,
  mood: 'calm',
  palette: ['#060a18', '#12204a', '#4fd8ff', '#9b6bff', '#ff6fb5', '#eef6ff'],
  tags: ['saas', 'dashboard', 'ui', 'glass', 'layers', 'product', '3d', 'architecture'],
  bestFor: ['SaaS product tours', 'Explaining a layered architecture', 'Dashboard and UI launches'],
  poster: 12.8,
  three: { shadows: false, exposure: 1.0 },
  fields: [
    { key: 'title', label: 'Product name', type: 'text', max: 24 },
    { key: 'tagline', label: 'Tagline', type: 'text', max: 64 },
    { key: 'layers', label: 'Layer names (back to front)', type: 'list', max: 3, maxLen: 16 },
    { key: 'callouts', label: 'Feature callouts', type: 'list', max: 4, maxLen: 40 },
    { key: 'cta', label: 'Call to action', type: 'text', max: 34 },
    { key: 'image', label: 'Screenshot on the back panel', type: 'image' },
    { key: 'accent', label: 'Accent', type: 'color' },
  ],
  defaults: {
    title: 'Paneflow',
    tagline: 'Every layer of your operations, in one clear view.',
    layers: ['Data', 'Workflows', 'Insights'],
    callouts: ['Live sync from 40+ sources', 'Drag-and-drop automations', 'Weekly briefs written for you', 'One workspace for every team'],
    cta: 'Start a free workspace',
    image: '', accent: '#4fd8ff',
  },
  prompt: 'Make a 14-second Frosted Glass Panels video for {title}: show the layers {layers} exploded from the side, swing to the front as they align, call out {callouts}, and end on "{tagline}" with "{cta}".',
  sfx: (p) => {
    const cues = [{ t: 0.1, id: 'swell' }, { t: 0.35, id: 'whoosh' }, { t: 1.7, id: 'pop' }, { t: 2.5, id: 'pop' }, { t: 3.3, id: 'pop' }, { t: 4.7, id: 'riser' }, { t: 6.9, id: 'thud' }];
    (p.callouts || []).forEach((_, i) => cues.push({ t: 7.3 + i * 0.85, id: 'click' }));
    cues.push({ t: 11.2, id: 'ding' });
    return cues;
  },

  setup({ W, H, portrait, p, lib, THREE, kit, renderer, images }) {
    const { ease, seg, clamp, lerp, text, rgba, mixColor, shade, fitText, fitParagraph, font, fillRoundRect, roundRect, window01, wobble, onColor } = lib;
    const A = p.accent, V = '#9b6bff', P = '#ff6fb5', INK = '#eef6ff';
    const FAM = 'grotesk';
    const layers = [0, 1, 2].map((i) => String((p.layers || [])[i] ?? '').trim());
    const calls = (p.callouts || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
    const S = lib.safeArea(W, H);
    // square-ish frames keep the landscape panel layout but need a longer camera throw (on-screen width scales
    // with H / (W * distance)) and stack their callouts above/below the panels like portrait does
    const square = !portrait && H / W > 0.8;
    const reach = portrait ? 1 : Math.max(1, 1.42 * H / W);

    // ---------- scene ----------
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060a18');
    kit.envMap(renderer, scene, 0.9);
    const hemi = new THREE.HemisphereLight('#cfe6ff', '#1a1030', 0.6); scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(4, 6, 8); scene.add(key);
    const rim = new THREE.DirectionalLight(mixColor(A, '#ffffff', 0.3), 2.0); rim.position.set(-6, 3, -4); scene.add(rim);

    // aurora dome (opaque, so the frosted glass refracts and blurs it)
    const dome = kit.canvasTexture(1024, 512, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0a1230'); bg.addColorStop(0.55, '#070c20'); bg.addColorStop(1, '#04060f');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const blob = (x, y, r, c, a) => {
        for (const ox of [-w, 0, w]) { const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, r); gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      };
      // u = 0.75 faces -z (behind the panels); the side-view camera looks toward u ~ 0.9-1.0
      blob(w * 0.7, h * 0.4, w * 0.09, A, 0.5); blob(w * 0.79, h * 0.52, w * 0.1, V, 0.55); blob(w * 0.74, h * 0.62, w * 0.07, P, 0.4);
      blob(w * 0.93, h * 0.44, w * 0.1, V, 0.45); blob(w * 1.0, h * 0.58, w * 0.08, A, 0.35); blob(w * 0.86, h * 0.66, w * 0.07, P, 0.3);
      blob(w * 0.3, h * 0.5, w * 0.2, '#1c2f7a', 0.5);
      // faint star dust
      const r = lib.rng(7);
      for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(220,235,255,${r.range(0.05, 0.35)})`; g.fillRect(r() * w, r() * h * 0.8, 1.5, 1.5); }
    });
    dome.texture.colorSpace = THREE.SRGBColorSpace;
    const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(40 * reach, 48, 24), new THREE.MeshBasicMaterial({ map: dome.texture, side: THREE.BackSide, toneMapped: false }));
    scene.add(domeMesh);
    // glowing orbs behind the back layer: seen only through the frosting
    const ui = new THREE.Group(); scene.add(ui);
    const orbDefs = portrait
      ? [[A, 0.42, [0.55, 0.95, -0.9]], [V, 0.52, [-0.45, 0.05, -1.0]], [P, 0.32, [0.42, -0.85, -0.8]]]
      : [[A, 0.42, [1.05, 0.42, -0.9]], [V, 0.55, [-0.55, 0.1, -1.0]], [P, 0.32, [0.38, -0.6, -0.8]]];
    const orbs = orbDefs.map(([c, r, pos]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ color: mixColor(c, '#ffffff', 0.08), toneMapped: false }));
      m.userData.base = pos; ui.add(m); return m;
    });

    // ---------- helpers ----------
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
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
    };

    // ---------- layout (world units, front view) ----------
    const L = portrait
      ? [{ w: 2.6, h: 3.6, x: 0, y: 0.1 }, { w: 1.7, h: 1.5, x: -0.62, y: -0.98 }, { w: 1.6, h: 1.02, x: 0.74, y: 0.86 }]
      : [{ w: 4.2, h: 2.6, x: 0, y: 0 }, { w: 1.45, h: 1.9, x: -1.56, y: -0.26 }, { w: 1.78, h: 1.06, x: 1.46, y: -0.84 }];
    const PPU = portrait ? 300 : 260; // texture pixels per world unit
    const TH = 0.07; // glass thickness

    const glassMat = (tint) => new THREE.MeshPhysicalMaterial({
      color: '#ffffff', metalness: 0, roughness: 0.42, transmission: 1, thickness: 0.6, ior: 1.32,
      attenuationColor: new THREE.Color(mixColor(tint, '#ffffff', 0.55)), attenuationDistance: 1.6,
      clearcoat: 1, clearcoatRoughness: 0.18, specularIntensity: 1, envMapIntensity: 1.2,
    });

    // ---------- panel painters ----------
    const chartPts = Array.from({ length: 13 }, (_, i) => 0.25 + 0.55 * (i / 12) + 0.12 * Math.sin(i * 1.3) + 0.06 * Math.sin(i * 2.9 + 1));
    const chrome = (g, w, h, r, label, idx, t) => {
      // border + inner glow, shared by all layers
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.03)'); gr.addColorStop(1, 'rgba(255,255,255,0.08)');
      fillRoundRect(g, 0, 0, w, h, r, gr);
      fillRoundRect(g, 2, 2, w - 4, h - 4, r - 2, null, 'rgba(255,255,255,0.45)', 3);
      if (label) {
        const ls = 26 * (w / 600 > 1 ? 1.15 : 1);
        g.font = font(700, ls, FAM);
        const tw = Math.min(g.measureText(label.toUpperCase()).width + ls * 0.12 * label.length, w * 0.5);
        const px = 22, cx = w - px - tw - 28 - 18;
        fillRoundRect(g, cx, 18, tw + 46, ls + 22, (ls + 22) / 2, rgba(A, 0.18), rgba(A, 0.7), 2);
        g.beginPath(); g.arc(cx + 18, 18 + (ls + 22) / 2, 6, 0, Math.PI * 2); g.fillStyle = A; g.fill();
        text(g, label.toUpperCase(), cx + 32, 18 + (ls + 22) / 2 + 1, { size: ls, weight: 700, family: FAM, color: INK, baseline: 'middle', tracking: ls * 0.12, maxW: tw });
      }
    };
    const paintBack = (g, w, h, t) => {
      const r = 46;
      chrome(g, w, h, r, layers[0], 0, t);
      // top bar: product name
      const ts = fitText(g, p.title, w * 0.42, portrait ? 64 : 56, 16, 700, FAM);
      g.beginPath(); g.arc(46, 52, 18, 0, Math.PI * 2); g.fillStyle = A; g.fill();
      text(g, p.title, 80, 54, { size: ts, weight: 700, family: FAM, color: INK, baseline: 'middle', tracking: -0.5 });
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(24, 100, w - 48, 2);
      if (images.image) { g.save(); g.globalAlpha = seg(t, 0.6, 1.8, ease.outCubic); drawImageIn(g, images.image, 24, 120, w - 48, h - 144, { radius: 26 }); g.restore(); return; }
      // chart
      const cx0 = portrait ? 40 : 110, cx1 = w - 40, cy0 = portrait ? 150 : 150, cy1 = portrait ? h * 0.46 : h * 0.66;
      if (!portrait) for (let i = 0; i < 5; i++) { g.globalAlpha = 0.5; drawIcon(g, ['layers', 'chart', 'users', 'clock', 'spark'][i], 55, 160 + i * 74, 34, i === 1 ? A : '#9fb3d9', 3); g.globalAlpha = 1; }
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2;
      for (let k = 0; k <= 4; k++) { const y = lerp(cy0, cy1, k / 4); g.beginPath(); g.moveTo(cx0, y); g.lineTo(cx1, y); g.stroke(); }
      const draw = seg(t, 0.6, 3.2, ease.inOutCubic), live = Math.sin(t * 1.4) * 0.03;
      const pts = chartPts.map((v, i) => [lerp(cx0, cx1, i / (chartPts.length - 1)), lerp(cy1, cy0, clamp(v + live * Math.sin(i))) ]);
      const sm = lib.smoothPath(pts, 8), n = Math.max(2, Math.round(sm.length * draw));
      if (draw > 0) {
        g.save(); g.beginPath(); g.moveTo(sm[0][0], cy1); for (let i = 0; i < n; i++) g.lineTo(sm[i][0], sm[i][1]); g.lineTo(sm[n - 1][0], cy1); g.closePath();
        const ag = g.createLinearGradient(0, cy0, 0, cy1); ag.addColorStop(0, rgba(A, 0.45)); ag.addColorStop(1, rgba(A, 0)); g.fillStyle = ag; g.fill(); g.restore();
        lib.polyline(g, sm.slice(0, n), 1, { color: A, width: 6 });
        const hp = sm[n - 1]; g.beginPath(); g.arc(hp[0], hp[1], 11, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      }
      // KPI chips
      const ky = portrait ? h * 0.52 : h * 0.73, kh = portrait ? 120 : 110;
      const kw = portrait ? (w - 80 - 32) / 3 : (w - cx0 - 40 - 32) / 3;
      for (let i = 0; i < 3; i++) {
        const x = (portrait ? 40 : cx0) + i * (kw + 16);
        fillRoundRect(g, x, ky, kw, kh, 22, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.16)', 2);
        fillRoundRect(g, x + 22, ky + kh * 0.28, (kw - 44) * [0.62, 0.78, 0.5][i], 26, 8, i === 0 ? A : 'rgba(255,255,255,0.6)'); // shapes, not figures: nobody stated any
        fillRoundRect(g, x + 22, ky + kh - 26, (kw - 44) * (0.4 + 0.2 * i), 8, 4, 'rgba(255,255,255,0.18)');
      }
      if (portrait) {
        // extra rows to fill the tall canvas
        for (let i = 0; i < 4; i++) {
          const y = h * 0.62 + i * 96;
          fillRoundRect(g, 40, y, w - 80, 76, 18, 'rgba(255,255,255,0.05)');
          fillRoundRect(g, 64, y + 22, 32, 32, 9, rgba(i % 2 ? V : A, 0.8));
          fillRoundRect(g, 116, y + 24, (w - 200) * (0.6 - i * 0.08), 12, 6, 'rgba(255,255,255,0.28)');
          fillRoundRect(g, 116, y + 46, (w - 200) * 0.35, 10, 5, 'rgba(255,255,255,0.14)');
        }
      }
    };
    const paintMid = (g, w, h, t) => {
      chrome(g, w, h, 40, layers[1], 1, t);
      const rows = 4, y0 = 110, rh = (h - y0 - 30) / rows;
      for (let i = 0; i < rows; i++) {
        const y = y0 + i * rh, on = seg(t, 2.0 + i * 0.5, 2.4 + i * 0.5, ease.outBack) * (i < 3 ? 1 : 0.4);
        fillRoundRect(g, 24, y + 8, w - 48, rh - 16, 20, i === 1 ? rgba(A, 0.12) : 'rgba(255,255,255,0.06)', i === 1 ? rgba(A, 0.5) : null, 2);
        const ic = Math.min(56, rh - 40);
        fillRoundRect(g, 44, y + rh / 2 - ic / 2, ic, ic, 14, rgba([A, V, P, A][i], 0.85));
        drawIcon(g, ['layers', 'bolt', 'chat', 'clock'][i], 44 + ic / 2, y + rh / 2, ic * 0.58, '#0a0f22', 3);
        const bx = 44 + ic + 22, bw = w - bx - 120;
        fillRoundRect(g, bx, y + rh / 2 - 18, bw * (0.85 - i * 0.12), 13, 6, 'rgba(255,255,255,0.5)');
        fillRoundRect(g, bx, y + rh / 2 + 8, bw * 0.5, 10, 5, 'rgba(255,255,255,0.2)');
        // animated check
        const cx = w - 70, cy = y + rh / 2;
        g.beginPath(); g.arc(cx, cy, 20, 0, Math.PI * 2); g.fillStyle = on > 0.5 ? A : 'rgba(255,255,255,0.12)'; g.fill();
        if (on > 0) { g.save(); g.globalAlpha = clamp(on); drawIcon(g, 'check', cx, cy, 34, '#0a0f22', 3.5); g.restore(); }
      }
    };
    const paintFront = (g, w, h, t) => {
      chrome(g, w, h, 40, layers[2], 2, t);
      const cy = h * 0.58, rr = Math.min(h * 0.27, w * 0.17), cx = 40 + rr + 10;
      const k = 0.15 + 0.72 * seg(t, 2.4, 4.0, ease.outCubic) + 0.02 * Math.sin(t * 2);
      lib.ring(g, cx, cy, rr, 1, 'rgba(255,255,255,0.12)', 22);
      lib.ring(g, cx, cy, rr, k, A, 22);
      lib.ring(g, cx, cy, rr - 30, k * 0.62, V, 12, 'rgba(255,255,255,0.06)');
      drawIcon(g, 'check', cx, cy, rr * 0.62, INK, 4);
      // bars
      const bx = cx + rr + 50, bw = w - bx - 40, n = 7;
      for (let i = 0; i < n; i++) {
        const v = (0.3 + 0.6 * Math.abs(Math.sin(i * 1.7 + 0.4))) * seg(t, 2.8 + i * 0.08, 3.6 + i * 0.08, ease.outBack);
        const bh = (h * 0.5) * v, x = bx + i * (bw / n);
        fillRoundRect(g, x, cy + h * 0.22 - bh, bw / n - 14, bh, 8, i === n - 2 ? A : 'rgba(255,255,255,0.3)');
      }
    };

    // ---------- panels ----------
    const painters = [paintBack, paintMid, paintFront];
    const panels = L.map((d, i) => {
      const grp = new THREE.Group(); ui.add(grp);
      const geo = new THREE.ExtrudeGeometry(rrShape(d.w, d.h, 0.16), { depth: TH - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 });
      geo.center();
      const glassMesh = new THREE.Mesh(geo, glassMat([A, V, P][i])); grp.add(glassMesh);
      const pw = Math.round(d.w * PPU), ph = Math.round(d.h * PPU);
      const tex = kit.canvasTexture(pw, ph, (g, w, h, t) => painters[i](g, w, h, t));
      // two copies of the same UI: an alpha-tested opaque one (lands in the transmission buffer, so layers in
      // front blur it like real frosted glass) and a blended one on top for clean anti-aliased edges.
      const faceGeo = flatUV(new THREE.ShapeGeometry(rrShape(d.w, d.h, 0.16), 10), d.w, d.h);
      const faceA = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex.texture, alphaTest: 0.5, toneMapped: false }));
      faceA.position.z = TH / 2 + 0.004; grp.add(faceA);
      const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex.texture, transparent: true, depthWrite: false, toneMapped: false }));
      face.position.z = TH / 2 + 0.006; grp.add(face);
      return { grp, d, tex, face };
    });

    // callout anchors in panel-local units (fractions of the panel, origin at panel centre)
    const anchorDefs = square
      ? [{ panel: 0, u: 0.38, v: 0.28, side: 'top', slot: 1 }, { panel: 1, u: 0.0, v: -0.08, side: 'bottom', slot: 0 }, { panel: 2, u: 0.2, v: -0.05, side: 'bottom', slot: 1 }, { panel: 0, u: -0.3, v: 0.4, side: 'top', slot: 0 }]
      : portrait
      ? [{ panel: 0, u: -0.2, v: 0.3, side: 'top', slot: 0 }, { panel: 1, u: -0.05, v: -0.1, side: 'bottom', slot: 0 }, { panel: 2, u: 0.26, v: 0.3, side: 'top', slot: 1 }, { panel: 0, u: 0.32, v: -0.45, side: 'bottom', slot: 1 }]
      : [{ panel: 0, u: 0.38, v: 0.28, side: 'right' }, { panel: 1, u: 0.0, v: -0.08, side: 'left' }, { panel: 2, u: 0.2, v: -0.05, side: 'right' }, { panel: 0, u: -0.3, v: 0.4, side: 'left' }];

    // ---------- camera choreography ----------
    const camera = kit.makeCamera(W, H, 30);
    const R0 = portrait ? 10.2 : 9.0 * reach, RF = portrait ? 8.4 : 9.2 * reach, lookY = portrait ? 0.22 : 0.16;
    const SIDE = portrait ? { ang0: 0.8, ang1: 0.58, h: 4.4, look: [0.25, 1.55, -0.6] } : { ang0: 1.25, ang1: 1.02, h: 1.5, look: [0, -0.5, -0.55] };
    const T = { swing: [4.5, 7.0], call0: 7.2, callGap: 0.85, callOut: 10.7, hero: 11.0 };
    const tmp = new THREE.Vector3();
    const SP0 = portrait ? 2.1 : 1.75;
    const spreadAt = (t) => lerp(SP0, 0.5, seg(t, T.swing[0], T.swing[1], ease.inOutCubic)) + 0.35 * seg(t, T.hero, T.hero + 2.2, ease.inOutCubic);

    const st = { spread: 1.75, angle: 1.0 };
    const proj = (pt) => kit.project(pt, camera, W, H);

    return {
      scene, camera,
      update(t) {
        const swing = seg(t, T.swing[0], T.swing[1], ease.inOutCubic);
        const intro = seg(t, 0, 4.5, ease.outSine);
        const hero = seg(t, T.hero, T.hero + 2.2, ease.inOutCubic);
        st.spread = spreadAt(t);
        const ang = lerp(lerp(SIDE.ang0, SIDE.ang1, intro), 0, swing);
        const rad = lerp(lerp(R0 + 1.4 * reach, R0, seg(t, 0, 2.2, ease.outCubic)), RF, swing) - hero * 0.3 * reach;
        const hgt = lerp(SIDE.h, 0.25, swing) + wobble(t, 0.25, 3) * 0.06;
        // hero: the landscape/square camera drops a little so the composed group rises clear of the CTA pill
        const lx = lerp(SIDE.look[0], 0, swing), ly = lerp(SIDE.look[1], lookY, swing) - (portrait ? 0 : 0.15 * reach * hero), lz = lerp(SIDE.look[2], 0, swing);
        camera.position.set(lx + Math.sin(ang) * rad, ly + hgt, lz + Math.cos(ang) * rad);
        camera.lookAt(lx, ly, lz);
        // hero: the composed interface tilts into a gentle three-quarter view
        ui.rotation.set(hero * 0.05, -hero * (portrait ? 0.16 : 0.2), 0);
        ui.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        panels.forEach((pn, i) => {
          const fly = seg(t, i * 0.22, 0.95 + i * 0.22, ease.outCubic);
          const z = (i - 1) * st.spread;
          pn.grp.position.set(pn.d.x, pn.d.y + (1 - fly) * -1.2 + Math.sin(t * 0.9 + i * 1.7) * 0.03 * (1 - swing * 0.7), z - (1 - fly) * 5);
          const s = lerp(0.8, 1, fly); pn.grp.scale.set(s, s, s);
          pn.grp.rotation.set(0, (1 - fly) * 0.5, 0);
          pn.grp.visible = fly > 0.001;
          pn.tex.redraw(t);
        });
        const orbK = seg(t, T.swing[0] + 0.8, T.swing[1] + 0.4, ease.outCubic);
        orbs.forEach((o, i) => {
          const b = o.userData.base;
          o.visible = orbK > 0.01;
          o.position.set(b[0] + Math.sin(t * 0.4 + i * 2) * 0.15, b[1] + Math.cos(t * 0.33 + i) * 0.12, b[2] - st.spread);
          o.scale.setScalar(Math.max(0.01, orbK));
        });
      },
      draw(g, t) {
        const swing = seg(t, T.swing[0], T.swing[1], ease.inOutCubic);
        // --- side-view layer labels: a numbered stack diagram ---
        const labK = (1 - seg(t, T.swing[0] + 0.1, T.swing[0] + 1.0, ease.inCubic));
        if (labK > 0) {
          const placed = [];
          panels.forEach((pn, i) => {
            if (!layers[i]) return;
            const k = seg(t, 1.5 + i * 0.8, 2.0 + i * 0.8, ease.outBack) * labK;
            if (k <= 0) return;
            pn.grp.updateMatrixWorld(true);
            const a = proj(tmp.set(-pn.d.w / 2 + 0.2, pn.d.h / 2, 0).applyMatrix4(pn.grp.matrixWorld));
            const lift = portrait ? 120 : 100;
            let ly = Math.max(portrait ? S.y + 170 : 62, a.y - lift * clamp(k));
            g.save(); g.globalAlpha = clamp(k);
            const num = `0${i + 1}`, ls = portrait ? 34 : 30;
            g.font = font(700, ls, FAM);
            const lw = Math.min(g.measureText(layers[i].toUpperCase()).width + ls * 0.1 * layers[i].length, portrait ? W * 0.34 : W * 0.22);
            const bw = lw + ls * 2.9, bh = ls * 1.8;
            const bx = clamp(a.x - 24, 16, W - bw - 16);
            // never collide with a chip placed earlier: push this one up
            for (let pass = 0; pass < 3; pass++) for (const b of placed) {
              if (bx < b.x + b.w + 8 && bx + bw + 8 > b.x && ly - bh / 2 < b.y + b.h / 2 + 8 && ly + bh / 2 + 8 > b.y - b.h / 2) ly = b.y - b.h - 12;
            }
            placed.push({ x: bx, y: ly, w: bw, h: bh });
            // explicit dash segments (setLineDash rasterizes slightly differently depending on prior canvas use)
            g.strokeStyle = rgba(INK, 0.7); g.lineWidth = 2; g.beginPath();
            { const y0 = a.y, y1 = ly + bh / 2, dir = Math.sign(y1 - y0) || 1, len = Math.abs(y1 - y0);
              for (let d = 0; d < len; d += 12) { g.moveTo(a.x, y0 + dir * d); g.lineTo(a.x, y0 + dir * Math.min(d + 6, len)); } }
            g.stroke();
            lib.circle(g, a.x, a.y, 7, A);
            g.translate(0, (1 - clamp(k)) * 16);
            fillRoundRect(g, bx, ly - bh / 2, bw, bh, bh / 2, 'rgba(8,14,36,0.72)', rgba(A, 0.65), 2);
            text(g, num, bx + ls * 0.75, ly + 1, { size: ls * 0.8, weight: 700, family: 'mono', color: A, baseline: 'middle' });
            text(g, layers[i].toUpperCase(), bx + ls * 2.15, ly + 1, { size: ls, weight: 700, family: FAM, color: INK, baseline: 'middle', tracking: ls * 0.1, maxW: Math.max(20, lw - ls * 0.1 * layers[i].length) });
            g.restore();
          });
        }
        // --- hook title (top-left) during the side view ---
        const hk = window01(t, 0.5, T.swing[0] + 0.6, 0.7, 0.6);
        if (hk > 0) {
          const x = portrait ? W / 2 : S.x, y = portrait ? S.y + 30 : S.y + 20, align = portrait ? 'center' : 'left';
          const sz = fitText(g, p.title, portrait ? W * 0.84 : W * 0.5, portrait ? 110 : 96, 24, 700, FAM);
          g.save(); g.globalAlpha = hk; g.translate((1 - hk) * (portrait ? 0 : -30), 0);
          text(g, p.title, x, y + sz * 0.8, { size: sz, weight: 700, family: FAM, color: INK, align, tracking: -sz * 0.03 });
          g.fillStyle = A; g.fillRect(portrait ? W / 2 - 40 : x, y + sz * 1.08, 80 * hk, 5);
          g.restore();
        }
        // --- front-view callouts ---
        const cOut = 1 - seg(t, T.callOut, T.callOut + 0.5, ease.inCubic);
        if (swing > 0.98 && cOut > 0) {
          calls.forEach((label, i) => {
            const k = seg(t, T.call0 + i * T.callGap, T.call0 + i * T.callGap + 0.5, ease.outCubic) * cOut;
            if (k <= 0) return;
            const ad = anchorDefs[i], pn = panels[ad.panel];
            pn.grp.updateMatrixWorld(true);
            const a = proj(tmp.set(ad.u * pn.d.w, ad.v * pn.d.h, TH / 2 + 0.01).applyMatrix4(pn.grp.matrixWorld));
            drawCallout(g, i, label, a, ad.side, k, t);
          });
        }
        // --- hero end card ---
        const hk2 = seg(t, T.hero + 0.2, T.hero + 1.1, ease.outCubic);
        if (hk2 > 0) {
          g.save(); g.globalAlpha = hk2;
          const topY = portrait ? S.y + 20 : H * 0.06;
          const sz = fitText(g, p.title, W * 0.8, portrait ? 112 : 92, 24, 700, FAM);
          g.translate(0, (1 - hk2) * 20);
          text(g, p.title, W / 2, topY + sz * 0.82, { size: sz, weight: 700, family: FAM, color: INK, align: 'center', tracking: -sz * 0.03, shadow: { color: 'rgba(0,0,0,0.5)', blur: 30, y: 6 } });
          const para = fitParagraph(g, p.tagline, W * (portrait ? 0.84 : 0.6), portrait ? 120 : 60, portrait ? 44 : 38, 18, 500, FAM, 1.2, 2);
          para.lines.forEach((ln, i) => text(g, ln, W / 2, topY + sz * 1.12 + para.lineHeight * (i + 0.7), { size: para.size, weight: 500, family: FAM, color: rgba(INK, 0.78), align: 'center', baseline: 'middle' }));
          g.restore();
          // CTA sits in the lower band, but never over the panels: drop it below their projected bottom edge
          const cs = portrait ? 42 : 36;
          let panelBottom = 0;
          panels.forEach((pn) => {
            pn.grp.updateMatrixWorld(true);
            for (const sx of [-0.5, 0.5]) panelBottom = Math.max(panelBottom, proj(tmp.set(sx * pn.d.w, -pn.d.h / 2, TH / 2).applyMatrix4(pn.grp.matrixWorld)).y);
          });
          const ctaY = clamp(Math.max(portrait ? S.y + S.h - 40 : square ? S.y + S.h - cs : H * 0.905, panelBottom + 16 + cs), 0, H - cs - 12);
          drawCta(g, W / 2, ctaY, cs, seg(t, T.hero + 0.6, T.hero + 1.3, ease.outBack));
        }
        // hook glint: a diagonal light sweep across frame
        const sw = seg(t, 0.5, 1.7, ease.inOutSine);
        if (sw > 0 && sw < 1) {
          const x = lerp(-W * 0.4, W * 1.4, sw);
          g.save(); g.globalCompositeOperation = 'screen';
          const gr = g.createLinearGradient(x - 200, 0, x + 200, H * 0.3);
          gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(200,240,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
        }
        const fade = 1 - seg(t, 0, 0.5, ease.outQuad);
        if (fade > 0) { g.fillStyle = rgba('#060a18', fade); g.fillRect(0, 0, W, H); }
        lib.vignette(g, W, H, 0.5, '#02040c');
        lib.grain(g, W, H, t, 0.045);
      },
    };

    function drawCallout(g, i, label, a, side, k, t) {
      const fs = portrait ? 32 : 28;
      const colW = portrait ? W * 0.4 : square ? W * 0.42 : W * 0.19;
      const para = fitParagraph(g, label, colW - 36, fs * 3.6, fs, 18, 600, FAM, 1.22, 3);
      const bh = para.lines.length * para.lineHeight + 64, bw = colW;
      let bx, by, ex, ey; // box position + elbow end
      if (side === 'left' || side === 'right') {
        bx = side === 'left' ? W * 0.035 : W * 0.965 - bw;
        by = clamp(a.y - bh / 2, S.y, S.y + S.h - bh);
        ex = side === 'left' ? bx + bw : bx; ey = clamp(a.y, by + 30, by + bh - 30);
      } else {
        const top = side === 'top';
        const slotX = anchorDefs[i].slot === 0 ? W * 0.06 : W * 0.94 - bw;
        bx = slotX;
        by = top ? S.y + 4 : S.y + S.h - bh;
        ex = clamp(a.x, bx + 30, bx + bw - 30); ey = top ? by + bh : by;
      }
      g.save(); g.globalAlpha *= clamp(k);
      // leader
      const lp = clamp(k * 1.4);
      g.strokeStyle = rgba(A, 0.9); g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(a.x, a.y);
      if (side === 'left' || side === 'right') { const mx = lerp(a.x, ex, 0.45); g.lineTo(lerp(a.x, mx, lp), a.y); if (lp > 0.5) { g.lineTo(mx, lerp(a.y, ey, clamp(lp * 2 - 1))); g.lineTo(lerp(mx, ex, clamp(lp * 2 - 1)), lerp(a.y, ey, clamp(lp * 2 - 1))); } }
      else { const my = lerp(a.y, ey, 0.5); g.lineTo(a.x, lerp(a.y, my, lp)); if (lp > 0.5) { g.lineTo(lerp(a.x, ex, clamp(lp * 2 - 1)), my); g.lineTo(lerp(a.x, ex, clamp(lp * 2 - 1)), lerp(my, ey, clamp(lp * 2 - 1))); } }
      g.stroke();
      // anchor pulse
      const pulse = (t * 1.2 + i * 0.3) % 1;
      lib.circle(g, a.x, a.y, 9 + pulse * 22, null, rgba(A, 0.7 * (1 - pulse)), 2.5);
      lib.circle(g, a.x, a.y, 9, A, '#ffffff', 3);
      // box
      const ty = (1 - k) * 14;
      g.translate(0, ty);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
      fillRoundRect(g, bx, by, bw, bh, 22, 'rgba(10,18,44,0.82)'); g.restore();
      fillRoundRect(g, bx, by, bw, bh, 22, null, rgba(A, 0.55), 2);
      text(g, `0${i + 1}`, bx + 20, by + 34, { size: 20, weight: 700, family: 'mono', color: A, baseline: 'middle' });
      g.fillStyle = rgba(INK, 0.18); g.fillRect(bx + 62, by + 33, bw - 82, 2);
      para.lines.forEach((ln, j) => text(g, ln, bx + 20, by + 56 + para.lineHeight * (j + 0.5), { size: para.size, weight: 600, family: FAM, color: INK, baseline: 'middle' }));
      g.restore();
    }

    function drawCta(g, x, y, size, k) {
      const label = String(p.cta || '').trim();
      if (k <= 0 || !label) return;
      g.save();
      g.font = font(700, size, FAM);
      const tw = Math.min(g.measureText(label).width, W * 0.8 - size * 3);
      const w = tw + size * 3, h = size * 2.0;
      g.translate(x, y); g.scale(lerp(0.85, 1, clamp(k)), lerp(0.85, 1, clamp(k))); g.globalAlpha *= clamp(k);
      g.save(); g.shadowColor = rgba(A, 0.5); g.shadowBlur = 40;
      const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, A); gr.addColorStop(1, mixColor(A, V, 0.6));
      fillRoundRect(g, -w / 2, -h / 2, w, h, h / 2, gr); g.restore();
      const fg = onColor(mixColor(A, V, 0.3), '#061024', '#ffffff');
      text(g, label, -w / 2 + size * 1.0, 1, { size, weight: 700, family: FAM, color: fg, baseline: 'middle', maxW: tw });
      lib.arrow(g, w / 2 - size * 1.65, 0, w / 2 - size * 0.8, 0, { color: fg, width: size * 0.12, head: size * 0.4 });
      g.restore();
    }
  },
};
