// Procedural models: Gob (all forms), hats, foods, Grumps, props. Everything is built from primitives.
import * as THREE from '../vendor/three.module.min.js';
import { FORMS, FLAVORS } from './data.js';

const geo = {
  sphere: new THREE.SphereGeometry(1, 28, 20),
  sphereLo: new THREE.SphereGeometry(1, 12, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 16),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 18),
  torus: new THREE.TorusGeometry(1, 0.45, 12, 24),
  ico: new THREE.IcosahedronGeometry(1, 0),
};
export { geo };

let gradient = null;
function toonGradient() {
  if (gradient) return gradient;
  const c = document.createElement('canvas'); c.width = 4; c.height = 1;
  const g = c.getContext('2d');
  ['#8a8a8a', '#c4c4c4', '#f2f2f2', '#ffffff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i, 0, 1, 1); });
  gradient = new THREE.CanvasTexture(c);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  return gradient;
}
const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...opts }));
  return matCache.get(key);
}
function part(g, material, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(g, material);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- Gob
export function makeGob(formId = 'gobling', hatId = 'none') {
  const f = FORMS[formId] || FORMS.gobling;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = mat(f.body, f.extra === 'shine' ? { emissive: 0x7a5200 } : {});
  const dark = mat(new THREE.Color(f.body).multiplyScalar(0.62).getHex());
  body.add(part(geo.sphere, skin, 1, 1, 1));
  // eyes
  const eyes = new THREE.Group(); body.add(eyes);
  for (const s of [-1, 1]) {
    eyes.add(part(geo.sphere, mat(0xffffff), 0.31, 0.35, 0.22, s * 0.3, 0.44, 0.74));
    eyes.add(part(geo.sphere, mat(0x1a1024), 0.15, 0.17, 0.1, s * 0.26, 0.42, 0.93));
    eyes.add(part(geo.sphere, mat(0xffffff), 0.05, 0.05, 0.03, s * 0.26 + 0.06, 0.5, 1.01));
  }
  // mouth
  const mouth = new THREE.Group(); mouth.position.set(0, -0.24, 0.82); body.add(mouth);
  const maw = part(geo.sphere, mat(0x5a0f1c), 0.56, 0.3, 0.24);
  mouth.add(maw);
  mouth.add(part(geo.sphere, mat(0xff5e7a), 0.36, 0.14, 0.14, 0, -0.13, 0.1));
  body.add(part(geo.box, mat(0xfffbe8), 0.17, 0.2, 0.07, 0, -0.05, 0.99)); // the tooth
  // feet
  for (const s of [-1, 1]) body.add(part(geo.sphere, dark, 0.24, 0.14, 0.3, s * 0.4, -0.93, 0.18));
  // ears
  for (const s of [-1, 1]) {
    let e;
    if (f.ear === 'point') { e = part(geo.cone, skin, 0.22, 0.55, 0.16, s * 0.55, 0.9, 0); e.rotation.z = -s * 0.5; const inn = part(geo.cone, mat(0xf2c29a), 0.6, 0.7, 0.5, 0, -0.08, 0.6); e.add(inn); }
    else if (f.ear === 'horn') { e = part(geo.cone, mat(0xfff1d6), 0.15, 0.6, 0.15, s * 0.5, 0.95, 0.05); e.rotation.z = -s * 0.45; }
    else if (f.ear === 'round') { e = part(geo.sphere, skin, 0.24, 0.24, 0.14, s * 0.62, 0.8, 0); }
    else { e = part(geo.cone, mat(0xe8fbff), 0.12, 0.7, 0.12, s * 0.5, 0.98, 0); e.rotation.z = -s * 0.35; }
    body.add(e);
  }
  // extras
  if (f.extra === 'cheeks') for (const s of [-1, 1]) body.add(part(geo.sphere, mat(0xff9d7a), 0.2, 0.16, 0.1, s * 0.66, -0.02, 0.66));
  if (f.extra === 'flame') {
    const fl = part(geo.cone, mat(0xffb300, { emissive: 0xff5a00 }), 0.2, 0.6, 0.2, 0, 1.2, 0); body.add(fl);
    body.add(part(geo.cone, mat(0xff5a00, { emissive: 0xaa2200 }), 0.3, 0.4, 0.3, 0, 1.05, 0));
    root.userData.flame = fl;
  }
  if (f.extra === 'fluff') for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; body.add(part(geo.sphereLo, mat(0xffffff), 0.2, 0.2, 0.2, Math.cos(a) * 0.45, 0.86, Math.sin(a) * 0.45)); }
  if (f.extra === 'frost') for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; body.add(part(geo.ico, mat(0xffffff), 0.09, 0.09, 0.09, Math.cos(a) * 0.8, 0.5 + (i % 2) * 0.2, Math.sin(a) * 0.8)); }
  const hat = makeHat(hatId);
  if (hat) { hat.position.y = 0.94; body.add(hat); }
  root.userData = { ...root.userData, body, mouth: maw, eyes, hat, open: 0, blinkT: 2 + Math.random() * 3 };
  return root;
}
// Idle animation for a Gob that is standing still (menus, aim, results).
export function animateGob(gob, dt, t, { mouthOpen = 0.15, bounce = true } = {}) {
  const u = gob.userData;
  u.open += (mouthOpen - u.open) * Math.min(1, dt * 14);
  u.mouth.scale.y = 0.06 + u.open * 0.42;
  u.blinkT -= dt;
  const blink = u.blinkT < 0.12 ? 0.1 : 1;
  if (u.blinkT < 0) u.blinkT = 2 + Math.random() * 3;
  u.eyes.scale.y = blink;
  if (bounce) { const s = Math.sin(t * 3.2) * 0.04; u.body.scale.set(1 - s, 1 + s, 1 - s); }
  if (u.flame) u.flame.scale.y = 0.6 + Math.sin(t * 18) * 0.1;
  if (u.hat && u.hat.userData.spin) u.hat.userData.spin.rotation.y += dt * 14;
}

