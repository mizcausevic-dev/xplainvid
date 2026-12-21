// Helpers for 3D styles. Import-free for styles: they receive these as ctx.kit and THREE as ctx.THREE.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from '../vendor/three/addons/RoundedBoxGeometry.js';
import { clamp, lerp, ease, makeCanvas } from './lib.js';

/** PBR reflections from a procedural studio room. Call once in setup. */
export function envMap(renderer, scene, intensity = 1) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = env;
  if ('environmentIntensity' in scene) scene.environmentIntensity = intensity;
  return env;
}

/**
 * Studio lighting rig + optional shadow-catching floor.
 * opts: { bg, floor: true|false|color, key: intensity, fill, rim, shadowSize, floorSize }
 */
export function studio(scene, opts = {}) {
  const { bg = '#eceae6', floor = true, key = 2.6, fill = 0.7, rim = 1.2, shadowSize = 12, floorSize = 80, keyPos = [6, 10, 6], warm = '#fff4e6' } = opts;
  if (bg) scene.background = new THREE.Color(bg);
  const hemi = new THREE.HemisphereLight('#ffffff', '#9aa0a8', fill); scene.add(hemi);
  const k = new THREE.DirectionalLight(warm, key);
  k.position.set(...keyPos); k.castShadow = true;
  k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02;
  const c = k.shadow.camera; c.left = -shadowSize; c.right = shadowSize; c.top = shadowSize; c.bottom = -shadowSize; c.near = 0.5; c.far = 60;
  k.shadow.radius = 6;
  scene.add(k);
  const r = new THREE.DirectionalLight('#cfe3ff', rim); r.position.set(-8, 6, -8); scene.add(r);
  let floorMesh = null;
  if (floor) {
    const col = typeof floor === 'string' ? floor : bg || '#dddddd';
    floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(floorSize, floorSize), new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, metalness: 0 }));
    floorMesh.rotation.x = -Math.PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);
  }
  if (bg) scene.fog = new THREE.Fog(bg, floorSize * 0.25, floorSize * 0.55);
  return { hemi, key: k, rim: r, floor: floorMesh };
}

// ---------- materials ----------
export const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
export const plastic = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0, ...o });
export const metal = (color = '#b8bcc4', rough = 0.3, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1, ...o });
export const glass = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transmission: 1, thickness: 0.8, ior: 1.45, transparent: true, ...o });
export const glow = (color, intensity = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

export const roundedBox = (w, h, d, r = 0.08, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);
/** Mesh with shadows on. */
export function mesh(geo, mat, { cast = true, receive = true } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; }

// ---------- live canvas textures (screens, labels, signage) ----------
/**
 * Create a CanvasTexture you redraw from update(t). draw(g, w, h, t) is your painter.
 * Returns { texture, canvas, redraw(t) }.
 */
export function canvasTexture(w, h, draw) {
  const canvas = makeCanvas(w, h), g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  // save/restore isolates 2D state (lineCap, dash, font...) so a frame never depends on the previous one.
  const redraw = (t) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.beginPath(); g.save(); draw(g, w, h, t); g.restore(); texture.needsUpdate = true; };
  redraw(0);
  return { texture, canvas, g, redraw };
}
/** Flat text/label plane facing +z. Size in world units, drawn via 2D painter. */
export function labelPlane(worldW, worldH, px, draw) {
  const ct = canvasTexture(px, Math.round(px * worldH / worldW), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), new THREE.MeshBasicMaterial({ map: ct.texture, transparent: true, toneMapped: false }));
  m.userData.redraw = ct.redraw;
  return m;
}

// ---------- camera ----------
/** Orbit camera around target. angle in radians. */
export function orbit(camera, { angle = 0, radius = 8, height = 3, target = [0, 0.5, 0] } = {}) {
  camera.position.set(target[0] + Math.cos(angle) * radius, target[1] + height, target[2] + Math.sin(angle) * radius);
  camera.lookAt(target[0], target[1], target[2]);
}
/**
 * Keyframed camera. keys: [{ t, pos:[x,y,z], look:[x,y,z], fov? }], eased between keys (inOutCubic).
 * Holds first/last key outside the range.
 */
export function cameraPath(camera, keys, t, fn = ease.inOutCubic) {
  if (!keys.length) return;
  let i = 0; while (i < keys.length - 1 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const f = a === b ? 0 : fn(clamp((t - a.t) / (b.t - a.t)));
  camera.position.set(lerp(a.pos[0], b.pos[0], f), lerp(a.pos[1], b.pos[1], f), lerp(a.pos[2], b.pos[2], f));
  const la = a.look || [0, 0, 0], lb = b.look || la;
  camera.lookAt(lerp(la[0], lb[0], f), lerp(la[1], lb[1], f), lerp(la[2], lb[2], f));
  if (a.fov && camera.isPerspectiveCamera) { camera.fov = lerp(a.fov, b.fov || a.fov, f); camera.updateProjectionMatrix(); }
}
/** Project a world point to logical 2D canvas coords (for overlay labels). Returns {x, y, visible}. */
const _v = new THREE.Vector3();
export function project(point, camera, W, H) {
  _v.set(point.x ?? point[0], point.y ?? point[1], point.z ?? point[2]).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, visible: _v.z < 1 && _v.z > -1 };
}
/** Perspective camera sized for the stage; for 9:16 widens the FOV so the subject still fits. */
export function makeCamera(W, H, fov = 35) {
  const portrait = H > W;
  const cam = new THREE.PerspectiveCamera(portrait ? fov * 1.55 : fov, W / H, 0.1, 400);
  return cam;
}

export { THREE };