// ---------------------------------------------------------------- Hats
export function makeHat(id) {
  if (!id || id === 'none') return null;
  const g = new THREE.Group();
  if (id === 'party') { g.add(part(geo.cone, mat(0xff3ea5), 0.3, 0.7, 0.3, 0, 0.3, 0)); g.add(part(geo.sphereLo, mat(0xffe04a), 0.1, 0.1, 0.1, 0, 0.68, 0)); g.add(part(geo.torus, mat(0x39c5ff), 0.2, 0.2, 0.12, 0, 0.12, 0)).rotation.x = Math.PI / 2; }
  else if (id === 'chef') { g.add(part(geo.cyl, mat(0xffffff), 0.36, 0.3, 0.36, 0, 0.12, 0)); g.add(part(geo.sphere, mat(0xffffff), 0.48, 0.32, 0.48, 0, 0.42, 0)); }
  else if (id === 'tophat') { g.add(part(geo.cyl, mat(0x24202e), 0.55, 0.05, 0.55, 0, 0.02, 0)); g.add(part(geo.cyl, mat(0x24202e), 0.34, 0.55, 0.34, 0, 0.3, 0)); g.add(part(geo.cyl, mat(0xe0263c), 0.35, 0.1, 0.35, 0, 0.1, 0)); }
  else if (id === 'cowboy') { g.add(part(geo.cyl, mat(0x9a5a2a), 0.75, 0.05, 0.6, 0, 0.02, 0)); g.add(part(geo.sphere, mat(0x9a5a2a), 0.36, 0.34, 0.34, 0, 0.14, 0)); }
  else if (id === 'cone') { g.add(part(geo.box, mat(0xff7a1a), 0.7, 0.06, 0.7, 0, 0.02, 0)); g.add(part(geo.cone, mat(0xff7a1a), 0.3, 0.8, 0.3, 0, 0.42, 0)); g.add(part(geo.cyl, mat(0xffffff), 0.2, 0.12, 0.2, 0, 0.44, 0)); }
  else if (id === 'propeller') { g.add(part(geo.sphere, mat(0x2f6bff), 0.42, 0.26, 0.42, 0, 0.02, 0)); g.add(part(geo.cyl, mat(0xffe04a), 0.04, 0.22, 0.04, 0, 0.34, 0)); const sp = new THREE.Group(); sp.position.y = 0.46; sp.add(part(geo.box, mat(0xff3e3e), 0.8, 0.03, 0.14)); g.add(sp); g.userData.spin = sp; }
  else if (id === 'viking') { g.add(part(geo.sphere, mat(0x9aa3ad), 0.5, 0.36, 0.5, 0, 0.0, 0)); for (const s of [-1, 1]) { const h = part(geo.cone, mat(0xfff1d6), 0.12, 0.5, 0.12, s * 0.5, 0.22, 0); h.rotation.z = -s * 0.9; g.add(h); } }
  else if (id === 'flower') { g.add(part(geo.sphereLo, mat(0xffd23f), 0.16, 0.12, 0.16, 0, 0.14, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(part(geo.sphereLo, mat(0xffffff), 0.16, 0.06, 0.16, Math.cos(a) * 0.26, 0.1, Math.sin(a) * 0.26)); } }
  else if (id === 'halo') { const h = part(geo.torus, mat(0xffe04a, { emissive: 0xaa7a00 }), 0.34, 0.34, 0.12, 0, 0.42, 0); h.rotation.x = Math.PI / 2; g.add(h); }
  else if (id === 'crown') { g.add(part(geo.cyl, mat(0xffc928, { emissive: 0x8a5a00 }), 0.38, 0.22, 0.38, 0, 0.1, 0)); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(part(geo.cone, mat(0xffc928, { emissive: 0x8a5a00 }), 0.09, 0.24, 0.09, Math.cos(a) * 0.32, 0.32, Math.sin(a) * 0.32)); } g.add(part(geo.sphereLo, mat(0xff3e6e), 0.08, 0.08, 0.08, 0, 0.14, 0.38)); }
  return g;
}

// ---------------------------------------------------------------- Foods
export function makeFood(id) {
  const g = new THREE.Group();
  const tan = mat(0xe8a552), brown = mat(0x6b3a1e), white = mat(0xffffff), green = mat(0x4fbf3a), red = mat(0xff3b2b);
  if (id === 'bun') { g.add(part(geo.sphere, tan, 0.42, 0.3, 0.42)); g.add(part(geo.cyl, mat(0xffe2a8), 0.4, 0.08, 0.4, 0, -0.14, 0)); }
  else if (id === 'burger') { g.add(part(geo.cyl, tan, 0.55, 0.16, 0.55, 0, -0.26, 0)); g.add(part(geo.cyl, brown, 0.6, 0.16, 0.6, 0, -0.08, 0)); g.add(part(geo.cyl, mat(0xffd23f), 0.62, 0.05, 0.62, 0, 0.03, 0)); g.add(part(geo.cyl, green, 0.64, 0.06, 0.64, 0, 0.09, 0)); g.add(part(geo.sphere, tan, 0.56, 0.34, 0.56, 0, 0.14, 0)); }
  else if (id === 'pepper') { const p = part(geo.cone, red, 0.2, 0.62, 0.2, 0, -0.05, 0); p.rotation.z = Math.PI; g.add(p); g.add(part(geo.sphere, red, 0.2, 0.14, 0.2, 0, 0.26, 0)); g.add(part(geo.cyl, green, 0.05, 0.18, 0.05, 0, 0.42, 0)); g.rotation.z = 0.4; }
  else if (id === 'wing') { g.add(part(geo.sphere, mat(0xd9541e), 0.4, 0.46, 0.4, 0, 0.1, 0)); g.add(part(geo.cyl, white, 0.08, 0.5, 0.08, 0, -0.42, 0)); g.add(part(geo.sphereLo, white, 0.13, 0.1, 0.13, 0, -0.68, 0)); g.rotation.z = -0.5; }
  else if (id === 'donut') { const d = part(geo.torus, mat(0xe8a552), 0.3, 0.3, 0.3); d.rotation.x = Math.PI / 2; g.add(d); const ic = part(geo.torus, mat(0xff6fc3), 0.3, 0.3, 0.22, 0, 0.06, 0); ic.rotation.x = Math.PI / 2; g.add(ic); g.rotation.x = 0.9; }
  else if (id === 'cake') { g.add(part(geo.cyl, mat(0xffe2c2), 0.55, 0.5, 0.55, 0, -0.1, 0)); g.add(part(geo.cyl, mat(0xff6fc3), 0.58, 0.14, 0.58, 0, 0.2, 0)); g.add(part(geo.sphereLo, red, 0.13, 0.13, 0.13, 0, 0.38, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(part(geo.sphereLo, white, 0.09, 0.09, 0.09, Math.cos(a) * 0.42, 0.3, Math.sin(a) * 0.42)); } }
  else if (id === 'pop') { g.add(part(geo.box, mat(0x4fc8ff), 0.34, 0.5, 0.16, 0, 0.12, 0)); g.add(part(geo.sphere, mat(0x4fc8ff), 0.17, 0.12, 0.08, 0, 0.37, 0)); g.add(part(geo.box, mat(0xe8c48a), 0.08, 0.3, 0.04, 0, -0.26, 0)); g.rotation.z = 0.25; }
  else if (id === 'sundae') { const c = part(geo.cone, mat(0xe8a552), 0.36, 0.6, 0.36, 0, -0.3, 0); c.rotation.z = Math.PI; g.add(c); g.add(part(geo.sphere, mat(0xcdf3ff), 0.4, 0.36, 0.4, 0, 0.14, 0)); g.add(part(geo.sphere, mat(0x4fc8ff), 0.3, 0.28, 0.3, 0, 0.46, 0)); g.add(part(geo.sphereLo, red, 0.1, 0.1, 0.1, 0, 0.74, 0)); }
  else if (id === 'sock') { const s = mat(0x7d8f2f); g.add(part(geo.box, s, 0.26, 0.5, 0.24, 0, 0.12, 0)); g.add(part(geo.box, s, 0.5, 0.24, 0.24, 0.12, -0.24, 0)); g.add(part(geo.box, mat(0x9b5cff), 0.28, 0.1, 0.26, 0, 0.3, 0)); for (let i = 0; i < 3; i++) g.add(part(geo.box, mat(0x5a6b1c), 0.03, 0.22, 0.03, -0.2 + i * 0.2, 0.62 + (i % 2) * 0.08, 0)); }
  g.userData.kind = id;
  return g;
}
export function makeKey() {
  const g = new THREE.Group(), gold = mat(0xffd23f, { emissive: 0x7a5200 });
  const r = part(geo.torus, gold, 0.2, 0.2, 0.2, 0, 0.3, 0); g.add(r);
  g.add(part(geo.box, gold, 0.09, 0.5, 0.09, 0, -0.12, 0));
  g.add(part(geo.box, gold, 0.2, 0.08, 0.09, 0.1, -0.3, 0));
  g.add(part(geo.box, gold, 0.16, 0.08, 0.09, 0.08, -0.16, 0));
  return g;
}
export function makeGolden() {
  const g = new THREE.Group(), gold = mat(0xffd23f, { emissive: 0xb07800 });
  g.add(part(geo.sphere, gold, 0.42, 0.3, 0.42));
  const ring = part(geo.torus, mat(0xffffff, { emissive: 0xffffff, transparent: true, opacity: 0.6 }), 0.6, 0.6, 0.08);
  g.add(ring); g.userData.ring = ring;
  return g;
}

// ---------------------------------------------------------------- Grumps
let grumpFace = null, grumpFaceHit = null;
function faceTexture(hit) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = hit ? '#b9a3d9' : '#8d7bb5'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff';
  g.beginPath(); g.ellipse(40, 62, 15, hit ? 18 : 13, 0, 0, 7); g.ellipse(88, 62, 15, hit ? 18 : 13, 0, 0, 7); g.fill();
  g.fillStyle = '#1a1024';
  g.beginPath(); g.arc(42, 64, hit ? 4 : 6, 0, 7); g.arc(86, 64, hit ? 4 : 6, 0, 7); g.fill();
  g.strokeStyle = '#2b1f45'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath();
  if (hit) { g.moveTo(22, 36); g.lineTo(54, 30); g.moveTo(74, 30); g.lineTo(106, 36); }
  else { g.moveTo(22, 34); g.lineTo(56, 48); g.moveTo(72, 48); g.lineTo(106, 34); }
  g.stroke();
  g.lineWidth = 6; g.beginPath();
  if (hit) g.ellipse(64, 98, 12, 10, 0, 0, 7); else { g.moveTo(44, 102); g.quadraticCurveTo(64, 86, 84, 102); }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function makeGrump(boss = false) {
  if (!grumpFace) { grumpFace = faceTexture(false); grumpFaceHit = faceTexture(true); }
  const side = mat(0x8d7bb5);
  const face = new THREE.MeshToonMaterial({ map: grumpFace, gradientMap: toonGradient() });
  const m = new THREE.Mesh(geo.box, [side, side, mat(0x7a69a3), side, face, side]);
  m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  for (const s of [-1, 1]) g.add(part(geo.box, mat(0x5b4a85), 0.2, 0.18, 0.26, s * 0.25, -0.58, 0.02));
  if (boss) { const c = makeHat('crown'); c.position.y = 0.5; c.scale.setScalar(1.1); g.add(c); }
  g.userData.setHit = () => { face.map = grumpFaceHit; face.needsUpdate = true; };
  return g;
}

// ---------------------------------------------------------------- Text sprites
export function textSprite(text, { color = '#ffffff', stroke = '#2b1f45', size = 64, bg = null } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `${size}px "Lilita One", "Fredoka", system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + size * 0.8, h = Math.ceil(size * 1.5);
  c.width = w; c.height = h;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, h * 0.4); g.fill(); }
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 2);
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(w / h, 1, 1);
  sp.userData.aspect = w / h;
  return sp;
}
export function flavorColor(f) { return FLAVORS[f] ? FLAVORS[f].color : 0xffffff; }
