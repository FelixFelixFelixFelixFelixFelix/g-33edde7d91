// GLUGOPOLIS models: every gulp-able thing, the hero on his glassy orb, and roadside decor.
// Everything is built from primitives ONCE, merged into a single vertex-coloured BufferGeometry per id
// (and per colour variant), cached, and shared by every instance through one MeshToonMaterial.
//
// Conventions: 1 unit = 1 m, +y up, forward (travel) is -z.
//  - makeThing(id): unit-sized (largest half-extent = 1), origin at the centre of its base, front faces +z.
//    Vehicles have their long axis along x with the nose at +x.
//  - makeDecor(kind, rnd): real metre sizes, origin at base centre.
//  - makeHero(): root origin = orb centre; the rider faces -z (direction of travel).
import * as THREE from '../vendor/three.module.min.js';
import { THINGS } from './things.js';
import { loadChad, chadReady, makeChadRig } from './chad-model.js';
import { loadGlbThings, glbEntry, glbCount, landmarkEntry } from './glb-things.js';

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------------ materials
let _grad = null;
function gradientMap() { // identical 4-step ramp to models.js
  if (_grad) return _grad;
  const c = document.createElement('canvas'); c.width = 4; c.height = 1;
  const g = c.getContext('2d');
  ['#8a8a8a', '#c4c4c4', '#f2f2f2', '#ffffff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i, 0, 1, 1); });
  _grad = new THREE.CanvasTexture(c);
  _grad.minFilter = _grad.magFilter = THREE.NearestFilter;
  return _grad;
}
let _vmat = null, _gmat = null;
/** The one shared vertex-coloured toon material used by every thing, decor and the rider. */
/** Resolves once the painted (Tripo) models have loaded; things made after that use them. */
export function loadPaintedThings() { return loadGlbThings(gradientMap()); }
export function thingMaterial() { return _vmat || (_vmat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap() })); }
/** Unlit vertex-coloured material for glowing bits (vending glass, lamps, neon). */
export function glowMaterial() { return _gmat || (_gmat = new THREE.MeshBasicMaterial({ vertexColors: true })); }

// ------------------------------------------------------------------ base primitives (non-indexed, cached)
function starShape(o = 1, i = 0.46) {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = PI / 2 + (k * PI) / 5, r = k % 2 ? i : o;
    if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}
function flipGeo(g) { // turn a surface inside out (reverse winding + negate normals)
  const P = g.attributes.position.array, N = g.attributes.normal.array;
  for (let t = 0; t < P.length; t += 9) for (let k = 0; k < 3; k++) {
    const a = t + 3 + k, b = t + 6 + k;
    let tmp = P[a]; P[a] = P[b]; P[b] = tmp; tmp = N[a]; N[a] = N[b]; N[b] = tmp;
  }
  for (let i = 0; i < N.length; i++) N[i] = -N[i];
  return g;
}
const BASE = new Map();
function base(key) {
  let g = BASE.get(key);
  if (g) return g;
  if (key === 'box') g = new THREE.BoxGeometry(1, 1, 1);
  else if (key === 'sphere') g = new THREE.SphereGeometry(1, 10, 7);
  else if (key === 'sphereB') g = new THREE.SphereGeometry(1, 6, 4);
  else if (key === 'ballB') g = new THREE.SphereGeometry(1, 5, 3);
  else if (key === 'capB') g = new THREE.SphereGeometry(1, 6, 3, 0, TAU, 0, PI * 0.6);
  else if (key === 'hemiB') g = new THREE.SphereGeometry(1, 6, 3, 0, TAU, 0, PI / 2);
  else if (key === 'ball') g = new THREE.SphereGeometry(1, 7, 5);
  else if (key === 'dot') g = new THREE.SphereGeometry(1, 5, 4);
  else if (key === 'hemi') g = new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, PI / 2);
  else if (key === 'hemiS') g = new THREE.SphereGeometry(1, 36, 12, 0, TAU, 0, PI / 2);
  else if (key === 'cap') g = new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, PI * 0.6);
  else if (key === 'cyl') g = new THREE.CylinderGeometry(1, 1, 1, 8);
  else if (key === 'cyl6') g = new THREE.CylinderGeometry(1, 1, 1, 6);
  else if (key === 'tri') g = new THREE.CylinderGeometry(1, 1, 1, 3);
  else if (key === 'cone') g = new THREE.ConeGeometry(1, 1, 8);
  else if (key === 'cone6') g = new THREE.ConeGeometry(1, 1, 6);
  else if (key === 'cone4') g = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(PI / 4); // a little pyramid
  else if (key === 'cone8') g = new THREE.ConeGeometry(1, 1, 8);
  else if (key === 'torus') g = new THREE.TorusGeometry(1, 0.3, 6, 14);
  else if (key === 'torusF') g = new THREE.TorusGeometry(1, 0.45, 6, 12);
  else if (key === 'ring') g = new THREE.TorusGeometry(1, 0.06, 3, 24);
  else if (key === 'quad') g = new THREE.PlaneGeometry(1, 1);
  else if (key === 'prism') {
    const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.lineTo(0, 1); s.closePath();
    g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5);
  } else if (key === 'rtri') {
    const s = new THREE.Shape();
    s.moveTo(-0.7, 0); s.lineTo(0.7, 0); s.quadraticCurveTo(1, 0, 0.83, 0.255); s.lineTo(0.15, 1.275);
    s.quadraticCurveTo(0, 1.5, -0.15, 1.275); s.lineTo(-0.83, 0.255); s.quadraticCurveTo(-1, 0, -0.7, 0);
    g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 2, curveSegments: 3 });
    g.translate(0, 0, -0.5);
  } else if (key === 'star') {
    g = new THREE.ExtrudeGeometry(starShape(), { depth: 0.3, bevelEnabled: false }); g.translate(0, 0, -0.15);
  } else if (key.startsWith('wedge')) {
    const i = +key.slice(5); g = new THREE.SphereGeometry(1, 2, 5, (i * PI) / 3, PI / 3);
  } else if (key.startsWith('fr:')) { // frustum, bottom radius 1, top radius = ratio
    g = new THREE.CylinderGeometry(+key.slice(3), 1, 1, 8);
  } else if (key.startsWith('fr8:')) {
    g = new THREE.CylinderGeometry(+key.slice(4), 1, 1, 8);
  } else if (key.startsWith('frO:')) { // open-ended frustum
    g = new THREE.CylinderGeometry(+key.slice(4), 1, 1, 20, 1, true);
  } else if (key.startsWith('tubeIn:')) { // open frustum seen from inside, top radius 1, bottom = ratio
    g = new THREE.CylinderGeometry(1, +key.slice(7), 1, 20, 1, true);
  } else throw new Error('unknown primitive ' + key);
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  if (key.endsWith('B') || key.startsWith('wedge') || key === 'cyl6' || key === 'cone6' || key === 'cone4') g.computeVertexNormals(); // flat shading: one normal per face
  if (key.startsWith('tubeIn:')) flipGeo(g);
  BASE.set(key, g);
  return g;
}

// ------------------------------------------------------------------ the kit: collects coloured parts, then merges
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _fw = new THREE.Vector3(0, 0, 1);
const INK = 0x1d1530, WHITE = 0xffffff;
// things are built chunky: round primitives swap for faceted low-poly ones
const BLOCKY = { sphere: 'sphereB', ball: 'ballB', dot: 'ballB', cyl: 'cyl6', cone: 'cone6', cone8: 'cone6', cap: 'capB', hemi: 'hemiB' };
class Kit {
  constructor() { this.parts = []; this.lit = false; }
  addQ(key, col, s, p, q) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), q.clone(), new THREE.Vector3(s[0], s[1], s[2]));
    if (this.pre) m.premultiply(this.pre);
    this.parts.push({ g: base(this.blocky ? BLOCKY[key] || key : key), c: col, m, glow: this.lit });
    return this;
  }
  add(key, col, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.blocky) key = BLOCKY[key] || key;
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    return this.addQ(key, col, [sx, sy, sz], [x, y, z], _q);
  }
  glow(fn) { this.lit = true; fn(); this.lit = false; return this; }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.add('box', c, w, h, d, x, y, z, rx, ry, rz); }
  ball(c, a, b, d, x, y, z, rx, ry, rz) { return this.add('sphere', c, a, b, d, x, y, z, rx, ry, rz); }
  lo(c, a, b, d, x, y, z, rx, ry, rz) { return this.add('ball', c, a, b, d, x, y, z, rx, ry, rz); }
  dot(c, r, x, y, z) { return this.add('dot', c, r, r, r, x, y, z); }
  cyl(c, r, h, x, y, z, rx, ry, rz) { return this.add('cyl', c, r, h, r, x, y, z, rx, ry, rz); }
  cone(c, r, h, x, y, z, rx, ry, rz) { return this.add('cone', c, r, h, r, x, y, z, rx, ry, rz); }
  fr(c, rb, rt, h, x, y, z, rx, ry, rz) { return this.add('fr:' + (rt / rb).toFixed(2), c, rb, h, rb, x, y, z, rx, ry, rz); }
  quad(c, w, h, x, y, z, ry = 0) { return this.add('quad', c, w, h, 1, x, y, z, 0, ry, 0); }
  // a primitive stretched from point a to point b (cylinder by default)
  beam(c, a, b, w, key = 'cyl', d = w) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length(); dir.divideScalar(len || 1);
    _q.setFromUnitVectors(_up, dir);
    return this.addQ(key, c, [w, len, d], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], _q);
  }
  spike(c, p, dir, len, r, key = 'cone') {
    const d = new THREE.Vector3(...dir).normalize();
    return this.beam(c, p, [p[0] + d.x * len, p[1] + d.y * len, p[2] + d.z * len], r, key);
  }
  facing(key, c, s, p, dir) { // primitive whose local +z faces dir
    _q.setFromUnitVectors(_fw, new THREE.Vector3(...dir).normalize());
    return this.addQ(key, c, s, p, _q);
  }
  // a glossy cartoon eye facing +z: dark ellipsoid with two white highlights
  eye(x, y, z, r, col = INK) {
    this.lo(col, r, r * 1.2, r * 0.6, x, y, z);
    this.add('dot', WHITE, r * 0.4, r * 0.4, r * 0.22, x - r * 0.32, y + r * 0.42, z + r * 0.48);
    return this.add('dot', WHITE, r * 0.19, r * 0.19, r * 0.12, x + r * 0.3, y - r * 0.42, z + r * 0.5);
  }
  eyes(dx, y, z, r, col) { this.eye(-dx, y, z, r, col); return this.eye(dx, y, z, r, col); }
}

function mergeParts(parts) {
  let n = 0;
  for (const p of parts) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  let o = 0;
  for (const p of parts) {
    const P = p.g.attributes.position, N = p.g.attributes.normal;
    nm.getNormalMatrix(p.m); c.set(p.c);
    for (let i = 0; i < P.count; i++, o += 3) {
      v.fromBufferAttribute(P, i).applyMatrix4(p.m); pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// normalise=true: centre x/z, base on y=0, largest half-extent = 1 (things). false: keep units (decor, rider).
function finish(kit, normalise, refBox = null) {
  const sets = [kit.parts.filter((p) => !p.glow), kit.parts.filter((p) => p.glow)];
  const geos = sets.map((ps) => (ps.length ? mergeParts(ps) : null));
  if (normalise) {
    const box = refBox ? refBox.clone() : new THREE.Box3();
    if (!refBox) for (const g of geos) if (g) { g.computeBoundingBox(); box.union(g.boundingBox); }
    kit.box = box.clone();
    const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) / 2;
    const s = 1 / half;
    const m = new THREE.Matrix4().makeScale(s, s, s)
      .multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
    for (const g of geos) if (g) g.applyMatrix4(m);
  }
  for (const g of geos) if (g) { g.computeBoundingBox(); g.computeBoundingSphere(); }
  return { geo: geos[0], glow: geos[1], box: kit.box || null };
}
function meshOf(e) {
  const m = new THREE.Mesh(e.geo, e.mat || thingMaterial());
  if (e.glow) m.add(new THREE.Mesh(e.glow, glowMaterial()));
  return m;
}

// ------------------------------------------------------------------ palettes
const SKIN = [0xffdcc4, 0x8d5a3b, 0xf1c09a, 0x5e3a24, 0xd59a6a, 0xc68a5c];
const LOOKS = [
  { skin: SKIN[0], hair: 0x3a2418, style: 'short', top: 0xff4f6d, bottom: 0x2a3a7a, shoe: 0xffffff, bag: 0x4fc8ff },
  { skin: SKIN[1], hair: 0x1a1414, style: 'bun', top: 0x3fd4a8, bottom: 0xf2e6c9, shoe: 0xff7a1a, bag: 0xff5fa2 },
  { skin: SKIN[2], hair: 0xe0662a, style: 'long', top: 0xffd23f, bottom: 0x3a5fd9, shoe: 0x2a2f3a, bag: 0x7d5cff },
  { skin: SKIN[3], hair: 0x161212, style: 'cap', hat: 0xff3b3b, top: 0x7d5cff, bottom: 0x2a2f3a, shoe: 0xffffff, bag: 0xffd23f },
  { skin: SKIN[4], hair: 0xf2d16b, style: 'pony', top: 0x4fc8ff, bottom: 0x2a2f6b, shoe: 0xff4f9a, bag: 0x3fd47a },
  { skin: SKIN[5], hair: 0xe6e6ea, style: 'short', top: 0x8bd35a, bottom: 0x6b4a3a, shoe: 0x5a3a2a, bag: 0xff7a1a, glasses: true },
];
const CAR_COLS = [0xff4f5e, 0x4fb6ff, 0x5fe3a0, 0xb99cff, 0xfff0d8];
const GLASS = 0x2b3a66, PANE = 0x8fd8ff, TIRE = 0x2a2a33, STEEL = 0xd8dde6, BLUSH = 0xff8fae;

// ------------------------------------------------------------------ builders
let ARMS_UP = false;
function person(k, v, kid, look = null) {
  const L = look || LOOKS[kid ? (v + 2) % 6 : v];
  const legH = kid ? 0.42 : 0.8, torsoH = kid ? 0.42 : 0.64, bw = kid ? 0.34 : 0.44, bd = kid ? 0.22 : 0.27, hs = kid ? 0.36 : 0.38;
  const outfit = (look && look.outfit) || (kid ? 'kid' : ['shirt', 'dress', 'suit'][v % 3]), hipY = 0.07 + legH, fz = hs * 0.475 + 0.006;
  // shoes and legs (bare legs under a dress or shorts)
  for (const sx of [-1, 1]) {
    const lx = sx * bw * 0.25;
    k.box(L.shoe, bw * 0.36, 0.08, 0.22, lx, 0.04, 0.03);
    k.box(L.shoe === WHITE ? 0xb8bcc6 : shade(L.shoe, 0.7), bw * 0.37, 0.025, 0.225, lx, 0.012, 0.03);
    k.box(outfit === 'kid' || outfit === 'dress' ? L.skin : outfit === 'suit' ? L.top : L.bottom, bw * 0.31, legH, bw * 0.31, lx, 0.07 + legH / 2, 0);
  }
  if (outfit === 'kid') k.box(L.bottom, bw * 1.02, 0.17, bd * 1.04, 0, hipY - 0.03, 0);
  else if (outfit === 'dress') k.box(L.top, bw * 1.18, 0.4, bd * 1.2, 0, hipY + 0.04, 0);
  else k.box(outfit === 'suit' ? L.top : L.bottom, bw * 0.98, 0.14, bd * 0.98, 0, hipY, 0);
  // body, collar, belt or zip
  k.box(L.top, bw, torsoH, bd, 0, hipY + torsoH / 2, 0);
  k.box(WHITE, bw * 0.5, 0.07, 0.02, 0, hipY + torsoH - 0.05, bd / 2 + 0.006);
  if (outfit === 'dress') { k.box(INK, bw * 1.02, 0.05, bd * 1.04, 0, hipY + 0.16, 0); k.box(0xd8d8d8, 0.06, 0.04, 0.02, 0, hipY + 0.16, bd / 2 + 0.02); }
  if (outfit === 'suit') k.box(WHITE, 0.025, torsoH * 0.9, 0.02, 0, hipY + torsoH * 0.5, bd / 2 + 0.006);
  // arms: blocks hanging at the sides, or thrown up in a panic
  const shY = hipY + torsoH - 0.04, aw = kid ? 0.1 : 0.12, armL = torsoH * 0.95;
  for (const sx of [-1, 1]) {
    const x0 = sx * (bw / 2 + aw / 2 + 0.005);
    if (ARMS_UP) {
      const top = shY + armL * 0.9;
      k.beam(L.top, [x0, shY, 0], [x0 + sx * 0.12, top, 0.02], aw, 'box');
      k.box(L.skin, aw * 0.9, 0.11, aw * 0.9, x0 + sx * 0.13, top + 0.06, 0.02);
    } else {
      k.beam(L.top, [x0, shY + 0.02, 0], [x0 + sx * 0.03, shY - armL * 0.72, 0], aw, 'box');
      k.box(L.skin, aw * 0.88, armL * 0.3, aw * 0.88, x0 + sx * 0.035, shY - armL * 0.72 - armL * 0.15, 0);
    }
  }
  // head: a skin block with a block of hair
  const hy = hipY + torsoH + 0.02 + hs * 0.52;
  k.box(L.skin, hs, hs * 1.05, hs * 0.95, 0, hy, 0);
  k.box(L.hair, hs * 1.07, hs * 0.28, hs * 1.03, 0, hy + hs * 0.43, -0.004);
  k.box(L.hair, hs * 1.07, hs * 0.78, hs * 0.26, 0, hy + 0.05, -hs * 0.42);
  for (const sx of [-1, 1]) k.box(L.hair, hs * 0.1, hs * 0.5, hs * 0.6, sx * hs * 0.51, hy + hs * 0.18, -hs * 0.12);
  if (L.style === 'short' || L.style === 'cap') k.box(L.hair, hs * 1.07, hs * 0.16, hs * 0.22, 0, hy + hs * 0.33, hs * 0.42);
  if (L.style === 'long') k.box(L.hair, hs * 1.12, hs * 1.0, hs * 0.3, 0, hy - hs * 0.2, -hs * 0.4);
  if (L.style === 'bun') k.box(L.hair, hs * 0.36, hs * 0.3, hs * 0.36, 0, hy + hs * 0.68, -hs * 0.18);
  if (L.style === 'pony') { k.box(L.hair, hs * 0.22, hs * 0.62, hs * 0.2, 0, hy - hs * 0.08, -hs * 0.62); k.box(L.bag, hs * 0.14, hs * 0.1, hs * 0.1, 0, hy + hs * 0.25, -hs * 0.58); }
  if (L.style === 'cap') { k.box(L.hat, hs * 1.12, hs * 0.3, hs * 1.08, 0, hy + hs * 0.55, 0); k.box(L.hat, hs * 0.9, 0.03, hs * 0.5, 0, hy + hs * 0.42, hs * 0.65); }
  // face (front +z): dot eyes, rosy cheeks, a little mouth (wide open when scared)
  for (const sx of [-1, 1]) {
    k.box(INK, hs * 0.1, hs * 0.12, 0.02, sx * hs * 0.2, hy + hs * 0.04, fz);
    k.box(WHITE, hs * 0.035, hs * 0.035, 0.022, sx * hs * 0.2 - hs * 0.02, hy + hs * 0.07, fz + 0.002);
    k.box(BLUSH, hs * 0.17, hs * 0.1, 0.015, sx * hs * 0.31, hy - hs * 0.13, fz - 0.002);
  }
  k.box(0x9a1f3a, hs * (ARMS_UP ? 0.14 : 0.12), hs * (ARMS_UP ? 0.17 : 0.05), 0.02, 0, hy - hs * 0.26, fz);
  if (L.glasses) for (const sx of [-1, 1]) { k.box(0x3a3a48, hs * 0.24, 0.02, 0.02, sx * hs * 0.2, hy + hs * 0.13, fz + 0.01); k.box(0x3a3a48, hs * 0.24, 0.02, 0.02, sx * hs * 0.2, hy - hs * 0.05, fz + 0.01); }
  // a backpack for kids, a briefcase or tote for grown-ups
  if (kid) {
    k.box(L.bag, bw * 0.86, torsoH * 0.8, 0.16, 0, hipY + torsoH * 0.5, -bd / 2 - 0.08);
    for (const sx of [-1, 1]) k.box(L.bag, 0.045, torsoH * 0.9, 0.02, sx * bw * 0.3, hipY + torsoH * 0.5, bd / 2 + 0.012);
  } else if (v % 2 === 0 && !ARMS_UP && !look) {
    k.box(L.bag, 0.3, 0.22, 0.09, bw / 2 + aw + 0.03, hipY - 0.12, 0.02);
    k.box(INK, 0.1, 0.05, 0.02, bw / 2 + aw + 0.03, hipY + 0.01, 0.02);
  }
}

function car(k, col, taxi) { // long axis x, nose +x
  k.box(col, 3.4, 0.8, 1.7, 0, 0.72, 0);
  for (const s of [-1, 1]) k.add('cyl', col, 0.4, 1.7, 0.4, s * 1.7, 0.72, 0, PI / 2);
  k.box(col, 2.1, 0.8, 1.56, -0.3, 1.45, 0);
  k.box(GLASS, 2.14, 0.48, 1.6, -0.3, 1.47, 0);
  k.box(col, 0.14, 0.5, 1.62, -0.3, 1.47, 0);
  k.box(GLASS, 0.08, 0.66, 1.46, 0.82, 1.38, 0, 0, 0, 0.55);
  k.box(col, 2.1, 0.1, 1.56, -0.3, 1.86, 0);
  for (const x of [-1.15, 1.15]) for (const z of [-0.78, 0.78]) {
    k.add('cyl', TIRE, 0.4, 0.3, 0.4, x, 0.4, z, PI / 2);
    k.add('cyl', STEEL, 0.18, 0.32, 0.18, x, 0.4, z, PI / 2);
  }
  for (const z of [-0.55, 0.55]) { k.lo(0xfff6c0, 0.06, 0.13, 0.17, 2.08, 0.84, z); k.lo(0xff3040, 0.06, 0.1, 0.15, -2.08, 0.86, z); }
  for (const s of [-1, 1]) k.box(0x9aa3b0, 0.16, 0.2, 1.76, s * 2.1, 0.42, 0);
  for (const z of [-0.84, 0.84]) k.box(col, 0.1, 0.12, 0.14, 0.75, 1.2, z * 1.06);
  if (taxi) {
    k.box(0xff7a1a, 0.7, 0.28, 0.34, -0.3, 2.04, 0);
    k.box(WHITE, 0.72, 0.1, 0.36, -0.3, 2.06, 0);
    for (let i = 0; i < 8; i++) for (const z of [-0.86, 0.86]) k.box(i % 2 ? WHITE : 0x22222a, 0.36, 0.14, 0.03, -1.3 + i * 0.37, 1.0, z);
  }
}

function cat(k, v) {
  const [fur, light, iris] = [[0xff9a3c, 0xfff2e0, 0xc6e83a], [0x8f97a8, 0xf4f4f8, 0x7fe0ff], [0x2a2630, 0x3a3440, 0xffd23f], [0xf6f2ea, 0xffffff, 0x5fb4ff]][v];
  k.box(fur, 0.34, 0.3, 0.72, 0, 0.5, -0.04);
  for (const x of [-0.11, 0.11]) for (const z of [0.22, -0.3]) { k.box(fur, 0.09, 0.38, 0.09, x, 0.19, z); k.box(light, 0.095, 0.06, 0.1, x, 0.03, z + 0.005); }
  k.box(fur, 0.34, 0.3, 0.3, 0, 0.8, 0.4);
  for (const sx of [-1, 1]) {
    k.add('cone4', fur, 0.07, 0.15, 0.07, sx * 0.1, 1.02, 0.38);
    k.add('cone4', 0xff9ab8, 0.035, 0.09, 0.03, sx * 0.1, 1.0, 0.42);
    k.box(iris, 0.07, 0.06, 0.02, sx * 0.08, 0.84, 0.555);
    k.box(INK, 0.022, 0.055, 0.022, sx * 0.08, 0.84, 0.558);
  }
  k.box(light, 0.16, 0.09, 0.04, 0, 0.72, 0.55);
  k.box(0xff7a9a, 0.04, 0.03, 0.02, 0, 0.765, 0.575);
  k.beam(fur, [0, 0.6, -0.38], [0, 1.08, -0.6], 0.07, 'box');
  k.box(0xb8402a, 0.36, 0.05, 0.32, 0, 0.66, 0.38);
  k.box(0xffd23f, 0.06, 0.06, 0.06, 0, 0.62, 0.55);
  if (v === 0) for (let i = 0; i < 3; i++) k.box(0xd9701e, 0.35, 0.04, 0.06, 0, 0.66, -0.25 + i * 0.16);
}

function dog(k, v) {
  const [fur, light] = v ? [0x8a5a3a, WHITE] : [0xd8893a, 0xfff2e0];
  k.box(fur, 0.36, 0.34, 0.8, 0, 0.56, -0.05);
  k.box(light, 0.3, 0.12, 0.5, 0, 0.41, 0.02);
  for (const x of [-0.12, 0.12]) for (const z of [0.25, -0.34]) { k.box(fur, 0.1, 0.42, 0.1, x, 0.21, z); k.box(light, 0.105, 0.08, 0.11, x, 0.04, z + 0.005); }
  k.box(fur, 0.32, 0.3, 0.3, 0, 0.86, 0.42);
  k.box(light, 0.2, 0.14, 0.18, 0, 0.78, 0.63);
  k.box(INK, 0.07, 0.05, 0.04, 0, 0.84, 0.72);
  k.box(0xff6f8a, 0.08, 0.02, 0.09, 0, 0.7, 0.66);
  for (const sx of [-1, 1]) {
    k.box(INK, 0.04, 0.05, 0.02, sx * 0.08, 0.92, 0.575);
    if (v) k.box(0x5a3a22, 0.05, 0.16, 0.1, sx * 0.17, 0.86, 0.4); // floppy ears
    else k.add('cone4', fur, 0.07, 0.15, 0.06, sx * 0.1, 1.08, 0.4);
  }
  k.box(0x3fb4c8, 0.38, 0.06, 0.34, 0, 0.7, 0.42);
  k.box(0xffd23f, 0.06, 0.06, 0.04, 0, 0.66, 0.6);
  if (v) k.beam(fur, [0, 0.68, -0.43], [0, 0.98, -0.6], 0.08, 'box');
  else { k.beam(fur, [0, 0.68, -0.43], [0, 1.0, -0.5], 0.08, 'box'); k.box(fur, 0.08, 0.08, 0.16, 0, 1.0, -0.42); }
}

/* Until a landmark's own model file has loaded, it borrows the nearest box build, so nothing ever shows as a sweet */
const BUILD_LIKE = { cntower: 'needle', seoultower: 'needle', grouse: 'mountain', andes: 'mountain', mtkenya: 'mountain', moonrock: 'mountain', diamondhead: 'volcano', olympus: 'volcano', maatmons: 'volcano', victoriafalls: 'waterfall',
  redspot: 'stadium', starring: 'ringworld', suncrystal: 'crystal', icespire: 'crystal', stormcrystal: 'crystal', templeheaven: 'pagoda', gyeongbok: 'pagoda', bayon: 'pagoda', brooklyn: 'redbridge', cruiseship: 'ship', tallship: 'ship',
  cityhall: 'tower', londoneye: 'ferris', poolbeg: 'lighthouse' };
const BUILD = {
  candy(k) {
    k.ball(0xff5fa2, 0.32, 0.26, 0.26, 0, 0.26, 0);
    for (const x of [-0.13, 0.13]) k.cyl(WHITE, 0.262, 0.07, x, 0.26, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) {
      k.cyl(0xff9cc8, 0.07, 0.12, s * 0.33, 0.26, 0, 0, 0, PI / 2);
      k.cone(0xff9cc8, 0.2, 0.26, s * 0.48, 0.26, 0, 0, 0, s * PI / 2);
    }
  },
  can(k) {
    k.cyl(0xe8344a, 0.33, 1, 0, 0.5, 0);
    k.cyl(WHITE, 0.335, 0.24, 0, 0.56, 0);
    k.cyl(0x2f8cff, 0.338, 0.06, 0, 0.56, 0);
    k.cyl(STEEL, 0.3, 0.05, 0, 1.02, 0);
    k.cyl(STEEL, 0.3, 0.05, 0, 0.0, 0);
    k.box(0xaab3bf, 0.12, 0.02, 0.07, 0, 1.05, 0.1);
    k.dot(0xffd23f, 0.08, 0, 0.3, 0.3);
  },
  onigiri(k) {
    k.add('rtri', 0xfbfbf4, 0.5, 0.5, 0.3, 0, 0, 0);
    k.box(0x1e3a2a, 0.44, 0.36, 0.56, 0, 0.12, 0);
    k.dot(0xff6f8a, 0.07, 0, 0.55, 0.3);
  },
  apple(k) {
    k.ball(0xe8202e, 0.5, 0.46, 0.5, 0, 0.46, 0);
    k.lo(0xa8101e, 0.12, 0.05, 0.12, 0, 0.9, 0);
    k.cyl(0x6b3a1e, 0.03, 0.22, 0.02, 1.0, 0, 0, 0, 0.2);
    k.lo(0x4fbf3a, 0.15, 0.03, 0.07, 0.14, 1.0, 0, 0, 0, -0.4);
    k.add('dot', 0xffb0b0, 0.1, 0.13, 0.04, -0.22, 0.65, 0.4);
  },
  teacup(k) {
    k.cyl(WHITE, 0.5, 0.06, 0, 0.03, 0);
    k.fr(WHITE, 0.24, 0.35, 0.42, 0, 0.27, 0);
    k.fr(0xff7ab8, 0.305, 0.34, 0.07, 0, 0.4, 0);
    k.cyl(0x8fbf3a, 0.32, 0.02, 0, 0.475, 0);
    k.add('torus', WHITE, 0.11, 0.11, 0.11, 0.36, 0.3, 0);
    k.add('dot', 0xff7ab8, 0.07, 0.07, 0.02, 0, 0.26, 0.31);
  },
  duck(k) {
    const Y = 0xffd21f, Y2 = 0xf2b800, O = 0xff8a1f;
    k.box(Y, 0.78, 0.46, 0.9, 0, 0.27, 0);
    k.box(Y, 0.46, 0.44, 0.42, 0, 0.74, 0.2);
    k.box(O, 0.26, 0.1, 0.2, 0, 0.68, 0.5);
    k.add('cone4', Y, 0.2, 0.3, 0.16, 0, 0.55, -0.48, -0.9);
    for (const s of [-1, 1]) { k.box(Y2, 0.06, 0.26, 0.5, s * 0.4, 0.32, -0.02); k.box(INK, 0.06, 0.08, 0.02, s * 0.12, 0.82, 0.415); k.box(BLUSH, 0.08, 0.05, 0.015, s * 0.19, 0.7, 0.413); }
  },
  sneaker(k) { // modelled toe +z, then turned so the toe points +x (reads better side-on)
    k.pre = new THREE.Matrix4().makeRotationY(PI / 2);
    k.box(WHITE, 0.42, 0.12, 1.05, 0, 0.06, 0);
    k.box(0x3fe0b5, 0.44, 0.04, 1.07, 0, 0.1, 0);
    k.ball(0xff4f6d, 0.2, 0.25, 0.48, 0, 0.21, -0.02);
    k.lo(WHITE, 0.19, 0.14, 0.2, 0, 0.17, 0.34);
    for (const z of [-0.1, 0.0, 0.1]) k.box(WHITE, 0.22, 0.03, 0.05, 0, 0.455, z);
    k.add('torus', 0x2a2f6b, 0.15, 0.15, 0.15, 0, 0.42, -0.25, PI / 2);
    k.box(WHITE, 0.43, 0.06, 0.3, 0, 0.26, -0.05, 0.5);
    k.box(0x3fe0b5, 0.1, 0.16, 0.05, 0, 0.38, -0.48);
  },
  frog(k) {
    const G = 0x5cd65a, L = 0xc8f59a;
    k.box(G, 0.8, 0.4, 0.72, 0, 0.26, 0);
    k.box(L, 0.6, 0.22, 0.04, 0, 0.2, 0.37);
    for (const s of [-1, 1]) {
      k.box(G, 0.24, 0.2, 0.22, s * 0.2, 0.52, 0.16);
      k.box(WHITE, 0.16, 0.14, 0.04, s * 0.2, 0.54, 0.28);
      k.box(INK, 0.07, 0.09, 0.02, s * 0.2, 0.54, 0.305);
      k.box(G, 0.2, 0.14, 0.4, s * 0.44, 0.1, -0.12);
      k.box(G, 0.14, 0.05, 0.16, s * 0.24, 0.025, 0.34);
      k.box(BLUSH, 0.1, 0.05, 0.015, s * 0.27, 0.34, 0.37);
    }
    k.box(0x2f7a3a, 0.3, 0.025, 0.02, 0, 0.3, 0.37);
  },
  pigeon(k) {
    const B = 0x9aa5b8, D = 0x6d788c;
    k.box(B, 0.42, 0.4, 0.72, 0, 0.4, -0.02);
    k.box(0x8a7ab8, 0.34, 0.28, 0.3, 0, 0.6, 0.22);
    k.box(0x48b89a, 0.36, 0.08, 0.32, 0, 0.66, 0.22);
    k.box(B, 0.3, 0.28, 0.28, 0, 0.84, 0.28);
    k.add('cone4', 0x3a3640, 0.04, 0.14, 0.04, 0, 0.8, 0.48, PI / 2);
    for (const s of [-1, 1]) {
      k.box(0xff8a1f, 0.02, 0.07, 0.07, s * 0.15, 0.87, 0.33);
      k.box(INK, 0.022, 0.035, 0.035, s * 0.152, 0.87, 0.34);
      k.box(D, 0.06, 0.28, 0.5, s * 0.23, 0.43, -0.06);
      k.box(0xff7a7a, 0.04, 0.2, 0.04, s * 0.08, 0.1, 0.02);
      k.box(0xff7a7a, 0.08, 0.02, 0.12, s * 0.08, 0.01, 0.06);
    }
    k.box(0x5a6475, 0.2, 0.05, 0.3, 0, 0.36, -0.5, -0.3);
  },
  flower(k) {
    k.fr(0xd9743a, 0.28, 0.36, 0.42, 0, 0.21, 0);
    k.cyl(0xe8844a, 0.39, 0.08, 0, 0.42, 0);
    k.cyl(0x5a3a22, 0.34, 0.02, 0, 0.465, 0);
    const T = [[0xff3b55, -0.13, 0.05, 1.05], [0xffd23f, 0.12, -0.04, 0.95], [0xff7ac8, 0.0, 0.12, 0.85]];
    for (const [c, x, z, h] of T) {
      k.beam(0x3fae3a, [x * 0.5, 0.45, z * 0.5], [x, h, z], 0.022);
      k.lo(c, 0.1, 0.13, 0.1, x, h + 0.08, z);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; k.cone(c, 0.045, 0.1, x + Math.cos(a) * 0.06, h + 0.2, z + Math.sin(a) * 0.06); }
    }
    for (const s of [-1, 1]) k.lo(0x4fbf3a, 0.05, 0.2, 0.025, s * 0.12, 0.62, 0.1, 0, 0, -s * 0.4);
  },
  mochi(k, v) {
    const c = [0xffc4dc, 0xc8f5c8, 0xfff2b8][v];
    k.ball(c, 0.5, 0.38, 0.5, 0, 0.38, 0);
    k.lo(c, 0.47, 0.14, 0.47, 0, 0.12, 0);
    k.eyes(0.17, 0.46, 0.43, 0.07);
    for (const s of [-1, 1]) k.add('dot', 0xff7aa2, 0.08, 0.04, 0.03, s * 0.3, 0.36, 0.39);
    k.lo(0x6b2a3a, 0.04, 0.03, 0.02, 0, 0.35, 0.475);
    k.lo(0x5cc46a, 0.2, 0.04, 0.1, 0.08, 0.76, 0, 0, 0.4, 0.3);
    k.dot(0xff5f8a, 0.06, -0.12, 0.76, 0.05);
  },
  teddy(k) {
    const b = 0xc8874a, l = 0xf0c79a;
    k.box(b, 0.56, 0.6, 0.44, 0, 0.44, 0);
    k.box(l, 0.34, 0.38, 0.03, 0, 0.42, 0.23);
    k.box(b, 0.56, 0.5, 0.46, 0, 0.98, 0);
    for (const s of [-1, 1]) {
      k.box(b, 0.17, 0.17, 0.1, s * 0.23, 1.27, 0); k.box(l, 0.09, 0.09, 0.02, s * 0.23, 1.27, 0.06);
      k.box(b, 0.16, 0.36, 0.16, s * 0.36, 0.52, 0.06, 0, 0, s * 0.45);
      k.box(b, 0.2, 0.18, 0.34, s * 0.16, 0.1, 0.12); k.box(l, 0.13, 0.12, 0.02, s * 0.16, 0.1, 0.3);
      k.box(INK, 0.06, 0.07, 0.02, s * 0.12, 1.04, 0.235);
      k.box(0xff3b55, 0.12, 0.09, 0.06, s * 0.08, 0.72, 0.23);
    }
    k.box(l, 0.22, 0.15, 0.1, 0, 0.9, 0.26);
    k.box(INK, 0.08, 0.05, 0.03, 0, 0.94, 0.32);
    k.box(0xd81e3a, 0.06, 0.06, 0.06, 0, 0.72, 0.25);
  },
  cat(k, v) { cat(k, v); },
  cone(k) {
    k.box(0xff7a1a, 0.7, 0.07, 0.7, 0, 0.035, 0);
    k.fr(0xff7a1a, 0.28, 0.04, 1.0, 0, 0.57, 0);
    k.fr(WHITE, 0.215, 0.16, 0.16, 0, 0.36 + 0.07, 0);
    k.fr(WHITE, 0.13, 0.075, 0.14, 0, 0.72, 0);
  },
  hydrant(k) {
    const r = 0xe8283a, d = 0xb81e2e;
    k.cyl(d, 0.3, 0.1, 0, 0.05, 0);
    k.cyl(r, 0.22, 0.7, 0, 0.45, 0);
    k.cyl(d, 0.25, 0.06, 0, 0.78, 0);
    k.add('hemi', r, 0.23, 0.2, 0.23, 0, 0.8, 0);
    k.cyl(d, 0.07, 0.1, 0, 1.03, 0);
    for (const s of [-1, 1]) { k.cyl(r, 0.09, 0.16, s * 0.27, 0.6, 0, 0, 0, PI / 2); k.cyl(STEEL, 0.1, 0.04, s * 0.36, 0.6, 0, 0, 0, PI / 2); }
    k.cyl(r, 0.11, 0.15, 0, 0.55, 0.27, PI / 2); k.cyl(STEEL, 0.12, 0.04, 0, 0.55, 0.35, PI / 2);
    k.cyl(WHITE, 0.225, 0.05, 0, 0.3, 0);
  },
  beachball(k) {
    const C = [0xff3b3b, WHITE, 0x2f8cff, 0xffd23f, WHITE, 0x3fd47a];
    for (let i = 0; i < 6; i++) k.add('wedge' + i, C[i], 1, 1, 1, 0, 1, 0);
    k.lo(WHITE, 0.2, 0.05, 0.2, 0, 2.0, 0);
  },
  dog(k, v) { dog(k, v); },
  puffball(k) {
    const W = WHITE, P = 0xe8e0ff;
    k.ball(W, 0.4, 0.36, 0.38, 0, 0.5, 0);
    const F = [[0.32, 0.6, 0, 0.24, P], [-0.32, 0.6, 0, 0.24, P], [0.2, 0.82, -0.05, 0.22, W], [-0.2, 0.82, -0.05, 0.22, W], [0, 0.9, -0.08, 0.22, P], [0.25, 0.38, -0.1, 0.24, W], [-0.25, 0.38, -0.1, 0.24, W], [0, 0.55, -0.28, 0.28, P]];
    for (const [x, y, z, r, c] of F) k.lo(c, r, r, r, x, y, z);
    k.eyes(0.14, 0.55, 0.34, 0.065);
    for (const s of [-1, 1]) {
      k.add('dot', 0xff9ab8, 0.07, 0.035, 0.03, s * 0.26, 0.45, 0.31);
      k.lo(0xffa0c0, 0.1, 0.06, 0.14, s * 0.16, 0.06, 0.1);
      k.lo(W, 0.08, 0.08, 0.08, s * 0.44, 0.42, 0.12);
    }
    k.lo(0x8a2a4a, 0.04, 0.035, 0.02, 0, 0.43, 0.37);
  },
  trashcan(k) {
    const g = 0x3fae6a, d = 0x2f8a52;
    k.fr(g, 0.32, 0.37, 0.9, 0, 0.45, 0);
    for (const y of [0.25, 0.6]) k.fr(d, 0.345, 0.36, 0.05, 0, y, 0);
    k.cyl(d, 0.42, 0.08, 0, 0.93, 0);
    k.add('hemi', g, 0.4, 0.12, 0.4, 0, 0.96, 0);
    k.box(d, 0.22, 0.06, 0.06, 0, 1.1, 0);
    k.add('dot', WHITE, 0.12, 0.12, 0.03, 0, 0.45, 0.34);
    k.add('dot', g, 0.06, 0.06, 0.03, 0, 0.45, 0.36);
  },
  mailbox(k) {
    const r = 0xe8283a;
    k.box(0x3a3f4a, 0.36, 0.25, 0.36, 0, 0.125, 0);
    k.box(r, 0.7, 1.0, 0.6, 0, 0.75, 0);
    k.add('cyl', r, 0.3, 0.7, 0.3, 0, 1.25, 0, 0, 0, PI / 2);
    k.box(0x22222a, 0.42, 0.05, 0.03, 0, 1.06, 0.3);
    k.box(r, 0.48, 0.06, 0.06, 0, 1.11, 0.31);
    k.box(WHITE, 0.32, 0.2, 0.02, 0, 0.76, 0.31);
    k.box(0x3a3f4a, 0.06, 0.06, 0.04, 0.25, 0.5, 0.31);
    k.box(0xb81e2e, 0.72, 0.06, 0.62, 0, 0.27, 0);
  },
  kid(k, v) { person(k, v, true); },
  scooter(k, v) { // long axis x
    const c = [0x5fe3c0, 0xff5a6a, 0xffe07a][v];
    for (const x of [-0.62, 0.62]) { k.add('cyl', TIRE, 0.25, 0.12, 0.25, x, 0.25, 0, PI / 2); k.add('cyl', STEEL, 0.1, 0.14, 0.1, x, 0.25, 0, PI / 2); }
    k.ball(c, 0.45, 0.3, 0.27, -0.38, 0.52, 0);
    k.box(c, 0.6, 0.08, 0.3, 0.05, 0.32, 0);
    k.box(c, 0.12, 0.7, 0.36, 0.5, 0.62, 0, 0, 0, 0.25);
    k.lo(c, 0.22, 0.1, 0.16, 0.62, 0.42, 0);
    k.beam(0x3a3f4a, [0.42, 1.0, -0.3], [0.42, 1.0, 0.3], 0.04);
    k.box(0x5a3a2a, 0.5, 0.1, 0.3, -0.35, 0.84, 0);
    for (const z of [-0.3, 0.3]) k.dot(STEEL, 0.05, 0.4, 1.12, z);
    k.lo(0xff3040, 0.04, 0.05, 0.08, -0.83, 0.55, 0);
    k.glow(() => k.lo(0xfff2a8, 0.06, 0.09, 0.09, 0.58, 0.95, 0));
  },
  person(k, v) { person(k, v, false); },
  bench(k) { // long axis x
    const w = 0xe08a3a, m = 0x3a3f4a;
    for (const z of [0.17, 0, -0.17]) k.box(w, 1.8, 0.06, 0.14, 0, 0.45, z);
    for (const y of [0.7, 0.88]) k.box(w, 1.8, 0.12, 0.05, 0, y, -0.29, -0.15);
    for (const s of [-1, 1]) {
      k.box(m, 0.07, 0.45, 0.07, s * 0.8, 0.22, 0.18);
      k.box(m, 0.07, 0.98, 0.07, s * 0.8, 0.49, -0.27, -0.1);
      k.box(m, 0.07, 0.05, 0.44, s * 0.8, 0.62, 0);
      k.box(m, 0.07, 0.2, 0.05, s * 0.8, 0.53, 0.2);
    }
  },
  vending(k) {
    const b = 0x2f6bff;
    k.box(b, 1.0, 1.8, 0.75, 0, 0.9, 0);
    k.box(0x4f8cff, 1.02, 0.16, 0.77, 0, 1.72, 0);
    k.glow(() => k.box(0xcff4ff, 0.66, 1.0, 0.02, -0.08, 1.15, 0.38));
    const D = [0xff4f6d, 0xffd23f, 0x3fd47a, 0xff7a1a, 0xb99cff];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      k.cyl(D[(r + c) % 5], 0.045, 0.16, -0.32 + c * 0.12, 0.82 + r * 0.31, 0.4);
      k.box(0xffd23f, 0.05, 0.025, 0.02, -0.32 + c * 0.12, 0.7 + r * 0.31, 0.4);
    }
    k.box(0x1d1e2e, 0.14, 0.36, 0.03, 0.38, 1.1, 0.38);
    k.box(0x1d1e2e, 0.6, 0.18, 0.03, -0.08, 0.35, 0.38);
    k.box(WHITE, 1.01, 0.06, 0.76, 0, 0.12, 0);
  },
  mascot(k) {
    const f = 0xb99cff, c = 0xfff0d8;
    k.box(f, 0.9, 0.95, 0.75, 0, 0.62, 0);
    k.box(c, 0.56, 0.6, 0.04, 0, 0.6, 0.39);
    k.add('star', 0xffd23f, 0.13, 0.13, 0.2, 0, 0.64, 0.42);
    k.box(f, 0.82, 0.72, 0.7, 0, 1.46, 0);
    for (const s of [-1, 1]) {
      k.box(f, 0.22, 0.22, 0.12, s * 0.33, 1.88, 0); k.box(c, 0.12, 0.12, 0.03, s * 0.33, 1.88, 0.06);
      k.box(f, 0.22, 0.46, 0.22, s * 0.56, 0.82, 0.04, 0, 0, s * 0.5);
      k.box(f, 0.3, 0.24, 0.42, s * 0.22, 0.12, 0.08); k.box(c, 0.18, 0.16, 0.03, s * 0.22, 0.12, 0.3);
      k.box(0xff7aa2, 0.14, 0.08, 0.02, s * 0.27, 1.34, 0.36);
      k.box(INK, 0.1, 0.13, 0.02, s * 0.16, 1.55, 0.36);
      k.box(WHITE, 0.035, 0.035, 0.022, s * 0.16 - 0.025, 1.58, 0.362);
    }
    k.box(c, 0.3, 0.18, 0.1, 0, 1.36, 0.38);
    k.box(INK, 0.1, 0.06, 0.04, 0, 1.42, 0.44);
    k.box(0xff4f6d, 0.86, 0.1, 0.74, 0, 1.12, 0);
  },
  cow(k) {
    const W = 0xf2f2f4, B = 0x24242a, P = 0xffb3c8;
    k.box(W, 0.8, 0.62, 1.4, 0, 1.0, 0);
    for (const [x, y, z, w, h, d] of [[0.405, 1.05, -0.2, 0.02, 0.36, 0.42], [-0.405, 0.95, 0.25, 0.02, 0.3, 0.36], [0.1, 1.315, 0.15, 0.38, 0.02, 0.3], [-0.405, 1.15, -0.45, 0.02, 0.24, 0.3], [0.405, 0.88, 0.42, 0.02, 0.2, 0.22], [-0.12, 1.315, -0.4, 0.28, 0.02, 0.36]]) k.box(B, w, h, d, x, y, z);
    for (const x of [-0.27, 0.27]) for (const z of [-0.52, 0.52]) { k.box(W, 0.14, 0.7, 0.14, x, 0.4, z); k.box(0xd8c8a0, 0.15, 0.08, 0.15, x, 0.04, z); }
    k.box(W, 0.4, 0.42, 0.42, 0, 1.22, 0.82);
    k.box(B, 0.2, 0.2, 0.02, 0.1, 1.3, 1.035);
    k.box(P, 0.36, 0.16, 0.12, 0, 1.06, 1.06);
    for (const s of [-1, 1]) {
      k.box(INK, 0.04, 0.04, 0.02, s * 0.1, 1.24, 1.04);
      k.box(INK, 0.03, 0.03, 0.02, s * 0.07, 1.07, 1.125);
      k.box(W, 0.14, 0.06, 0.06, s * 0.26, 1.34, 0.8);
      k.add('cone4', 0xe8d8a8, 0.04, 0.14, 0.04, s * 0.14, 1.5, 0.8);
    }
    k.box(P, 0.22, 0.1, 0.22, 0, 0.66, -0.2);
    k.beam(W, [0, 1.2, -0.7], [0, 0.72, -0.8], 0.05, 'box'); k.box(B, 0.08, 0.12, 0.08, 0, 0.66, -0.81);
    k.box(0xff3b55, 0.42, 0.06, 0.06, 0, 1.0, 0.7); k.box(0xffd23f, 0.1, 0.1, 0.08, 0, 0.92, 0.74);
  },
  car(k, v) { car(k, CAR_COLS[v], false); },
  taxi(k) { car(k, 0xffd21f, true); },
  lamppost(k) {
    const g = 0x2f4f4a;
    k.fr(g, 0.25, 0.12, 0.4, 0, 0.2, 0);
    k.cyl(g, 0.07, 3.0, 0, 1.6, 0);
    for (const s of [-1, 1]) {
      k.beam(g, [0, 2.9, 0], [s * 0.55, 3.15, 0], 0.04);
      k.cone(g, 0.24, 0.18, s * 0.58, 3.16, 0);
      k.glow(() => k.lo(0xfff2a8, 0.15, 0.12, 0.15, s * 0.58, 3.02, 0));
    }
    k.dot(0xffd23f, 0.09, 0, 3.15, 0);
    k.box(0xff5fa2, 0.03, 0.6, 0.32, 0.02, 2.2, 0.2);
    k.box(WHITE, 0.035, 0.12, 0.33, 0.02, 2.2, 0.2);
  },
  kiosk(k) {
    k.box(0xffe2b8, 2.4, 2.4, 1.0, 0, 1.2, -0.4);
    k.box(0xfff0d8, 2.4, 1.0, 1.0, 0, 0.5, 0.35);
    k.box(0xff8a5c, 2.42, 0.25, 1.02, 0, 0.12, 0.35);
    k.box(0xc8874a, 2.55, 0.08, 1.12, 0, 1.04, 0.35);
    for (const s of [-1, 1]) k.cyl(0xc8874a, 0.06, 1.4, s * 1.15, 1.75, 0.82);
    for (let i = 0; i < 6; i++) {
      k.box(i % 2 ? WHITE : 0xff4f6d, 0.42, 0.06, 1.45, -1.05 + i * 0.42, 2.45, 0.35, 0.3);
      k.lo(i % 2 ? WHITE : 0xff4f6d, 0.21, 0.12, 0.05, -1.05 + i * 0.42, 2.16, 1.05);
    }
    k.box(0x4fb6ff, 1.7, 0.5, 0.14, 0, 3.0, -0.2);
    for (let i = 0; i < 4; i++) k.dot(WHITE, 0.12, -0.54 + i * 0.36, 3.0, -0.12);
    const G = [0xff7a1a, 0xffd23f, 0x3fd47a, 0xff4f6d, 0xb99cff, 0x4fc8ff];
    for (let i = 0; i < 6; i++) (i % 2 ? k.lo(G[i], 0.13, 0.13, 0.13, -0.9 + i * 0.36, 1.2, 0.4) : k.box(G[i], 0.24, 0.3, 0.2, -0.9 + i * 0.36, 1.23, 0.4));
    for (const s of [-1, 1]) { k.lo(0xff3b3b, 0.15, 0.2, 0.15, s * 1.0, 2.0, 1.0); k.cyl(0xffd23f, 0.08, 0.05, s * 1.0, 2.2, 1.0); }
  },
  // three kinds of tree, each with layered, shaded leaves: a round leafy tree, a pine, and a tall poplar
  tree(k, v = 0) {
    const G = [0x3f9a3a, 0x4fae40, 0x62c24a, 0x7ad458], bark = 0x7a4a2a, bark2 = 0x5e3a20;
    if (v === 1) { // pine: a trunk and four stacked cones, darker at the bottom
      k.fr(bark, 0.22, 0.16, 1.2, 0, 0.6, 0);
      for (let l = 0; l < 4; l++) k.cone([0x2a7a3a, 0x33884a, 0x3d9650, 0x4aa65a][l], 1.5 - l * 0.32, 1.5, 0, 1.35 + l * 0.82, 0, 0, l * 0.5, 0);
      return; }
    if (v === 2) { // poplar: tall and narrow
      k.fr(bark, 0.18, 0.12, 1.4, 0, 0.7, 0);
      k.lo(G[0], 0.62, 1.5, 0.62, 0, 2.6, 0); k.lo(G[1], 0.55, 1.2, 0.55, 0.12, 3.0, 0.1); k.lo(G[2], 0.4, 0.8, 0.4, 0.05, 3.6, 0.12); return; }
    // round leafy tree: a trunk with two branches and a cloud of leaf clumps, darker underneath, brighter on top
    k.fr(bark, 0.28, 0.18, 1.8, 0, 0.9, 0); k.box(bark2, 0.5, 0.12, 0.5, 0, 0.06, 0);
    for (const sd of [-1, 1]) k.beam(bark, [0, 1.4, 0], [sd * 0.55, 2.1, sd * 0.15], 0.1, 'box');
    for (const [x, y, z, r, c] of [[0, 2.35, 0, 1.15, 0], [0.75, 2.2, 0.2, 0.8, 0], [-0.7, 2.25, -0.2, 0.85, 0], [0.1, 2.3, 0.75, 0.75, 1], [-0.2, 2.2, -0.7, 0.75, 1], [0.35, 2.95, 0.2, 0.8, 2], [-0.35, 3.0, -0.1, 0.75, 2], [0.05, 3.5, 0.05, 0.6, 3]]) k.lo(G[c], r, r * 0.85, r, x, y, z);
  },
  sakura(k) {
    k.cyl(0xffc8dc, 1.3, 0.03, 0, 0.015, 0);
    k.fr(0x6b4a3a, 0.24, 0.14, 1.9, 0, 0.95, 0);
    k.beam(0x6b4a3a, [0, 1.6, 0], [0.8, 2.3, 0.2], 0.1);
    k.beam(0x6b4a3a, [0, 1.7, 0], [-0.7, 2.4, -0.2], 0.1);
    for (const [x, y, z, r, c] of [[0, 2.6, 0, 1.0, 0xffb3d1], [0.85, 2.3, 0.3, 0.7, 0xff9cc4], [-0.8, 2.4, -0.2, 0.75, 0xffd1e3], [0.1, 3.3, 0, 0.66, 0xffd1e3], [-0.2, 2.2, 0.7, 0.55, 0xff9cc4], [0.4, 2.8, -0.6, 0.55, 0xffb3d1]]) k.ball(c, r, r * 0.9, r, x, y, z);
  },
  foodtruck(k) { // long axis x, cab +x, serving hatch on +z
    const cr = 0xfff0d8, m = 0x5fe3c0;
    k.box(cr, 3.4, 2.2, 2.0, -0.4, 1.6, 0);
    k.box(m, 3.42, 0.4, 2.02, -0.4, 0.75, 0);
    k.box(m, 1.1, 1.5, 1.9, 1.75, 1.2, 0);
    k.add('cyl', m, 0.4, 1.9, 0.4, 2.3, 0.85, 0, PI / 2);
    k.box(GLASS, 0.06, 0.6, 1.7, 2.32, 1.55, 0, 0, 0, 0.2);
    k.box(GLASS, 0.6, 0.45, 1.92, 1.75, 1.58, 0);
    k.box(0x2b2238, 1.8, 0.9, 0.04, -0.4, 1.75, 1.0);
    k.box(0xc8874a, 1.9, 0.06, 0.32, -0.4, 1.28, 1.13);
    for (let i = 0; i < 6; i++) k.box(i % 2 ? WHITE : 0xff5fa2, 0.32, 0.05, 0.7, -1.2 + i * 0.32, 2.4, 1.25, 0.35);
    k.cone(0xf2c27a, 0.32, 0.7, -0.4, 3.05, 0, PI);
    k.ball(0xff9cc4, 0.38, 0.34, 0.38, -0.4, 3.5, 0);
    k.dot(0xe8202e, 0.1, -0.4, 3.88, 0);
    for (const x of [1.6, -1.3]) for (const z of [-0.95, 0.95]) { k.add('cyl', TIRE, 0.4, 0.3, 0.4, x, 0.4, z, PI / 2); k.add('cyl', STEEL, 0.18, 0.32, 0.18, x, 0.4, z, PI / 2); }
    for (const z of [-0.6, 0.6]) k.lo(0xfff6c0, 0.06, 0.12, 0.15, 2.7, 0.95, z);
    for (let i = 0; i < 3; i++) k.dot([0xffd23f, 0xff7a1a, 0x3fd47a][i], 0.1, -0.9 + i * 0.5, 1.4, 1.2);
  },
  elephant(k) {
    const g = 0xa9b4d9, p = 0xffb3c8;
    k.box(g, 1.5, 1.3, 2.0, 0, 1.5, -0.1);
    for (const x of [-0.45, 0.45]) for (const z of [-0.65, 0.5]) { k.box(g, 0.44, 1.0, 0.44, x, 0.5, z); k.box(WHITE, 0.46, 0.08, 0.06, x, 0.06, z + 0.22); }
    k.box(g, 1.1, 1.0, 0.9, 0, 2.0, 0.95);
    for (const s of [-1, 1]) {
      k.box(g, 0.1, 0.95, 0.8, s * 0.72, 2.0, 0.6, 0, -s * 0.35, 0);
      k.box(p, 0.06, 0.7, 0.58, s * 0.69, 2.0, 0.66, 0, -s * 0.35, 0);
      k.add('cone4', 0xfffbe8, 0.07, 0.38, 0.07, s * 0.26, 1.62, 1.5, 1.3);
      k.box(INK, 0.1, 0.13, 0.02, s * 0.27, 2.2, 1.405);
      k.box(p, 0.18, 0.09, 0.02, s * 0.38, 1.94, 1.405);
    }
    k.beam(g, [0, 1.9, 1.4], [0, 1.4, 1.58], 0.34, 'box');
    k.beam(g, [0, 1.4, 1.58], [0, 0.95, 1.62], 0.28, 'box');
    k.beam(g, [0, 0.95, 1.62], [0, 0.9, 1.84], 0.24, 'box');
    k.beam(g, [0, 1.7, -1.1], [0, 1.15, -1.22], 0.08, 'box'); k.box(0x6a7090, 0.14, 0.18, 0.14, 0, 1.06, -1.24);
  },
  bus(k) { // long axis x
    const o = 0xff8a1f, c = 0xfff6e6;
    k.box(o, 10, 1.2, 2.5, 0, 1.05, 0);
    k.box(c, 10, 1.35, 2.5, 0, 2.3, 0);
    k.box(GLASS, 9.4, 0.85, 2.54, -0.2, 2.25, 0);
    for (let i = 0; i < 7; i++) k.box(c, 0.16, 0.86, 2.56, -4.0 + i * 1.3, 2.25, 0);
    k.box(GLASS, 0.06, 1.3, 2.2, 5.02, 2.05, 0);
    k.glow(() => k.box(0xffd23f, 0.06, 0.28, 1.5, 5.04, 2.82, 0));
    k.box(0xdfe3ea, 9.6, 0.16, 2.3, 0, 3.05, 0);
    k.box(0xdfe3ea, 2.2, 0.32, 1.4, -1.5, 3.25, 0);
    for (const x of [3.6, -0.6]) k.box(PANE, 0.95, 1.9, 0.05, x, 1.5, 1.26);
    for (const x of [-3.2, 3.2]) for (const z of [-1.15, 1.15]) { k.add('cyl', TIRE, 0.55, 0.35, 0.55, x, 0.55, z, PI / 2); k.add('cyl', STEEL, 0.25, 0.37, 0.25, x, 0.55, z, PI / 2); }
    for (const z of [-0.85, 0.85]) { k.lo(0xfff6c0, 0.06, 0.16, 0.22, 5.02, 0.95, z); k.lo(0xff3040, 0.06, 0.14, 0.2, -5.02, 0.95, z); }
    k.box(0x9aa3b0, 0.18, 0.25, 2.56, 5.05, 0.55, 0); k.box(0x9aa3b0, 0.18, 0.25, 2.56, -5.05, 0.55, 0);
    k.box(WHITE, 10.02, 0.14, 2.52, 0, 1.55, 0);
  },
  firetruck(k) { // long axis x
    const r = 0xe8283a;
    k.box(r, 2.2, 2.2, 2.5, 3.6, 1.6, 0);
    k.box(GLASS, 0.06, 0.8, 2.2, 4.72, 2.1, 0);
    k.box(GLASS, 1.6, 0.7, 2.54, 3.7, 2.15, 0);
    k.box(r, 6.6, 2.0, 2.5, -0.9, 1.5, 0);
    k.box(WHITE, 9.25, 0.2, 2.54, 0.45, 1.2, 0);
    for (let i = 0; i < 4; i++) for (const z of [-1.27, 1.27]) k.box(STEEL, 1.3, 0.9, 0.04, -3.4 + i * 1.5, 1.85, z);
    for (const z of [-0.45, 0.45]) k.box(STEEL, 7.4, 0.1, 0.1, -0.4, 2.85, z);
    for (let i = 0; i < 13; i++) k.box(STEEL, 0.08, 0.08, 0.9, -4.0 + i * 0.6, 2.85, 0);
    k.cyl(0xb81e2e, 0.55, 0.3, -3.6, 2.65, 0);
    k.glow(() => { k.box(0xff3040, 0.5, 0.2, 0.5, 3.6, 2.8, -0.55); k.box(0x3fa0ff, 0.5, 0.2, 0.5, 3.6, 2.8, 0.55); });
    for (const x of [3.4, -1.6, -3.0]) for (const z of [-1.15, 1.15]) { k.add('cyl', TIRE, 0.55, 0.35, 0.55, x, 0.55, z, PI / 2); k.add('cyl', STEEL, 0.25, 0.37, 0.25, x, 0.55, z, PI / 2); }
    k.box(STEEL, 0.2, 0.3, 2.56, 4.75, 0.6, 0);
    for (const z of [-0.85, 0.85]) k.lo(0xfff6c0, 0.06, 0.16, 0.22, 4.72, 1.0, z);
    k.add('cyl', 0xffd23f, 0.45, 0.6, 0.45, -2.0, 2.6, 0, PI / 2);
  },
  house(k) {
    const w = 0xfff0d8;
    k.box(0xb8b0a8, 6.3, 0.3, 5.3, 0, 0.15, 0);
    k.box(w, 6, 3.2, 5, 0, 1.75, 0);
    k.add('prism', w, 3.0, 2.0, 5.0, 0, 3.35, 0);
    k.add('prism', 0xe8504a, 3.5, 2.4, 5.8, 0, 3.2, 0);
    k.box(0x9a5a3a, 0.6, 1.5, 0.6, 1.6, 4.7, -1.0);
    k.box(0x8a4a2a, 1.0, 1.9, 0.08, 0, 1.25, 2.52);
    k.dot(0xffd23f, 0.07, 0.35, 1.25, 2.58);
    k.box(0xb8b0a8, 1.4, 0.15, 0.5, 0, 0.32, 2.7);
    for (const s of [-1, 1]) {
      k.box(WHITE, 1.2, 1.1, 0.06, s * 1.8, 1.9, 2.52); k.box(PANE, 1.0, 0.9, 0.08, s * 1.8, 1.9, 2.53);
      k.box(WHITE, 0.06, 0.9, 0.1, s * 1.8, 1.9, 2.54);
      k.box(0x3fae3a, 1.2, 0.2, 0.25, s * 1.8, 1.27, 2.6);
      for (let i = 0; i < 3; i++) k.dot([0xff4f6d, 0xffd23f, 0xff7ac8][i], 0.1, s * 1.8 - 0.4 + i * 0.4, 1.42, 2.65);
      k.box(WHITE, 0.06, 1.1, 1.2, s * 3.02, 1.9, 0); k.box(PANE, 0.08, 0.9, 1.0, s * 3.03, 1.9, 0);
    }
    k.add('cyl', WHITE, 0.45, 0.06, 0.45, 0, 4.15, 2.52, PI / 2); k.add('cyl', PANE, 0.36, 0.08, 0.36, 0, 4.15, 2.53, PI / 2);
  },
  tram(k) { // long axis x
    const g = 0x3fae6a, c = 0xfff6e6;
    k.box(g, 11, 1.1, 2.4, 0, 0.95, 0);
    k.box(c, 11, 1.2, 2.4, 0, 2.1, 0);
    k.box(GLASS, 10.6, 0.8, 2.44, 0, 2.1, 0);
    for (let i = 0; i < 9; i++) k.box(c, 0.16, 0.82, 2.46, -4.8 + i * 1.2, 2.1, 0);
    for (const s of [-1, 1]) {
      k.add('cyl', g, 0.5, 1.1, 1.2, s * 5.5, 0.95, 0);
      k.add('cyl', c, 0.5, 1.2, 1.2, s * 5.5, 2.1, 0);
      k.add('cyl', GLASS, 0.52, 0.8, 1.22, s * 5.5, 2.1, 0);
      k.add('cyl', 0xdfe3ea, 0.48, 0.2, 1.1, s * 5.5, 2.8, 0);
      k.glow(() => k.dot(0xfff6c0, 0.14, s * 6.0, 1.15, 0));
    }
    k.box(0xdfe3ea, 11, 0.2, 2.2, 0, 2.8, 0);
    k.box(WHITE, 11.02, 0.14, 2.42, 0, 1.5, 0);
    k.beam(0x3a3f4a, [-0.8, 2.9, 0], [0, 3.6, 0], 0.05); k.beam(0x3a3f4a, [0.8, 2.9, 0], [0, 3.6, 0], 0.05);
    k.box(0x3a3f4a, 0.1, 0.06, 1.4, 0, 3.62, 0);
    for (const x of [-3.8, -2.8, 2.8, 3.8]) for (const z of [-1.0, 1.0]) k.add('cyl', TIRE, 0.36, 0.2, 0.36, x, 0.36, z, PI / 2);
    for (const x of [-3.3, 3.3]) k.box(0x3a3f4a, 1.6, 0.4, 2.0, x, 0.42, 0);
    k.box(PANE, 0.9, 1.6, 0.05, 1.5, 1.6, 1.21);
  },
  shop(k) {
    const w = 0xfff0d8;
    k.box(w, 7, 6.4, 6, 0, 3.2, 0);
    k.box(0x9aa3b0, 7.1, 0.3, 6.1, 0, 0.15, 0);
    for (const s of [-1, 1]) k.box(0xcff4ff, 2.4, 1.8, 0.06, s * 2.0, 1.4, 3.02);
    k.box(PANE, 1.2, 2.2, 0.06, 0, 1.4, 3.02);
    k.box(0x5a3a2a, 1.3, 0.1, 0.08, 0, 2.55, 3.03);
    for (let i = 0; i < 9; i++) k.box(i % 2 ? WHITE : 0x3fae6a, 0.8, 0.06, 1.3, -3.2 + i * 0.8, 2.95, 3.55, 0.35);
    for (let i = 0; i < 9; i++) k.lo(i % 2 ? WHITE : 0x3fae6a, 0.4, 0.2, 0.06, -3.2 + i * 0.8, 2.62, 4.18);
    k.box(0xff5a4a, 6, 0.8, 0.15, 0, 3.75, 3.08);
    for (let i = 0; i < 5; i++) k.add('dot', WHITE, 0.22, 0.22, 0.05, -1.6 + i * 0.8, 3.75, 3.17);
    for (let i = 0; i < 3; i++) {
      const x = -2.2 + i * 2.2;
      k.box(WHITE, 1.3, 1.3, 0.06, x, 5.0, 3.02); k.box(PANE, 1.1, 1.1, 0.08, x, 5.0, 3.03);
      k.box(0x3fae3a, 1.3, 0.2, 0.3, x, 4.3, 3.15);
      k.box(WHITE, 0.06, 1.3, 1.3, 3.52, 5.0, -2 + i * 2); k.box(PANE, 0.08, 1.1, 1.1, 3.53, 5.0, -2 + i * 2);
    }
    k.box(0xe8dcc8, 7.3, 0.35, 6.3, 0, 6.55, 0);
    k.box(0xb8bec8, 1.1, 0.7, 0.8, 2, 7.05, -1);
    for (const s of [-1, 1]) { k.box(0xc8874a, 1.0, 0.5, 0.6, s * 2.6, 0.25, 3.5); for (let i = 0; i < 3; i++) k.dot(s < 0 ? 0xff7a1a : 0x3fd47a, 0.15, s * 2.6 - 0.3 + i * 0.3, 0.6, 3.5); }
  },
  whale(k) {
    const b = 0x4f8cff, l = 0xdfe9ff, sp = 0xbfeaff;
    k.box(b, 2.4, 1.7, 3.6, 0, 1.0, 0);
    k.box(l, 2.0, 0.7, 3.2, 0, 0.42, 0.25);
    k.beam(b, [0, 1.2, -1.8], [0, 1.5, -2.6], 0.8, 'box', 0.5);
    for (const s of [-1, 1]) {
      k.box(b, 1.3, 0.16, 0.6, s * 0.6, 1.65, -2.75, 0, -s * 0.35, s * 0.25);
      k.box(b, 0.8, 0.12, 0.5, s * 1.45, 0.6, 0.5, 0, 0, s * 0.5);
      k.box(BLUSH, 0.3, 0.16, 0.03, s * 0.8, 0.95, 1.815);
      k.box(INK, 0.22, 0.28, 0.03, s * 0.75, 1.25, 1.815);
      k.box(WHITE, 0.07, 0.07, 0.035, s * 0.75 - 0.05, 1.31, 1.82);
    }
    k.box(0x1d3a7a, 0.9, 0.08, 0.03, 0, 0.82, 1.815);
    k.box(sp, 0.18, 0.6, 0.18, 0, 2.15, 0.3);
    for (const [x, y, r] of [[0, 2.6, 0.32], [-0.3, 2.45, 0.24], [0.3, 2.45, 0.24], [-0.5, 2.25, 0.18], [0.5, 2.25, 0.18]]) k.box(sp, r, r, r, x, y, 0.3);
  },
  shrine(k) {
    const R = 0xe8283a, K = 0x2a2a30;
    for (const s of [-1, 1]) { k.cyl(R, 0.35, 7, s * 3, 3.5, 0); k.cyl(K, 0.45, 0.6, s * 3, 0.3, 0); }
    k.box(K, 9.5, 0.5, 0.9, 0, 7.45, 0);
    for (const s of [-1, 1]) k.box(K, 1.3, 0.45, 0.92, s * 4.7, 7.6, 0, 0, 0, -s * 0.25);
    k.box(R, 9.0, 0.4, 0.8, 0, 7.0, 0);
    k.box(R, 8.2, 0.45, 0.5, 0, 5.8, 0);
    k.box(0xffc928, 0.85, 1.3, 0.15, 0, 6.4, 0.05);
    k.box(K, 0.65, 1.1, 0.2, 0, 6.4, 0.1);
  },
  apartment(k) {
    const c = 0xbfe3ff, rail = WHITE;
    k.box(c, 8, 12, 6, 0, 6, 0);
    k.box(0x8fb8d8, 8.1, 0.6, 6.1, 0, 0.3, 0);
    k.box(0x5a4a3a, 1.4, 2.2, 0.06, 0, 1.4, 3.02);
    const towel = [0xff5fa2, 0xffd23f, 0x3fd47a, 0xff7a1a];
    for (let f = 0; f < 3; f++) {
      const y = 3.4 + f * 3;
      for (let i = 0; i < 3; i++) { k.box(PANE, 1.5, 1.6, 0.06, -2.6 + i * 2.6, y + 1.1, 3.02); k.box(PANE, 0.06, 1.4, 1.4, 4.02, y + 1.1, -1.5 + i * 1.5); k.box(PANE, 0.06, 1.4, 1.4, -4.02, y + 1.1, -1.5 + i * 1.5); }
      k.box(0xe8f2ff, 7.8, 0.18, 1.1, 0, y, 3.5);
      k.box(rail, 7.8, 0.75, 0.08, 0, y + 0.45, 4.02);
      k.box(towel[f], 0.6, 0.5, 0.05, -2 + f * 1.6, y + 0.65, 4.07);
    }
    for (let i = 0; i < 3; i++) k.box(PANE, 1.5, 1.4, 0.06, -2.6 + i * 2.6, 1.6, 3.02);
    k.box(0xe8f2ff, 8.3, 0.3, 6.3, 0, 12.15, 0);
    k.cyl(0xdfe3ea, 0.8, 1.4, -2, 13.0, -1);
    k.box(0xb8bec8, 1.0, 0.6, 0.8, 2, 12.6, -1.5);
  },
  watertower(k) {
    const t = 0x8fc8e8, d = 0x5a8ab0, w = 0x8a5a3a;
    k.cyl(t, 2, 2.6, 0, 7.4, 0);
    k.cone(d, 2.25, 1.2, 0, 9.3, 0);
    k.dot(0xffd23f, 0.2, 0, 9.95, 0);
    for (const y of [6.5, 8.3]) k.cyl(d, 2.04, 0.16, 0, y, 0);
    k.cyl(0x3a3f4a, 2.35, 0.12, 0, 6.05, 0);
    const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (const [a, b] of P) k.beam(w, [a * 1.8, 0, b * 1.8], [a * 1.3, 6.1, b * 1.3], 0.18, 'box');
    for (let i = 0; i < 4; i++) {
      const [a, b] = P[i], [c, d2] = P[(i + 1) % 4];
      k.beam(w, [a * 1.7, 1.0, b * 1.7], [c * 1.45, 4.5, d2 * 1.45], 0.07, 'box');
      k.beam(w, [c * 1.7, 1.0, d2 * 1.7], [a * 1.45, 4.5, b * 1.45], 0.07, 'box');
    }
    k.add('dot', WHITE, 0.6, 0.6, 0.1, 0, 7.4, 2.0);
    k.add('dot', 0xff5fa2, 0.3, 0.3, 0.1, 0, 7.4, 2.05);
  },
  lighthouse(k) {
    const R = 0xe8283a;
    k.box(0xfff0d8, 3.2, 1.6, 3.2, 0, 0.8, 0);
    k.add('prism', R, 1.8, 0.9, 3.4, 0, 1.6, 0, 0, PI / 2, 0);
    const n = 5, H = 10;
    for (let i = 0; i < n; i++) {
      const y0 = (i * H) / n, r0 = 1.4 - (0.5 * y0) / H, r1 = 1.4 - (0.5 * (y0 + H / n)) / H;
      k.fr(i % 2 ? WHITE : R, r0, r1, H / n, 0, y0 + H / n / 2, 0);
    }
    k.cyl(0x3a3f4a, 1.25, 0.22, 0, 10.1, 0);
    k.add('ring', 0x3a3f4a, 1.15, 1.15, 3, 0, 10.6, 0, PI / 2);
    k.glow(() => k.cyl(0xfff2a8, 0.7, 1.0, 0, 10.7, 0));
    k.add('hemi', R, 0.85, 0.7, 0.85, 0, 11.2, 0);
    k.cone(R, 0.12, 0.6, 0, 12.1, 0);
    k.box(0x5a3a2a, 0.7, 1.2, 0.1, 0, 0.6, 1.62);
    for (const y of [3.5, 6.5]) k.box(GLASS, 0.4, 0.6, 0.1, 0, y, 1.38 - y * 0.05);
  },
  ship(k) { // long axis x, bow +x
    const R = 0xe8283a, N = 0x2a3a7a, W = WHITE;
    k.box(R, 12, 1.0, 3.4, 0, 0.5, 0);
    k.box(N, 12, 1.4, 3.4, 0, 1.7, 0);
    k.add('tri', R, 1.96, 1.0, 3.0, 7.5, 0.5, 0, 0, PI / 2, 0);
    k.add('tri', N, 1.96, 1.4, 3.0, 7.5, 1.7, 0, 0, PI / 2, 0);
    k.add('cyl', N, 1.0, 1.4, 1.7, -6, 1.7, 0); k.add('cyl', R, 1.0, 1.0, 1.7, -6, 0.5, 0);
    k.box(W, 12.1, 0.15, 3.45, 0, 2.4, 0);
    for (let i = 0; i < 9; i++) for (const z of [-1.71, 1.71]) k.add('dot', W, 0.16, 0.16, 0.05, -5 + i * 1.3, 1.7, z);
    k.box(W, 7, 1.3, 3.0, -0.5, 3.05, 0);
    k.box(GLASS, 7.02, 0.42, 3.02, -0.5, 3.15, 0);
    k.box(W, 5, 1.2, 2.6, -0.8, 4.3, 0);
    k.box(GLASS, 5.02, 0.4, 2.62, -0.8, 4.35, 0);
    k.box(W, 2.2, 1.0, 2.8, 1.8, 5.4, 0);
    k.box(GLASS, 0.05, 0.4, 2.4, 2.92, 5.5, 0);
    k.cyl(0xffd23f, 0.55, 1.8, -2.6, 5.8, 0);
    k.cyl(R, 0.57, 0.35, -2.6, 6.2, 0);
    k.cyl(0x22222a, 0.57, 0.2, -2.6, 6.65, 0);
    for (const x of [-2.5, 0.5]) for (const z of [-1.6, 1.6]) k.lo(0xff7a1a, 0.7, 0.28, 0.28, x, 3.95, z);
    k.cyl(0x3a3f4a, 0.05, 2.0, 1.8, 6.9, 0);
    k.box(0x3fa0ff, 0.6, 0.35, 0.03, 2.1, 7.6, 0);
  },
  ferris(k) { // wheel plane is xy, faces +z
    const H = 8.5, R = 7;
    k.box(0xb8bec8, 10, 0.3, 3.2, 0, 0.15, 0);
    for (const z of [-0.45, 0.45]) {
      k.add('ring', WHITE, R, R, R, 0, H, z);
      k.add('ring', 0xff5fa2, R * 0.55, R * 0.55, R * 0.55, 0, H, z);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.beam(WHITE, [0, H, z], [Math.cos(a) * R, H + Math.sin(a) * R, z], 0.08, 'box'); }
      for (const s of [-1, 1]) k.beam(0x8a8fa0, [s * 3.2, 0.3, z * 2.2], [0, H, z * 1.6], 0.28, 'box');
    }
    k.add('cyl', 0xffd23f, 0.7, 1.6, 0.7, 0, H, 0, PI / 2);
    const C = [0xff4f6d, 0xffd23f, 0x3fd47a, 0x4fb6ff, 0xb99cff, 0xff7a1a];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, x = Math.cos(a) * R, y = H + Math.sin(a) * R;
      k.box(C[i % 6], 1.5, 1.3, 1.3, x, y - 1.0, 0);
      k.box(PANE, 1.52, 0.45, 1.32, x, y - 0.85, 0);
      k.add('cyl6', C[i % 6], 0.8, 0.2, 0.7, x, y - 0.3, 0);
    }
    k.box(0xff5fa2, 1.6, 1.4, 1.4, 3.8, 0.85, 1.2);
    k.add('prism', WHITE, 0.95, 0.5, 1.6, 3.8, 1.55, 1.2);
  },
  moviestar(k) { person(k, 1, false, look(0xffdcc4, 0xffd23f, 0x1d1e2e, 0xf2d06a, 'long', { outfit: 'dress', glasses: true })); k.box(0xff3e6e, 0.5, 0.05, 0.5, 0, 0.03, 0); },
  cop(k) { person(k, 0, false, look(0xd59a6a, 0x1d2a5a, 0x1d2a5a, 0x161212, 'short', { outfit: 'suit' })); k.box(0xffd23f, 0.1, 0.1, 0.02, 0.12, 1.25, 0.14); hat(k, 0x1d2a5a, 0.4, 0.12, 0.5); },
  worker(k) { person(k, 3, false, look(0xf1c09a, 0xff7a1a, 0x2a3a7a, 0x3a2418, 'short')); for (const y of [1.0, 1.25]) k.box(0xe8ff4a, 0.47, 0.05, 0.3, 0, y, 0); hat(k, 0xffd23f, 0.42, 0.16, 0.5); },
  filmcamera(k) { // a big movie camera on a tripod, film reels on top
    for (const a of [0, 2.1, 4.2]) k.box(0x3a3f4a, 0.08, 1.5, 0.08, Math.sin(a) * 0.35, 0.7, Math.cos(a) * 0.35, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
    k.box(0x1d1e2e, 0.6, 0.55, 1.0, 0, 1.6, 0); k.cyl(0x2a2f3a, 0.22, 0.4, 0, 1.6, 0.65, PI / 2); k.cyl(0x9ff3ff, 0.16, 0.05, 0, 1.6, 0.86, PI / 2);
    for (const z of [-0.3, 0.25]) k.cyl(0x2a2f3a, 0.32, 0.1, 0, 2.15, z, 0, 0, PI / 2);
  },
  policecar(k) { car(k, 0x1d1e2e, false); k.box(0xffffff, 1.8, 0.62, 1.74, 0.1, 0.9, 0); k.box(0xff3040, 0.3, 0.16, 0.6, -0.3, 1.99, -0.33); k.box(0x3f7aff, 0.3, 0.16, 0.6, -0.3, 1.99, 0.33); },
  dinosaur(k) { // a big green T. rex roaring on the sidewalk
    const g = 0x4f9a3a, d = 0x3a7a2a;
    for (const s of [-1, 1]) { k.box(d, 0.9, 2.4, 1.1, s * 0.9, 1.2, -0.3); k.box(d, 1.1, 0.4, 1.6, s * 0.9, 0.2, 0.1); }
    k.box(g, 2.6, 2.6, 4.2, 0, 3.4, -0.2, -0.35); k.box(g, 1.6, 1.4, 4.4, 0, 2.6, -3.8, 0.3);
    k.box(g, 1.8, 2.2, 1.6, 0, 5.2, 1.6, -0.3); k.box(g, 1.9, 1.5, 2.8, 0, 6.4, 2.6); k.box(d, 1.7, 0.5, 2.4, 0, 5.4, 2.9);
    for (const x of [-0.5, -0.15, 0.2, 0.5]) k.box(0xffffff, 0.14, 0.3, 0.14, x, 5.75, 3.9);
    for (const s of [-1, 1]) { k.box(0xffd23f, 0.12, 0.3, 0.3, s * 0.96, 6.7, 3.1); k.box(d, 0.3, 0.9, 0.3, s * 1.2, 3.9, 1.6, 0.6); }
  },
  policehq(k) { // a big white headquarters with a glass front and a row of flags
    k.box(0xf4f4f0, 30, 16, 14, 0, 8, 0); k.box(GLASS, 26, 11, 0.2, 0, 7, 7.05); for (let i = 0; i < 6; i++) k.box(0xe0e0e0, 0.4, 11, 0.4, -12.5 + i * 5, 7, 7.2);
    k.box(0x1d2a5a, 12, 1.6, 0.3, 0, 14.4, 7.2); for (let i = 0; i < 3; i++) { k.cyl(0xc0c4cc, 0.12, 7, -6 + i * 6, 3.5, 10); k.box([0xd8302f, 0xffffff, 0x3a5ad8][i], 1.6, 1, 0.08, -5.2 + i * 6, 6.4, 10); }
  },
  // Tokyo: an original giant city-stomping monster, a chunky teal lizard with pink crystal back spikes and big goofy eyes
  kaiju(k) {
    const sk = 0x3aa890, bel = 0xd8e8a0, sp = 0xff6fc3;
    k.box(sk, 9, 12, 8, 0, 11, 0); k.box(bel, 6, 9, 0.6, 0, 10, 4.1); // body and belly
    for (const sx of [-1, 1]) { k.box(sk, 3.6, 6, 4, sx * 3.2, 3, 0.5); k.box(0xf4f4f4, 1, 0.8, 1.2, sx * 3.2, 0.4, 3); k.box(sk, 2, 5, 2, sx * 5.4, 12, 2, -0.6, 0, sx * 0.5); } // legs, claws, arms
    k.box(sk, 7, 6, 7, 0, 20, 1.5); k.box(sk, 6, 2.6, 4, 0, 18.4, 5.5); k.box(0xc83a5a, 5, 0.8, 3, 0, 18.6, 6); // head, snout, open mouth
    for (const sx of [-1, 1]) { k.box(0xffffff, 1.9, 2.1, 0.3, sx * 1.8, 21.6, 5.05); k.box(0x1d1530, 1, 1.4, 0.32, sx * 1.8, 21.4, 5.1); k.box(0xffffff, 0.4, 0.4, 0.34, sx * 1.8 - 0.25, 21.9, 5.12); for (const tx of [-1.5, 0, 1.5]) k.box(0xffffff, 0.5, 0.7, 0.5, tx, 17.9, 6.8 + sx * 0); }
    for (let i = 0; i < 6; i++) k.add('cone', sp, 1.4 - i * 0.08, 2.6 - i * 0.2, 1.4, 0, 22.5 - i * 3, -3.2 - i * 0.6 * (i > 3 ? 1 : 0.4)); // crystal spikes down the back
    k.box(sk, 4, 3, 10, 0, 3, -8, 0.2, 0, 0); k.box(sk, 2.4, 2, 6, 0, 1.5, -15, 0.35, 0, 0); // tail
  },
  // Moscow: nine swirly onion domes on a red brick church
  basils(k) {
    k.box(0xb03a2e, 22, 8, 16, 0, 4, 0); k.box(0xf4e8d0, 22.4, 0.6, 16.4, 0, 8.2, 0);
    const domes = [[0, 0, 14, 0x3a9a5a, 0xffd23f], [-7, -4, 9, 0xffd23f, 0x3a6ad8], [7, -4, 9, 0x3a6ad8, 0xffffff], [-7, 4, 9, 0xd8302f, 0xffffff], [7, 4, 9, 0x3a9a5a, 0xffd23f], [0, -6, 8, 0xff7a1a, 0x3a9a5a], [0, 6, 8, 0x8a4ad8, 0xffd23f], [-10, 0, 7, 0x3a6ad8, 0xd8302f], [10, 0, 7, 0xd8302f, 0x3a9a5a]];
    for (const [x, z, h, a, b] of domes) { k.cyl(0xc85a44, 1.6, h, x, 8 + h / 2, z); k.add('ball', a, 2.4, 2.6, 2.4, x, 8 + h + 1.8, z); for (let i = 0; i < 3; i++) k.box(b, 4.9, 0.35, 0.35, x, 8 + h + 1.2 + i * 0.8, z, 0, i * 1.05, 0.4); k.add('cone', a, 1.2, 2.2, 1.2, x, 8 + h + 4.3, z); k.box(0xffd23f, 0.2, 1.4, 0.2, x, 8 + h + 5.9, z); }
  },
  // Moscow: a giant wedding-cake tower with a gold star spire
  stalintower(k) {
    const c = 0xe8dcc8, d = 0xb8a890; k.box(c, 30, 12, 10, 0, 6, 0); k.box(c, 16, 26, 12, 0, 13, 0); k.box(c, 10, 8, 10, 0, 30, 0); k.box(c, 7, 6, 7, 0, 37, 0);
    for (let y = 2; y < 26; y += 2.4) k.box(d, 16.2, 0.3, 12.2, 0, y, 0); for (const x of [-12, 12]) k.box(c, 5, 16, 5, x, 8, 0);
    k.add('cone', d, 3, 10, 3, 0, 45, 0); k.add('ball', 0xffd23f, 1.2, 1.2, 1.2, 0, 50.5, 0);
  },
  matryoshkabig(k) { doll(k, 4.5, 0xd8302f); },
  matryoshka(k) { doll(k, 1, [0xd8302f, 0x3a6ad8, 0x3a9a5a, 0xffd23f][Math.floor(Math.random() * 4)]); },
  // Rome: a giant white marble statue on a plinth
  david(k) {
    const m = 0xf4f2ec; k.box(0xd8d4c8, 4, 3, 4, 0, 1.5, 0);
    for (const s of [-1, 1]) k.box(m, 0.9, 4.4, 1, s * 0.6, 5.2, 0, 0, 0, s * 0.05);
    k.box(m, 2.6, 3.6, 1.4, 0, 9, 0); k.box(m, 0.7, 3.4, 0.7, -1.7, 8.8, 0, 0, 0, 0.1); k.box(m, 0.7, 2.6, 0.7, 1.6, 10, 0.3, 0.9, 0, -0.5);
    k.box(m, 0.8, 0.8, 0.8, 0, 11.2, 0); k.box(m, 1.5, 1.8, 1.5, 0, 12.4, 0); k.box(0xe4ded0, 1.7, 0.8, 1.7, 0, 13.3, -0.1);
  },
  soldier(k) { person(k, 0, false, look(0xd59a6a, 0x5a6a3a, 0x5a6a3a, 0x161212, 'short')); hat(k, 0x4a5a2a, 0.44, 0.2, 0.5); },
  tank(k) { // long axis x
    const g = 0x5a6a3a, d = 0x3a4428; k.box(g, 4.2, 1.1, 2.6, 0, 1.0, 0); for (const z of [-1.2, 1.2]) k.box(d, 4.6, 1.0, 0.7, 0, 0.5, z);
    k.box(g, 2.0, 0.9, 1.8, -0.2, 2.0, 0); k.cyl(d, 0.18, 3.2, 1.9, 2.1, 0, 0, 0, Math.PI / 2); k.box(0xffffff, 0.5, 0.5, 0.05, -0.2, 2.0, 0.92);
  },
  // Los Angeles: the tallest tower downtown, a round glass shaft stepping in near the top under a glowing crown
  usbank(k) {
    const g = 0x7aa6c8, l = 0xdfe9ff;
    k.box(0xb8bec8, 12, 0.6, 12, 0, 0.3, 0);
    k.cyl(g, 4.6, 30, 0, 15, 0); for (let i = 1; i < 10; i++) k.cyl(l, 4.68, 0.22, 0, i * 3, 0);
    k.cyl(0x6a94b8, 3.9, 6, 0, 33, 0); k.cyl(0x5a84a8, 3.2, 4, 0, 38, 0);
    k.glow(() => k.cyl(0xfff1b0, 3.4, 0.6, 0, 40.3, 0));
    k.box(0xe04848, 5.5, 1.4, 0.15, 0, 26, 4.62);
  },
  // Los Angeles: a hotel of round glass towers, four around one taller one
  bonaventure(k) {
    const g = 0x9fb8c8, l = 0xe8eef4;
    k.box(0xc8b8a0, 18, 5, 18, 0, 2.5, 0);
    for (const [x, z] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) { k.cyl(g, 3.2, 22, x, 13, z); for (let i = 1; i < 7; i++) k.cyl(l, 3.26, 0.2, x, 5 + i * 3, z); }
    k.cyl(g, 3.6, 26, 0, 15, 0); k.cyl(0x6a8aa0, 3.8, 0.8, 0, 28.4, 0);
  },
  tower(k) {
    const g = 0x6fa8dc, l = 0xdfe9ff;
    k.box(0xb8bec8, 8, 0.5, 8, 0, 0.25, 0);
    k.box(g, 7, 18, 7, 0, 9, 0);
    for (let i = 1; i < 6; i++) k.box(l, 7.12, 0.25, 7.12, 0, i * 3, 0);
    for (const x of [-3.5, 3.5]) for (const z of [-3.5, 3.5]) k.box(l, 0.45, 18, 0.45, x, 9, z);
    for (const s of [-1, 0, 1]) k.box(l, 0.15, 18, 0.1, s * 1.75, 9, 3.52);
    k.box(0x5a8ab0, 5, 3, 5, 0, 19.5, 0);
    k.box(l, 5.4, 0.4, 5.4, 0, 21.2, 0);
    k.box(l, 5.2, 0.3, 5.2, 0, 18.15, 0);
    k.cyl(0x8a8fa0, 0.12, 3, 0, 22.9, 0);
    k.glow(() => k.dot(0xff3040, 0.25, 0, 24.4, 0));
    k.box(PANE, 2.4, 2.4, 0.1, 0, 1.7, 3.52);
    k.box(l, 3.2, 0.25, 1.2, 0, 3.0, 4.0);
  },
  castle(k) {
    const w = 0xfff0e8, b = 0x6f8cff, p = 0xff7ab8;
    k.box(w, 9, 7, 7, 0, 3.5, 0);
    for (let i = 0; i < 8; i++) { k.box(w, 0.6, 0.7, 0.6, -3.9 + i * 1.12, 7.35, 3.2); k.box(w, 0.6, 0.7, 0.6, -3.9 + i * 1.12, 7.35, -3.2); }
    for (const x of [-5, 5]) for (const z of [-3.6, 3.6]) {
      k.cyl(w, 1.5, 10, x, 5, z);
      k.cone(z > 0 ? p : b, 1.9, 3.5, x, 11.75, z);
      k.beam(0x8a8fa0, [x, 13.4, z], [x, 14.6, z], 0.05);
      k.box(0xffd23f, 0.7, 0.4, 0.04, x + 0.35, 14.35, z);
      k.box(0x2b3a66, 0.6, 1.0, 0.1, x, 7, z + 1.48);
    }
    k.cyl(w, 2.2, 14, 0, 7, -0.8);
    k.cone(p, 2.7, 4.5, 0, 16.25, -0.8);
    k.beam(0x8a8fa0, [0, 18.4, -0.8], [0, 20, -0.8], 0.06); k.box(0xff3b55, 1.0, 0.55, 0.05, 0.5, 19.7, -0.8);
    k.box(0xffe08a, 0.9, 1.4, 0.1, 0, 11, 1.4);
    k.box(0x5a3a2a, 2, 3, 0.12, 0, 1.5, 3.52);
    k.add('cyl', 0x5a3a2a, 1, 0.12, 1, 0, 3, 3.52, PI / 2);
    for (const s of [-1, 1]) k.box(0xffe08a, 0.8, 1.2, 0.1, s * 2.6, 4.5, 3.52);
    k.box(0xff7ab8, 0.8, 4.6, 0.05, -2.6, 4.2, 3.57); k.box(0x6f8cff, 0.8, 4.6, 0.05, 2.6, 4.2, 3.57);
  },
  // Los Angeles: big white letters on a dry hill
  chadsign(k) { signHill(k, 28, 13); },
  stadium(k) {
    const W = 0xdfe9ff;
    k.add('frO:1.10', W, 14, 5, 10, 0, 2.5, 0);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.box(0x5a8ab0, 1.6, 0.35, 0.2, Math.cos(a) * 14.7, 4.2, Math.sin(a) * 10.5, 0, -a + PI / 2, 0); }
    k.add('tubeIn:0.82', 0x4fb6ff, 11.56, 2.4, 8.16, 0, 1.4, 0);
    k.add('tubeIn:0.85', 0xff5fa2, 13.6, 2.4, 9.6, 0, 3.8, 0);
    k.add('ring', WHITE, 14.6, 10.5, 4, 0, 5.0, 0, PI / 2);
    k.add('cyl', 0x5fd44a, 9.4, 0.4, 6.6, 0, 0.2, 0);
    k.box(WHITE, 0.15, 0.03, 12.4, 0, 0.42, 0);
    k.add('ring', WHITE, 1.6, 1.6, 0.4, 0, 0.42, 0, PI / 2);
    for (const s of [-1, 1]) k.box(WHITE, 2.4, 0.03, 0.15, s * 6.5, 0.42, 0);
    for (const x of [-11.5, 11.5]) for (const z of [-8.5, 8.5]) {
      k.beam(0x8a8fa0, [x, 0, z], [x * 0.95, 9, z * 0.95], 0.25, 'box');
      k.glow(() => k.facing('box', 0xfff6c0, [2.2, 1.1, 0.3], [x * 0.95, 9.4, z * 0.95], [-x, -6, -z]));
    }
    for (const s of [-1, 0, 1]) k.box(0x2b3a66, 1.6, 2.0, 0.3, s * 4, 1.0, 10.1 + Math.abs(s) * -0.5);
  },
  radiotower(k) {
    const n = 7, H = 30, R = 0xe8283a, W = WHITE;
    const hw = (y) => 3.2 * (1 - y / 36);
    const C = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (let i = 0; i < n; i++) {
      const y0 = (i * H) / n, y1 = ((i + 1) * H) / n, a = hw(y0), b = hw(y1), col = i % 2 ? W : R;
      for (const [x, z] of C) k.beam(col, [x * a, y0, z * a], [x * b, y1, z * b], 0.32, 'box');
      for (let f = 0; f < 4; f++) {
        const [x0, z0] = C[f], [x1, z1] = C[(f + 1) % 4];
        k.beam(0xdfe3ea, [x0 * a, y0, z0 * a], [x1 * b, y1, z1 * b], 0.12, 'box');
        k.beam(0xdfe3ea, [x1 * a, y0, z1 * a], [x0 * b, y1, z0 * b], 0.12, 'box');
      }
    }
    for (const y of [12, 24]) k.box(0x8a8fa0, hw(y) * 2 + 0.8, 0.25, hw(y) * 2 + 0.8, 0, y, 0);
    k.cyl(R, 0.18, 6, 0, H + 3, 0);
    k.add('cyl', 0x8a8fa0, 1.4, 0.5, 0.5, hw(18) + 0.4, 18, 0, 0, 0, PI / 2);
    k.glow(() => { k.dot(0xff3040, 0.45, 0, H + 6.2, 0); for (const [x, z] of C) k.dot(0xff3040, 0.25, x * (hw(24) + 0.4), 24.4, z * (hw(24) + 0.4)); });
  },
  mountain(k) {
    const rock = 0x8f8aa0, grass = 0x5fbf6a, snow = WHITE;
    const peak = (x, z, R, H) => {
      k.add('cone8', rock, R, H, R, x, H / 2, z);
      const hs = H * 0.33; k.add('fr8:' + (1 - hs / H).toFixed(2), grass, R * 1.02, hs, R * 1.02, x, hs / 2, z);
      const hc = H * 0.3; k.add('cone8', snow, R * 0.3 * 1.05, hc * 1.02, R * 0.3 * 1.05, x, H - hc / 2, z);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.add('cone6', snow, R * 0.09, hc * 0.5, R * 0.05, x + Math.cos(a) * R * 0.27, H - hc - hc * 0.15, z + Math.sin(a) * R * 0.27, PI, -a, 0); }
    };
    peak(0, 0, 18, 18);
    peak(11, -7, 9, 10);
    for (let i = 0; i < 7; i++) {
      const a = 0.9 + i * 0.22, r = 16.5;
      k.add('cone6', 0x2f8a5a, 0.9, 2.6, 0.9, Math.cos(a) * r, 1.9, Math.sin(a) * r);
    }
  },
};
// colour/look variants per id (round-robin)

// ------------------------------------------------------------------ local people, animals and things
// Each city mixes a few of its own onto the street (see LOCAL in data.js). Built like everything else:
// blocky, real proportions, front +z; finish() scales them to their r.
const HY = 1.728, HT = 1.93, SHY = 1.47, HAND = 0.94, HX = 0.31; // adult head centre, head top, shoulders, hands
const look = (skin, top, bottom, hair, style = 'short', extra = {}) => ({ skin, top, bottom, hair, style, shoe: 0x2a2f3a, bag: top, ...extra });
const hat = (k, c, w, h, brim = 0, by = 0) => { k.box(c, w, h, w, 0, HT + by + h / 2 - 0.02, 0); if (brim) k.box(c, brim, 0.04, brim, 0, HT + by - 0.01, 0); };
// four legs, body, neck and head; long axis z, head +z. o: { L body length, W, H body height, leg, neck, head, col, legCol, ... }
function beastAt(k, x, z) { k.box(0xe8dcc8, 0.35, 0.4, 0.9, x, 0.75, z); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0xe8dcc8, 0.1, 0.55, 0.1, x + a * 0.12, 0.28, z + b * 0.32); k.beam(0xe8dcc8, [x, 0.9, z + 0.4], [x, 1.25, z + 0.6], 0.14, 'box'); k.box(0xe8dcc8, 0.16, 0.18, 0.34, x, 1.3, z + 0.72); k.box(0x6a4a2a, 0.05, 0.3, 0.4, x, 1.2, z + 0.45); }
function beast(k, o) {
  const c = o.col, lc = o.legCol ?? c, y = o.leg + o.H / 2;
  k.box(c, o.W, o.H, o.L, 0, y, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(lc, o.W * 0.26, o.leg, o.W * 0.26, x * o.W * 0.32, o.leg / 2, z * o.L * 0.36); if (o.hoof) k.box(o.hoof, o.W * 0.28, o.leg * 0.12, o.W * 0.28, x * o.W * 0.32, o.leg * 0.06, z * o.L * 0.36); }
  const ny = y + o.H * 0.3 + (o.neck || 0), nz = o.L / 2 + (o.neckZ ?? o.head * 0.2);
  if (o.neck) k.beam(o.neckCol ?? c, [0, y + o.H * 0.2, o.L * 0.4], [0, ny, nz], o.W * 0.35, 'box');
  const hc = o.headCol ?? c; k.box(hc, o.head * 0.8, o.head * 0.8, o.head, 0, ny, nz + o.head * 0.3);
  if (o.snout) k.box(o.snout, o.head * 0.55, o.head * 0.4, o.head * 0.35, 0, ny - o.head * 0.15, nz + o.head * 0.85);
  for (const s of [-1, 1]) { k.box(INK, o.head * 0.1, o.head * 0.12, 0.02, s * o.head * 0.22, ny + o.head * 0.12, nz + o.head * 0.81);
    if (o.ear) k.box(o.earCol ?? hc, o.ear * 0.5, o.ear, o.ear * 0.3, s * o.head * 0.35, ny + o.head * 0.4 + o.ear * 0.4, nz + o.head * 0.2); }
  if (o.tail) k.beam(o.tailCol ?? c, [0, y + o.H * 0.2, -o.L / 2], [0, y + o.H * (o.tailUp ?? 0.6), -o.L / 2 - o.tail], o.W * 0.16, 'box');
  return { ny, nz };
}
// a standing bird: body ball, legs, neck, head and beak; head +z
function bird(k, col, beak, legH, size = 0.4, neck = 0.2, legCol = 0xffa64a) {
  for (const s of [-1, 1]) k.box(legCol, 0.04, legH, 0.04, s * size * 0.25, legH / 2, 0);
  k.lo(col, size * 0.6, size * 0.5, size * 0.75, 0, legH + size * 0.45, 0);
  const hy = legH + size * 0.6 + neck; k.beam(col, [0, legH + size * 0.6, size * 0.4], [0, hy, size * 0.55], size * 0.22, 'box');
  k.box(col, size * 0.38, size * 0.38, size * 0.42, 0, hy, size * 0.6);
  k.box(beak, size * 0.14, size * 0.14, size * 0.4, 0, hy - 0.02, size * 0.95);
  for (const s of [-1, 1]) k.box(INK, 0.04, 0.05, 0.02, s * size * 0.18, hy + 0.04, size * 0.72);
}
Object.assign(BUILD, {
  // ---- people
  surfer(k) { person(k, 0, false, look(0xf1c09a, 0x3fd4c8, 0xff7a3a, 0xf2d06a, 'long')); k.box(0xffe04a, 0.5, 2.0, 0.08, HX + 0.3, 1.0, 0.05, 0, 0, 0.12); k.box(0xff4f6d, 0.1, 1.9, 0.085, HX + 0.3, 1.0, 0.05, 0, 0, 0.12); },
  cowboy(k) { person(k, 1, false, look(0xd59a6a, 0x3a6ad8, 0x2a3a7a, 0x5a3a24, 'short', { shoe: 0x7a4a2a })); hat(k, 0xb07a3a, 0.36, 0.2, 0.78); k.box(0xff3b3b, 0.3, 0.1, 0.1, 0, SHY + 0.02, 0.15); },
  techie(k) { person(k, 2, false, look(0xffdcc4, 0x5a5f74, 0x2a3a7a, 0x3a2418, 'short', { glasses: true })); k.box(0x5a5f74, 0.42, 0.14, 0.2, 0, HT - 0.02, -0.08); k.cyl(0xffffff, 0.05, 0.14, HX + 0.02, HAND + 0.05, 0.06); k.cyl(0x7a4a2a, 0.052, 0.05, HX + 0.02, HAND + 0.1, 0.06); },
  lumberjack(k) { person(k, 3, false, look(0xf1c09a, 0xd8302f, 0x2a3a7a, 0x8a4a24, 'short', { shoe: 0x5a3a24 })); for (let i = 0; i < 4; i++) k.box(INK, 0.45, 0.03, 0.28, 0, 0.95 + i * 0.15, 0); k.box(0x8a4a24, 0.3, 0.16, 0.06, 0, HY - 0.16, 0.2); hat(k, 0x2a7a4a, 0.4, 0.14); },
  hotdogguy(k) { person(k, 4, false, look(0x8d5a3b, 0xffffff, 0x2a2f3a, 0x161212, 'short')); k.box(0xff4f6d, 0.4, 0.55, 0.02, 0, 1.0, 0.15); hat(k, 0xffffff, 0.36, 0.12); k.box(0xd8a050, 0.26, 0.08, 0.1, HX + 0.05, HAND + 0.08, 0.1); k.box(0xc0402a, 0.3, 0.05, 0.05, HX + 0.05, HAND + 0.12, 0.1); },
  mariachi(k) { person(k, 1, false, look(0xd59a6a, 0x1d1e2e, 0x1d1e2e, 0x1a1414, 'short', { outfit: 'suit' })); for (const s of [-1, 1]) k.box(0xffd23f, 0.03, 0.6, 0.02, s * 0.18, 1.2, 0.14); hat(k, 0x1d1e2e, 0.34, 0.3, 1.0); k.box(0xffd23f, 1.0, 0.05, 1.0, 0, HT + 0.02, 0); },
  samba(k) { person(k, 1, false, look(0x8d5a3b, 0xffd23f, 0x3fd47a, 0x161212, 'long', { outfit: 'dress' })); for (let i = -3; i <= 3; i++) k.box(i % 2 ? 0x3fd47a : 0xff4f9a, 0.1, 0.7, 0.04, i * 0.1, HT + 0.3, -0.1, 0, 0, -i * 0.18); },
  huaso(k) { person(k, 3, false, look(0xd59a6a, 0xd8302f, 0x2a2f3a, 0x3a2418, 'short')); k.box(0xd8302f, 0.62, 0.5, 0.4, 0, 1.25, 0); k.box(0xffd23f, 0.64, 0.05, 0.42, 0, 1.1, 0); hat(k, 0x2a2f3a, 0.36, 0.12, 0.74); },
  fiddler(k) { person(k, 0, false, look(0xffdcc4, 0x2f9a4f, 0x5a4a3a, 0xe0662a, 'short')); k.box(0x5a4a3a, 0.4, 0.08, 0.46, 0, HT + 0.02, 0.04); k.box(0x9a5a2a, 0.12, 0.42, 0.06, -0.12, SHY - 0.05, 0.22, 0.4, 0, 0.6); },
  piper(k) { person(k, 0, false, look(0xffdcc4, 0x2a3a7a, 0x2a2f3a, 0xe0662a, 'short', { outfit: 'shirt' })); k.box(0x2f7a4a, 0.5, 0.4, 0.33, 0, 0.75, 0); for (let i = -2; i <= 2; i++) k.box(0xd8302f, 0.02, 0.4, 0.34, i * 0.1, 0.75, 0); k.box(0x2a3a7a, 0.42, 0.1, 0.42, 0, HT + 0.03, 0); k.dot(0xd8302f, 0.05, 0, HT + 0.1, 0); k.box(0x2f7a4a, 0.3, 0.3, 0.2, 0.18, SHY - 0.1, 0.2); for (const x of [0.1, 0.2, 0.3]) k.box(INK, 0.03, 0.5, 0.03, x, SHY + 0.25, 0.15); },
  guard(k) { person(k, 0, false, look(0xffdcc4, 0xd8202f, 0x1d1e2e, 0x1d1e2e, 'short', { outfit: 'suit' })); for (let i = 0; i < 4; i++) k.box(0xffd23f, 0.04, 0.04, 0.02, 0, 1.05 + i * 0.12, 0.14); hat(k, 0x1d1e2e, 0.42, 0.55, 0, -0.05); },
  cyclist(k) { person(k, 2, false, look(0xffdcc4, 0xff7a1a, 0x2a3a7a, 0xf2d06a, 'pony')); k.lo(0xffffff, 0.24, 0.12, 0.26, 0, HT + 0.03, 0); k.box(0x3fd4c8, 0.3, 0.08, 0.3, 0, HT + 0.05, 0); },
  painter(k) { person(k, 5, false, look(0xffdcc4, 0xffffff, 0x2a3a7a, 0x3a2418, 'short')); for (let i = 0; i < 4; i++) k.box(0x2a3a7a, 0.45, 0.05, 0.28, 0, 0.95 + i * 0.14, 0); k.lo(0xd8202f, 0.24, 0.07, 0.24, 0.04, HT + 0.02, 0); k.box(0xe0a050, 0.08, 0.7, 0.08, HX + 0.03, HAND + 0.25, 0.08, 0.3, 0, 0); },
  dj(k) { person(k, 3, false, look(0xf1c09a, 0x1d1e2e, 0x1d1e2e, 0xb99cff, 'short')); k.box(0x1d1e2e, 0.46, 0.06, 0.1, 0, HT - 0.01, 0); for (const s of [-1, 1]) k.box(0xff4f9a, 0.07, 0.16, 0.16, s * 0.22, HY, 0); },
  desertguide(k) { person(k, 4, false, look(0xd59a6a, 0xf4f0e6, 0xf4f0e6, 0x161212, 'short', { outfit: 'dress', shoe: 0x9a6a3a })); k.box(0xf4f0e6, 0.48, 0.65, 0.33, 0, 0.55, 0); k.box(0xd8302f, 0.42, 0.16, 0.42, 0, HT, 0); },
  marketseller(k) { person(k, 1, false, look(0xd59a6a, 0x3a6ad8, 0x5a4a3a, 0x3a2418, 'short', { outfit: 'dress' })); k.box(0x3a6ad8, 0.48, 0.6, 0.33, 0, 0.55, 0); k.cyl(0xc8964a, 0.2, 0.16, HX + 0.1, HAND + 0.05, 0.1); for (const c of [0xff7a1a, 0xffd23f, 0xd8302f]) k.dot(c, 0.07, HX + 0.1 + (c % 3 - 1) * 0.08, HAND + 0.16, 0.1); },
  emirati(k) { person(k, 1, false, look(0xd59a6a, 0xffffff, 0xffffff, 0x161212, 'short', { outfit: 'dress', shoe: 0x9a6a3a })); k.box(0xffffff, 0.48, 0.65, 0.33, 0, 0.55, 0); k.box(0xffffff, 0.44, 0.2, 0.44, 0, HT - 0.02, -0.02); k.box(0xffffff, 0.44, 0.45, 0.08, 0, HY, -0.22); k.box(0x1d1e2e, 0.44, 0.05, 0.44, 0, HT + 0.06, -0.02); },
  taichi(k) { person(k, 0, false, look(0xf1c09a, 0xd8302f, 0x1d1e2e, 0xe8e8e8, 'short', { outfit: 'shirt' })); for (let i = 0; i < 4; i++) k.box(0xffd23f, 0.08, 0.03, 0.02, 0, 1.0 + i * 0.12, 0.14); k.box(0xe8e8e8, 0.16, 0.18, 0.05, 0, HY - 0.25, 0.2); },
  hanbok(k) { person(k, 1, false, look(0xf1c09a, 0xffd23f, 0xff6fa8, 0x161212, 'bun', { outfit: 'dress' })); k.fr(0xff6fa8, 0.34, 0.2, 0.75, 0, 0.5, 0); k.box(0xd8302f, 0.08, 0.3, 0.02, 0.06, 1.3, 0.14); },
  salaryman(k) { person(k, 2, false, look(0xf1c09a, 0x2a2f3a, 0x2a2f3a, 0x161212, 'short', { outfit: 'suit', glasses: true })); k.box(0xd8302f, 0.05, 0.3, 0.02, 0, 1.3, 0.145); k.box(0x3a2a1a, 0.36, 0.26, 0.09, HX + 0.03, HAND - 0.1, 0.02); },
  astronaut(k) { person(k, 0, false, look(0xffdcc4, 0xf4f4f4, 0xf4f4f4, 0xf4f4f4, 'short', { shoe: 0xb8bcc6, outfit: 'suit' })); k.lo(0xf4f4f4, 0.3, 0.3, 0.3, 0, HY, 0); k.lo(0x2b3a66, 0.22, 0.17, 0.08, 0, HY, 0.24); k.box(0xd8dde6, 0.4, 0.5, 0.2, 0, 1.2, -0.24); k.box(0xff4f6d, 0.1, 0.1, 0.02, -0.1, 1.3, 0.14); },
  // ---- animals
  flamingo(k) { bird(k, 0xff8fbe, 0x1d1e2e, 0.75, 0.5, 0.45, 0xff6fa8); },
  toucan(k) { bird(k, 0x1d1e2e, 0xff9a1a, 0.18, 0.4, 0.05); k.box(0xffd23f, 0.2, 0.12, 0.05, 0, 0.42, 0.24); },
  magpie(k) { bird(k, 0x1d1e2e, 0x1d1e2e, 0.12, 0.3, 0.04, 0x2a2f3a); k.box(0xffffff, 0.2, 0.12, 0.2, 0, 0.3, 0.02); k.box(0x2a4a8a, 0.05, 0.05, 0.4, 0, 0.32, -0.35); },
  sealion(k) { k.lo(0x5a4a3a, 0.45, 0.38, 0.9, 0, 0.36, 0); k.beam(0x5a4a3a, [0, 0.45, 0.55], [0, 0.95, 0.75], 0.36, 'box'); k.box(0x5a4a3a, 0.32, 0.3, 0.42, 0, 1.0, 0.85); for (const s of [-1, 1]) { k.box(INK, 0.05, 0.06, 0.02, s * 0.08, 1.06, 1.06); k.box(0x4a3a2a, 0.35, 0.05, 0.25, s * 0.42, 0.1, 0.35); } k.box(0x1d1e2e, 0.08, 0.06, 0.04, 0, 0.98, 1.07); },
  turtle(k) { k.lo(0x3f8a5a, 0.55, 0.22, 0.65, 0, 0.22, 0); k.lo(0x6aaa6a, 0.45, 0.1, 0.55, 0, 0.34, 0); k.box(0x9ac87a, 0.22, 0.18, 0.26, 0, 0.18, 0.72); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0x9ac87a, 0.36, 0.06, 0.2, x * 0.55, 0.1, z * 0.35, 0, z * 0.4 * x, 0); for (const s of [-1, 1]) k.box(INK, 0.04, 0.05, 0.02, s * 0.07, 0.22, 0.85); },
  moose(k) { const { ny, nz } = beast(k, { L: 2.6, W: 1.0, H: 1.2, leg: 1.2, neck: 0.3, head: 0.8, col: 0x6a4a2f, legCol: 0x4a3420, snout: 0x5a3f28, tail: 0.15 }); for (const s of [-1, 1]) { k.box(0xe8d8a8, 0.9, 0.08, 0.5, s * 0.65, ny + 0.55, nz + 0.1, 0, 0, s * 0.3); for (let i = 0; i < 3; i++) k.box(0xe8d8a8, 0.08, 0.3, 0.08, s * (0.5 + i * 0.25), ny + 0.75 + i * 0.05, nz + 0.1); } },
  raccoon(k) { beast(k, { L: 0.6, W: 0.32, H: 0.3, leg: 0.15, head: 0.3, col: 0x8a8a94, legCol: 0x2a2a30, snout: 0xe8e8e8, ear: 0.12, tail: 0.4, tailUp: 0.5 }); k.box(0x1d1e2e, 0.26, 0.08, 0.02, 0, 0.42, 0.62); for (let i = 0; i < 3; i++) k.box(0x2a2a30, 0.06, 0.06, 0.04, 0, 0.42 + i * 0.03, -0.42 - i * 0.12); },
  squirrel(k) { beast(k, { L: 0.3, W: 0.16, H: 0.18, leg: 0.06, head: 0.15, col: 0xb06a3a, snout: 0xe8c8a0, ear: 0.07, tail: 0.25, tailUp: 2.4 }); k.lo(0xb06a3a, 0.1, 0.18, 0.08, 0, 0.42, -0.24); },
  chihuahua(k) { beast(k, { L: 0.36, W: 0.18, H: 0.18, leg: 0.16, head: 0.18, col: 0xe8c08a, snout: 0xd8a870, ear: 0.16, tail: 0.14, tailUp: 1.2 }); },
  llama(k) { const { ny, nz } = beast(k, { L: 1.3, W: 0.6, H: 0.7, leg: 0.8, neck: 0.65, neckZ: 0.05, head: 0.35, col: 0xf4eedc, snout: 0xe8dcc8, ear: 0.25, tail: 0.15 }); k.box(0xd8302f, 0.62, 0.12, 0.6, 0, 1.55, 0); k.box(0x3fae6a, 0.62, 0.06, 0.6, 0, 1.47, 0); },
  sheep(k) { beast(k, { L: 1.1, W: 0.7, H: 0.6, leg: 0.4, head: 0.32, col: 0xf4f4ee, legCol: 0x2a2a30, headCol: 0x2a2a30, ear: 0.12, earCol: 0x2a2a30, tail: 0.1 }); for (let i = 0; i < 6; i++) k.dot(0xffffff, 0.22, (i % 2 - 0.5) * 0.35, 1.0, -0.4 + i * 0.16); },
  corgi(k) { beast(k, { L: 0.7, W: 0.32, H: 0.26, leg: 0.12, head: 0.28, col: 0xe8963a, legCol: 0xffffff, snout: 0xffffff, ear: 0.16, tail: 0.06 }); },
  poodle(k) { beast(k, { L: 0.5, W: 0.28, H: 0.3, leg: 0.34, neck: 0.15, head: 0.26, col: 0xffd8e8, snout: 0xffc8dc, tail: 0.15, tailUp: 1.6 }); k.dot(0xffffff, 0.16, 0, 0.92, 0.42); k.dot(0xffffff, 0.12, 0, 0.82, -0.36); for (const x of [-1, 1]) for (const z of [-1, 1]) k.dot(0xffffff, 0.07, x * 0.09, 0.06, z * 0.18); },
  dachshund(k) { beast(k, { L: 0.8, W: 0.2, H: 0.2, leg: 0.1, head: 0.22, col: 0x7a3f1f, snout: 0x5a2f17, ear: 0.18, earCol: 0x5a2f17, tail: 0.22, tailUp: 0.9 }); },
  camel(k) { beast(k, { L: 1.8, W: 0.75, H: 0.8, leg: 1.2, neck: 0.55, neckZ: 0.5, head: 0.45, col: 0xd8a860, snout: 0xc89850, ear: 0.08, tail: 0.25, tailUp: 0.2 }); k.lo(0xd8a860, 0.35, 0.4, 0.45, 0, 2.3, 0); k.box(0xd8302f, 0.8, 0.08, 0.6, 0, 2.02, -0.5); },
  panda(k) { beast(k, { L: 1.3, W: 0.9, H: 0.8, leg: 0.35, head: 0.6, col: 0xf4f4f0, legCol: 0x1d1e2e, ear: 0.18, earCol: 0x1d1e2e, snout: 0xffffff }); k.box(0x1d1e2e, 0.92, 0.35, 0.4, 0, 0.95, 0.3); for (const s of [-1, 1]) k.box(0x1d1e2e, 0.16, 0.16, 0.02, s * 0.13, 1.05, 1.13); k.box(0x7ac85a, 0.05, 0.05, 0.6, 0.2, 0.8, 1.25, 0.6, 0, 0); },
  deer(k) { const { ny, nz } = beast(k, { L: 1.2, W: 0.45, H: 0.5, leg: 0.75, neck: 0.4, head: 0.3, col: 0xb07a4a, legCol: 0x9a6a3a, snout: 0x6a4a2a, ear: 0.14, tail: 0.1, tailUp: 0.8 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.dot(0xffffff, 0.05, s * 0.18, 1.2, -0.3 + i * 0.2); for (const s of [-1, 1]) k.box(0xe8d8a8, 0.05, 0.35, 0.05, s * 0.1, ny + 0.4, nz, 0, 0, s * 0.3); },
  kangaroo(k) { k.lo(0xc8784a, 0.4, 0.55, 0.45, 0, 0.85, 0); k.box(0xc8784a, 0.3, 0.3, 0.4, 0, 1.55, 0.18); k.box(0xe8b88a, 0.16, 0.14, 0.14, 0, 1.5, 0.42); for (const s of [-1, 1]) { k.box(0xc8784a, 0.08, 0.3, 0.08, s * 0.1, 1.8, 0.1); k.box(INK, 0.04, 0.05, 0.02, s * 0.08, 1.6, 0.39); k.box(0xc8784a, 0.18, 0.12, 0.6, s * 0.2, 0.06, 0.2); k.box(0xc8784a, 0.08, 0.35, 0.08, s * 0.18, 1.0, 0.38, 0.6, 0, 0); } k.beam(0xc8784a, [0, 0.5, -0.3], [0, 0.08, -1.1], 0.16, 'box'); k.box(0xe8b88a, 0.3, 0.25, 0.04, 0, 0.75, 0.44); },
  koala(k) { k.box(0x9a9aa4, 0.4, 0.45, 0.35, 0, 0.3, 0); k.box(0x9a9aa4, 0.4, 0.36, 0.36, 0, 0.72, 0.05); for (const s of [-1, 1]) { k.dot(0xb8b8c0, 0.13, s * 0.24, 0.88, 0.05); k.box(INK, 0.04, 0.05, 0.02, s * 0.09, 0.76, 0.24); } k.box(0x1d1e2e, 0.1, 0.12, 0.06, 0, 0.68, 0.25); k.box(0x7ac85a, 0.3, 0.04, 0.15, 0.12, 0.45, 0.22); },
  // ---- place things (original designs)
  walkstar(k) { k.box(0xd88aa0, 0.9, 0.06, 0.9, 0, 0.03, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.box(0xffd23f, 0.12, 0.04, 0.34, Math.sin(a) * 0.14, 0.08, Math.cos(a) * 0.14, 0, a, 0); } k.lo(0xffd23f, 0.12, 0.03, 0.12, 0, 0.09, 0); },
  filmcamera(k) { k.box(0x2a2a33, 0.5, 0.36, 0.26, 0, 0.62, 0); for (const z of [-0.1, 0.12]) k.cyl(0x3a3a44, 0.16, 0.06, z * 2, 0.95, 0, PI / 2, 0, 0); k.cyl(0x1a1a22, 0.09, 0.2, 0.33, 0.62, 0, 0, 0, PI / 2); for (const a of [-0.4, 0, 0.4]) k.beam(0x6a6a74, [0, 0.45, 0], [Math.sin(a) * 0.35 + (a ? 0 : 0.1), 0, Math.cos(a) * 0.3 - 0.1], 0.03, 'box'); },
  rollerskater(k) { person(k, 0, false, look(0xf1c09a, 0xff5fa2, 0x3fd4c8, 0xf2d06a, 'pony')); for (const s of [-1, 1]) for (const z of [-0.06, 0.1]) k.cyl(0xffd23f, 0.04, 0.03, s * 0.11, 0.03, z, 0, 0, PI / 2); },
  convertible(k) { car(k, 0xff5fa2, false); },
  teapot(k) { k.lo(0xf4f4f8, 0.22, 0.18, 0.2, 0, 0.18, 0); k.lo(0x3a5fd9, 0.23, 0.05, 0.21, 0, 0.2, 0); k.cyl(0xf4f4f8, 0.1, 0.05, 0, 0.36, 0); k.dot(0x3a5fd9, 0.04, 0, 0.4, 0); k.beam(0xf4f4f8, [0.18, 0.15, 0], [0.32, 0.3, 0], 0.04); k.box(0xf4f4f8, 0.04, 0.16, 0.12, -0.24, 0.2, 0); },
  postbox(k) { k.cyl(0xd8202f, 0.3, 1.3, 0, 0.65, 0); k.lo(0xd8202f, 0.3, 0.16, 0.3, 0, 1.3, 0); k.box(INK, 0.3, 0.05, 0.04, 0, 1.0, 0.3); k.box(0xffd23f, 0.12, 0.1, 0.02, 0, 0.75, 0.3); k.cyl(0x2a2a33, 0.32, 0.06, 0, 0.03, 0); },
  blackcab(k) { car(k, 0x1d1e2e, true); },
  bratwurst(k) { k.lo(0xe8b060, 0.12, 0.07, 0.4, 0, 0.07, 0); k.lo(0xa05a2a, 0.07, 0.07, 0.48, 0, 0.12, 0); for (let i = -2; i <= 2; i++) k.box(0xe8c040, 0.06, 0.015, 0.05, 0, 0.19, i * 0.08); },
  beerstein(k) { k.cyl(0xf2c040, 0.14, 0.32, 0, 0.16, 0); k.lo(0xffffff, 0.16, 0.08, 0.16, 0, 0.34, 0); k.box(0xd8a830, 0.05, 0.2, 0.05, 0.18, 0.18, 0); for (const y of [0.04, 0.28]) k.cyl(0x8a8a94, 0.145, 0.02, 0, y, 0); },
  boxcar(k) { car(k, 0x8fd8c8, false); },
  furhat(k) { k.cyl(0x6a4a2a, 0.22, 0.2, 0, 0.12, 0); k.lo(0x8a6a4a, 0.25, 0.1, 0.25, 0, 0.22, 0); for (const s of [-1, 1]) k.box(0x6a4a2a, 0.06, 0.18, 0.22, s * 0.22, 0.06, 0); k.box(0xffd23f, 0.06, 0.06, 0.02, 0, 0.16, 0.22); },
  samovar(k) { k.fr(0xd8a030, 0.2, 0.28, 0.5, 0, 0.35, 0); k.lo(0xe8b040, 0.3, 0.2, 0.3, 0, 0.6, 0); k.cyl(0xe8b040, 0.08, 0.14, 0, 0.82, 0); k.lo(0xffffff, 0.1, 0.07, 0.1, 0, 0.93, 0); for (const s of [-1, 1]) k.box(0x2a2a33, 0.06, 0.14, 0.04, s * 0.34, 0.6, 0); k.box(0xd8a030, 0.04, 0.04, 0.16, 0, 0.42, 0.28); k.cyl(0xc89020, 0.24, 0.08, 0, 0.04, 0); },
  bear(k) { beast(k, { L: 1.2, W: 0.8, H: 0.75, leg: 0.4, head: 0.5, col: 0x7a4a2a, ear: 0.14, tail: 0.08 }); k.box(0xc8946a, 0.24, 0.18, 0.1, 0, 1.02, 0.95); k.box(INK, 0.09, 0.07, 0.04, 0, 1.08, 1.0); },
  mooncake(k) { k.cyl(0xd08a3a, 0.24, 0.14, 0, 0.07, 0); k.cyl(0xe0a050, 0.2, 0.02, 0, 0.15, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.box(0xb06a2a, 0.04, 0.03, 0.08, Math.sin(a) * 0.12, 0.16, Math.cos(a) * 0.12, 0, a, 0); } },
  dragonkite(k) { for (let i = 0; i < 7; i++) k.lo(i % 2 ? 0xffd23f : 0xd8302f, 0.14 - i * 0.01, 0.12, 0.14, Math.sin(i * 0.9) * 0.18, 0.9 + i * 0.06, -i * 0.2); k.box(0xd8302f, 0.32, 0.26, 0.3, 0, 0.9, 0.2); for (const s of [-1, 1]) { k.dot(0xffffff, 0.05, s * 0.09, 0.98, 0.36); k.box(0xffd23f, 0.03, 0.18, 0.03, s * 0.12, 1.12, 0.1, -0.4, 0, 0); } k.beam(0xdddddd, [0, 0.9, 0.2], [0, 0, 0.4], 0.01, 'box'); },
  liondancer(k) { person(k, 1, false, look(0xd59a6a, 0xd8302f, 0xffd23f, 0x1a1414, 'short', { outfit: 'suit' })); k.box(0xd8302f, 0.7, 0.55, 0.6, 0, 1.85, 0.05); k.box(0xffd23f, 0.72, 0.12, 0.62, 0, 2.15, 0.05); for (const s of [-1, 1]) { k.dot(WHITE, 0.09, s * 0.17, 1.95, 0.36); k.dot(INK, 0.05, s * 0.17, 1.95, 0.42); } k.box(WHITE, 0.4, 0.08, 0.04, 0, 1.68, 0.36); k.box(0xd8302f, 0.5, 0.2, 0.9, 0, 1.3, -0.6); },
  ramen(k) { k.fr(0xd8302f, 0.12, 0.24, 0.18, 0, 0.09, 0); k.cyl(0xe8c070, 0.22, 0.02, 0, 0.17, 0); for (let i = 0; i < 3; i++) k.box(0xffe8a0, 0.03, 0.02, 0.3, -0.08 + i * 0.06, 0.19, 0, 0, 0.3, 0); k.lo(0xffffff, 0.06, 0.04, 0.06, 0.1, 0.2, 0.06); k.dot(0xffd23f, 0.035, 0.1, 0.23, 0.06); k.box(0x3fae4a, 0.08, 0.02, 0.08, -0.1, 0.2, 0.1); for (const x of [0.02, 0.06]) k.box(0xc8904a, 0.02, 0.02, 0.5, x, 0.28, -0.05, 0.4, 0, 0); },
  kokeshi(k) { k.cyl(0xd8302f, 0.12, 0.34, 0, 0.17, 0); k.lo(0xfff0d8, 0.14, 0.14, 0.14, 0, 0.44, 0); k.lo(INK, 0.15, 0.09, 0.15, 0, 0.5, -0.02); for (const s of [-1, 1]) k.dot(INK, 0.015, s * 0.05, 0.45, 0.13); for (let i = 0; i < 3; i++) k.dot(0xffd23f, 0.04, (i - 1) * 0.07, 0.2, 0.12); },
  bullettrain(k) { // long axis z
    k.box(0xf4f4f8, 1.1, 1.1, 5.0, 0, 0.85, -0.4); k.lo(0xf4f4f8, 0.55, 0.55, 1.6, 0, 0.85, 2.1); k.box(0x2f5fd8, 1.12, 0.12, 6.4, 0, 0.6, 0.2); k.lo(0x2b3a66, 0.4, 0.2, 0.6, 0, 1.15, 2.2); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.box(PANE, 0.02, 0.3, 0.35, s * 0.56, 1.05, -2.6 + i * 0.6); },
  ukulele(k) { k.lo(0xc8803a, 0.16, 0.04, 0.2, 0, 0.04, -0.08); k.lo(0xc8803a, 0.12, 0.04, 0.14, 0, 0.04, 0.12); k.box(0x6a3a1a, 0.05, 0.03, 0.4, 0, 0.06, 0.38); k.cyl(INK, 0.05, 0.02, 0, 0.08, 0); },
  tikimask(k) { k.box(0x8a5a2a, 0.5, 0.9, 0.3, 0, 0.45, 0); k.box(0x6a4a2a, 0.58, 0.12, 0.34, 0, 0.92, 0); for (const s of [-1, 1]) k.box(0xffffff, 0.14, 0.1, 0.02, s * 0.12, 0.66, 0.16); k.box(0xd8302f, 0.3, 0.12, 0.02, 0, 0.36, 0.16); for (let i = 0; i < 4; i++) k.box(WHITE, 0.04, 0.06, 0.02, -0.09 + i * 0.06, 0.37, 0.17); k.box(0x6a4a2a, 0.1, 0.22, 0.1, 0, 0.52, 0.18); },
  huladancer(k) { person(k, 1, false, look(0xc68a5c, 0xff5fa2, 0x3fae4a, 0x1a1414, 'long', { outfit: 'dress' })); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.box(0x5ec24a, 0.05, 0.5, 0.03, Math.sin(a) * 0.24, 0.6, Math.cos(a) * 0.17, 0, a, 0); } for (let i = 0; i < 6; i++) k.dot([0xff5fa2, 0xffd23f][i % 2], 0.05, (i - 2.5) * 0.06, 1.48, 0.16); },
  sombrero(k) { k.cyl(0xe8c070, 0.42, 0.04, 0, 0.02, 0); k.fr(0xe8c070, 0.16, 0.08, 0.3, 0, 0.18, 0); k.cyl(0xd8302f, 0.165, 0.06, 0, 0.08, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.dot([0x3fae4a, 0xd8302f][i % 2], 0.03, Math.sin(a) * 0.38, 0.05, Math.cos(a) * 0.38); } },
  maracas(k) { for (const s of [-1, 1]) { k.box(0x8a5a2a, 0.04, 0.2, 0.04, s * 0.08, 0.1, 0, 0, 0, s * 0.3); k.lo(s < 0 ? 0xff5fa2 : 0x3fd4c8, 0.09, 0.11, 0.09, s * 0.13, 0.25, 0); k.box(0xffd23f, 0.19, 0.03, 0.19, s * 0.13, 0.25, 0); } },
  luchador(k) { person(k, 0, false, look(0xd59a6a, 0x2f5fd8, 0x2f5fd8, 0xd8302f, 'short', { outfit: 'suit' })); k.box(0xd8302f, 0.4, 0.4, 0.4, 0, 1.73, 0); for (const s of [-1, 1]) { k.box(WHITE, 0.11, 0.08, 0.02, s * 0.09, 1.76, 0.2); k.box(0xffd23f, 0.03, 0.2, 0.02, s * 0.17, 1.85, 0.2, 0, 0, s * 0.5); } k.box(0xffd23f, 0.5, 0.08, 0.3, 0, 0.95, 0.05); },
  lifebuoy(k) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.box(i % 3 ? WHITE : 0xff3b3b, 0.16, 0.12, 0.14, Math.sin(a) * 0.32, 0.06, Math.cos(a) * 0.32, 0, a, 0); } },
  flamingofloat(k) { k.lo(0xff8fc8, 0.6, 0.2, 0.6, 0, 0.18, 0); k.lo(0xffb8dc, 0.32, 0.1, 0.32, 0, 0.3, 0); k.beam(0xff8fc8, [0, 0.25, 0.4], [0, 1.0, 0.5], 0.1); k.lo(0xff8fc8, 0.14, 0.12, 0.2, 0, 1.05, 0.58); k.box(INK, 0.06, 0.06, 0.12, 0, 1.0, 0.75); k.dot(INK, 0.03, 0.08, 1.1, 0.64); },
  speedboat(k) { k.lo(WHITE, 0.6, 0.3, 1.5, 0, 0.3, 0); k.box(0x2f5fd8, 1.22, 0.12, 2.2, 0, 0.24, -0.4); k.box(PANE, 0.9, 0.3, 0.05, 0, 0.7, 0.3, -0.5, 0, 0); k.box(0xd8302f, 0.9, 0.12, 0.8, 0, 0.62, -0.5); k.box(0x2a2a33, 0.25, 0.5, 0.2, 0, 0.4, -1.45); },
  sourdough(k) { k.lo(0xc8803a, 0.26, 0.16, 0.2, 0, 0.14, 0); for (let i = -1; i <= 1; i++) k.box(0xf0d090, 0.04, 0.02, 0.22, i * 0.1, 0.28, 0, 0, 0.5, 0); },
  robotaxi(k) { car(k, 0xf4f4f8, false); k.cyl(0x2a2a33, 0.2, 0.18, 0, 1.55, 0); k.glow(() => k.cyl(0x6ad8ff, 0.16, 0.06, 0, 1.66, 0)); },
  fogblob(k) { for (const [x, y, r] of [[0, 0.5, 0.42], [-0.32, 0.42, 0.3], [0.32, 0.42, 0.3], [0.1, 0.78, 0.28]]) k.lo(0xe4e8f0, r, r * 0.85, r, x, y, 0); for (const s of [-1, 1]) k.lo(INK, 0.05, 0.07, 0.03, s * 0.11, 0.56, 0.38); k.box(INK, 0.12, 0.03, 0.02, 0, 0.44, 0.39); },
  bagel(k) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.lo(0xd8a050, 0.1, 0.09, 0.1, Math.sin(a) * 0.17, 0.09, Math.cos(a) * 0.17); } for (let i = 0; i < 10; i++) k.dot(0xf4f0e0, 0.015, Math.sin(i * 2.4) * 0.18, 0.18, Math.cos(i * 2.4) * 0.18); },
  bigapple(k) { k.lo(0xd8202f, 0.4, 0.38, 0.4, 0, 0.4, 0); k.lo(0xe8404a, 0.2, 0.2, 0.1, 0.14, 0.5, 0.32); k.box(0x6a3a1a, 0.04, 0.16, 0.04, 0, 0.82, 0); k.lo(0x3fae4a, 0.14, 0.04, 0.08, 0.1, 0.84, 0, 0, 0, -0.4); },
  subwaycar(k) { k.box(0xb8c0cc, 1.2, 1.3, 4.6, 0, 0.85, 0); k.box(0x2f5fd8, 1.22, 0.14, 4.62, 0, 0.55, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(PANE, 0.02, 0.4, 0.5, s * 0.61, 1.15, -1.9 + i * 0.76); k.box(0xd8302f, 0.3, 0.3, 0.02, 0, 1.25, 2.31); for (const z of [-1.6, 1.6]) for (const s of [-1, 1]) k.cyl(TIRE, 0.18, 0.1, s * 0.5, 0.18, z, 0, 0, PI / 2); },
  pancakes(k) { for (let i = 0; i < 4; i++) k.cyl(0xe0a050, 0.24 - i * 0.01, 0.05, 0, 0.04 + i * 0.06, 0); k.lo(0xb05a1a, 0.2, 0.04, 0.2, 0, 0.27, 0); k.box(0xfff4c0, 0.08, 0.05, 0.08, 0, 0.31, 0); k.cyl(WHITE, 0.3, 0.02, 0, 0.01, 0); },
  hockeyplayer(k) { person(k, 0, false, look(0xffdcc4, 0xd8302f, 0x1d1e2e, 0x3a2418, 'short')); k.lo(0x1d1e2e, 0.22, 0.2, 0.22, 0, 1.82, 0); k.beam(0x8a5a2a, [HX + 0.05, 0.95, 0.1], [HX + 0.1, 0.05, 0.4], 0.04, 'box'); k.box(0x1a1a1a, 0.08, 0.06, 0.28, HX + 0.1, 0.04, 0.52); },
  canoe(k) { k.lo(0xd8602a, 0.45, 0.22, 1.9, 0, 0.22, 0); k.lo(0x8a3a1a, 0.38, 0.08, 1.7, 0, 0.36, 0); for (const z of [-0.5, 0.5]) k.box(0xc8904a, 0.8, 0.04, 0.12, 0, 0.36, z); k.box(0xc8904a, 0.06, 0.03, 1.4, 0.3, 0.45, 0, 0.2, 0, 0); },
  pokerchip(k) { k.cyl(0xd8302f, 0.24, 0.06, 0, 0.03, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.box(WHITE, 0.07, 0.065, 0.04, Math.sin(a) * 0.21, 0.03, Math.cos(a) * 0.21, 0, a, 0); } k.cyl(WHITE, 0.12, 0.065, 0, 0.03, 0); },
  showgirl(k) { person(k, 1, false, look(0xf1c09a, 0xffd23f, 0xffd23f, 0xf2d06a, 'long', { outfit: 'dress' })); for (let i = 0; i < 7; i++) k.box([0xff5fa2, 0xffd23f, 0x6ad8ff][i % 3], 0.06, 0.6, 0.03, (i - 3) * 0.08, 2.25 - Math.abs(i - 3) * 0.05, -0.05, 0, 0, (i - 3) * 0.12); },
  limo(k) { car(k, WHITE, false); k.box(WHITE, 0.9, 0.5, 1.4, 0, 0.55, 0); },
  scarab(k) { k.lo(0x1f6a8a, 0.18, 0.1, 0.22, 0, 0.1, 0); k.box(0x0f4a6a, 0.01, 0.12, 0.4, 0, 0.12, 0); k.lo(0x2a2a33, 0.1, 0.06, 0.08, 0, 0.08, 0.22); for (const s of [-1, 1]) for (const z of [-0.1, 0, 0.1]) k.box(0x2a2a33, 0.14, 0.02, 0.02, s * 0.2, 0.04, z); k.glow(() => k.dot(0xffd23f, 0.04, 0, 0.2, -0.05)); },
  mummy(k) { person(k, 0, false, look(0xe8dcc0, 0xe8dcc0, 0xe8dcc0, 0xe8dcc0, 'short', { outfit: 'suit' })); for (let i = 0; i < 9; i++) k.box(0xd8ccb0, 0.48, 0.04, 0.32, 0, 0.3 + i * 0.18, 0, 0, 0, (i % 2 ? 0.12 : -0.12)); for (const s of [-1, 1]) k.glow(() => k.dot(0xffd23f, 0.04, s * 0.08, 1.75, 0.2)); },
  felucca(k) { k.lo(0x8a5a2a, 0.5, 0.25, 1.5, 0, 0.25, 0); k.box(0x6a3a1a, 0.06, 2.6, 0.06, 0, 1.6, 0.3); k.beam(0x6a3a1a, [0, 2.8, 0.9], [0, 0.6, -1.2], 0.04); k.quad(0xf4f0e0, 1.6, 2.0, 0.04, 1.7, -0.1, PI / 2); },
  samosa(k) { k.add('cone4', 0xd8a050, 0.24, 0.26, 0.2, 0, 0.13, 0); k.box(0xb07a2a, 0.04, 0.02, 0.3, 0, 0.27, 0, 0.5, 0, 0); },
  peacock(k) { beast(k, { L: 0.5, W: 0.3, H: 0.32, leg: 0.3, neck: 0.3, head: 0.16, col: 0x2a5ad8, legCol: 0x8a8a8a }); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.28; k.box(0x2fa86a, 0.12, 0.9, 0.03, Math.sin(a) * 0.4, 0.95, -0.35, -0.25, 0, -a); k.dot(0x2a5ad8, 0.06, Math.sin(a) * 0.82, 1.35, -0.45); } },
  sitar(k) { k.lo(0xc8803a, 0.22, 0.2, 0.22, 0, 0.2, 0); k.box(0x8a4a1a, 0.08, 0.04, 1.0, 0, 0.3, 0.6, -0.3, 0, 0); k.lo(0xc8803a, 0.1, 0.1, 0.1, 0, 0.62, 1.05); for (let i = 0; i < 4; i++) k.box(0xffd23f, 0.09, 0.05, 0.01, 0, 0.32 + i * 0.07, 0.3 + i * 0.2); },
  gelato(k) { k.cone(0xe0a050, 0.12, 0.3, 0, 0.15, 0, PI, 0, 0); k.lo(0xffb8d8, 0.13, 0.11, 0.13, 0, 0.34, 0); k.lo(0x9ae8a0, 0.11, 0.1, 0.11, 0, 0.46, 0); k.dot(0x6a3a1a, 0.03, 0.03, 0.56, 0); },
  gladiator(k) { person(k, 0, false, look(0xd59a6a, 0xc89040, 0xa83a2a, 0x3a2418, 'short')); k.lo(0xc8a050, 0.22, 0.2, 0.22, 0, 1.8, 0); k.box(0xd8302f, 0.06, 0.3, 0.3, 0, 2.05, 0); k.lo(0xc8a050, 0.3, 0.32, 0.06, -HX - 0.15, 1.0, 0.1); k.box(STEEL, 0.05, 0.05, 0.6, HX + 0.05, 0.95, 0.3); },
  chariot(k) { k.box(0xc8a050, 0.9, 0.6, 0.6, 0, 0.6, -0.2); for (const s of [-1, 1]) k.cyl(0x8a5a2a, 0.4, 0.08, s * 0.5, 0.4, -0.2, 0, 0, PI / 2); k.beam(0x8a5a2a, [0, 0.5, 0.1], [0, 0.6, 1.0], 0.05, 'box'); beastAt(k, 0.0, 1.5); },
  macaron(k) { for (const y of [0.04, 0.16]) k.lo(0xff9ac8, 0.16, 0.05, 0.16, 0, y, 0); k.cyl(0xfff4f8, 0.14, 0.05, 0, 0.1, 0); },
  accordion(k) { for (const s of [-1, 1]) k.box(0xd8302f, 0.12, 0.42, 0.3, s * 0.24, 0.24, 0); for (let i = 0; i < 6; i++) k.box(i % 2 ? 0x2a2a33 : 0xf4f4f8, 0.06, 0.38, 0.28, -0.15 + i * 0.06, 0.24, 0); for (let i = 0; i < 5; i++) k.box(WHITE, 0.02, 0.04, 0.04, 0.31, 0.12 + i * 0.06, 0.08); },
  mime(k) { person(k, 0, false, look(0xffffff, 0x1d1e2e, 0x1d1e2e, 0x1a1414, 'short')); for (let i = 0; i < 4; i++) k.box(WHITE, 0.46, 0.05, 0.29, 0, 1.0 + i * 0.12, 0); k.box(0x1d1e2e, 0.36, 0.08, 0.36, 0, HT + 0.03, 0); k.box(0xd8302f, 0.1, 0.03, 0.02, 0, 1.63, 0.2); },
  boomerang(k) { k.box(0xc8803a, 0.12, 0.04, 0.42, -0.1, 0.02, 0.1, 0, 0.6, 0); k.box(0xc8803a, 0.12, 0.04, 0.42, 0.1, 0.02, 0.1, 0, -0.6, 0); for (const s of [-1, 1]) k.dot(0xd8302f, 0.03, s * 0.12, 0.05, 0.12); },
  platypus(k) { k.lo(0x8a5a2a, 0.24, 0.16, 0.38, 0, 0.16, 0); k.box(0x3a2a2a, 0.2, 0.05, 0.22, 0, 0.12, 0.46); k.box(0x6a4a2a, 0.24, 0.04, 0.24, 0, 0.1, -0.44); for (const s of [-1, 1]) k.dot(INK, 0.03, s * 0.08, 0.22, 0.3); },
  emu(k) { k.lo(0x6a5a4a, 0.35, 0.3, 0.45, 0, 1.0, 0); for (let i = 0; i < 8; i++) k.box(0x5a4a3a, 0.1, 0.3, 0.06, (i % 3 - 1) * 0.2, 0.95, -0.25 - i * 0.03, 0.4, 0, 0); k.beam(0x7a8aa0, [0, 1.1, 0.3], [0, 1.75, 0.45], 0.07); k.lo(0x7a8aa0, 0.1, 0.1, 0.14, 0, 1.8, 0.5); k.box(INK, 0.04, 0.04, 0.14, 0, 1.78, 0.66); for (const s of [-1, 1]) k.beam(0x8a8070, [s * 0.1, 0.75, 0], [s * 0.12, 0, 0.05], 0.04, 'box'); },
  // ---- planet creatures (original designs)
  martian(k) { const C = 0xd8507a; k.lo(C, 0.36, 0.42, 0.34, 0, 0.45, 0); k.lo(WHITE, 0.2, 0.2, 0.08, 0, 0.62, 0.28); k.lo(INK, 0.09, 0.11, 0.04, 0, 0.62, 0.35); k.dot(WHITE, 0.03, 0.03, 0.66, 0.38);
    for (const s of [-1, 1]) { k.box(C, 0.04, 0.32, 0.04, s * 0.14, 0.98, 0); k.dot(0x7aef6a, 0.07, s * 0.14, 1.16, 0); k.box(C, 0.1, 0.22, 0.1, s * 0.16, 0.08, 0.05); k.box(C, 0.08, 0.26, 0.08, s * 0.38, 0.45, 0); }
    k.box(INK, 0.16, 0.03, 0.02, 0, 0.42, 0.34); },
  cloudling(k) { const C = 0xfff2b8; for (const [x, y, r] of [[0, 0.45, 0.32], [-0.26, 0.38, 0.22], [0.26, 0.38, 0.22], [0, 0.66, 0.22]]) k.lo(C, r, r * 0.9, r, x, y, 0);
    for (const s of [-1, 1]) { k.lo(INK, 0.05, 0.07, 0.03, s * 0.1, 0.5, 0.3); k.lo(0xff9ab8, 0.06, 0.03, 0.02, s * 0.2, 0.4, 0.29); } },
  stormling(k) { k.lo(0xb06ad8, 0.4, 0.4, 0.4, 0, 0.45, 0); for (let i = 0; i < 3; i++) k.box([0xffd8a8, 0xd88a4a, 0xffffff][i], 0.84, 0.06, 0.84, 0, 0.3 + i * 0.16, 0, 0, i * 0.6, 0);
    for (const s of [-1, 1]) { k.lo(WHITE, 0.1, 0.12, 0.04, s * 0.14, 0.58, 0.36); k.lo(INK, 0.05, 0.06, 0.03, s * 0.14, 0.57, 0.39); } },
  ringrock(k) { k.lo(0xc8b080, 0.32, 0.28, 0.3, 0, 0.32, 0); k.box(0xe8d8a8, 0.9, 0.04, 0.9, 0, 0.34, 0, 0.3, 0.5, 0); k.box(0xa89060, 0.1, 0.06, 0.1, 0.12, 0.55, 0.1); },
  icecrystal(k) { const C = 0x8fe8ff; k.fr(C, 0.12, 0.02, 0.9, 0, 0.45, 0); k.fr(0xc8f6ff, 0.08, 0.01, 0.6, 0.2, 0.3, 0.05); k.fr(0x5fc8f0, 0.08, 0.01, 0.55, -0.18, 0.28, -0.05); },
  martianship(k) { k.lo(0x9aa3b8, 1.1, 0.22, 1.1, 0, 0.5, 0); k.lo(0x8fe8ff, 0.45, 0.35, 0.45, 0, 0.75, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.dot([0xffd23f, 0xff3e6e][i % 2], 0.1, Math.cos(a) * 0.9, 0.48, Math.sin(a) * 0.9); } },
  alien(k) { k.fr(0x7aef6a, 0.35, 0.2, 0.7, 0, 0.35, 0); k.lo(0x7aef6a, 0.32, 0.3, 0.3, 0, 0.95, 0); for (const s of [-1, 1]) { k.lo(INK, 0.1, 0.13, 0.04, s * 0.13, 0.98, 0.26); k.box(0x7aef6a, 0.03, 0.3, 0.03, s * 0.12, 1.35, 0); k.dot(0xffe04a, 0.06, s * 0.12, 1.5, 0); } },
  // ---- local things
  taco(k) { k.lo(0xf2c86a, 0.5, 0.42, 0.18, 0, 0.42, 0); k.box(0x3fae4a, 0.82, 0.12, 0.14, 0, 0.62, 0); k.box(0xd8302f, 0.6, 0.08, 0.12, 0.1, 0.7, 0.02); k.box(0x8a4a24, 0.7, 0.1, 0.13, 0, 0.55, 0); },
  pinata(k) { beast(k, { L: 0.6, W: 0.35, H: 0.35, leg: 0.3, neck: 0.25, head: 0.25, col: 0xff4f9a, legCol: 0xffd23f, ear: 0.15, earCol: 0x3fd4c8, tail: 0.1, tailCol: 0x3fd4c8 }); for (let i = 0; i < 4; i++) k.box([0xffd23f, 0x3fd4c8, 0xff7a1a, 0x7d5cff][i], 0.37, 0.06, 0.62, 0, 0.36 + i * 0.08, 0); },
  croissant(k) { for (let i = -2; i <= 2; i++) k.lo(i % 2 ? 0xe0a050 : 0xd08a3a, 0.16 - Math.abs(i) * 0.02, 0.14 - Math.abs(i) * 0.02, 0.16, i * 0.17, 0.14 - Math.abs(i) * 0.02, Math.abs(i) * 0.06, 0, 0, 0); },
  baguette(k) { k.lo(0xe0a050, 0.08, 0.08, 0.7, 0, 0.08, 0); for (let i = -2; i <= 2; i++) k.box(0xf4d08a, 0.1, 0.02, 0.05, 0, 0.155, i * 0.2, 0, 0.5, 0); },
  pretzel(k) { const c = 0xb06a2a; k.beam(c, [-0.25, 0.05, 0], [0, 0.05, 0.3], 0.08, 'box'); k.beam(c, [0.25, 0.05, 0], [0, 0.05, 0.3], 0.08, 'box'); k.beam(c, [-0.25, 0.05, 0], [0, 0.05, -0.25], 0.08, 'box'); k.beam(c, [0.25, 0.05, 0], [0, 0.05, -0.25], 0.08, 'box'); k.beam(c, [-0.15, 0.05, -0.1], [0.15, 0.05, 0.15], 0.08, 'box'); for (let i = 0; i < 6; i++) k.box(0xffffff, 0.03, 0.02, 0.03, Math.cos(i) * 0.18, 0.1, Math.sin(i) * 0.18); },
  sushi(k) { k.box(0xffffff, 0.3, 0.14, 0.16, 0, 0.07, 0); k.box(0xff7a4a, 0.34, 0.06, 0.2, 0, 0.17, 0); for (let i = -1; i <= 1; i++) k.box(0xffffff, 0.03, 0.065, 0.2, i * 0.1, 0.17, 0); },
  dumpling(k) { k.lo(0xfff4e0, 0.24, 0.16, 0.18, 0, 0.14, 0); for (let i = -2; i <= 2; i++) k.box(0xf4e8cc, 0.04, 0.08, 0.04, i * 0.07, 0.3, 0); },
  lantern(k) { k.lo(0xe8302f, 0.4, 0.45, 0.4, 0, 0.6, 0); for (const y of [0.2, 1.0]) k.cyl(0xffd23f, 0.22, 0.08, 0, y, 0); k.box(0xffd23f, 0.04, 0.3, 0.04, 0, 0.02, 0); k.glow(() => k.box(0xffe8a0, 0.2, 0.4, 0.42, 0, 0.6, 0)); },
  rickshaw(k) { k.box(0xd8302f, 1.0, 0.6, 1.0, 0, 0.9, -0.2); k.box(0x1d1e2e, 1.0, 0.08, 1.1, 0, 1.75, -0.2); k.box(0x1d1e2e, 0.06, 0.6, 0.9, 0, 1.45, -0.7); for (const s of [-1, 1]) { k.add('cyl', 0x2a2a33, 0.6, 0.08, 0.6, s * 0.6, 0.6, -0.2, 0, 0, PI / 2); k.beam(0x8a5a2a, [s * 0.45, 0.85, 0.3], [s * 0.4, 0.75, 1.5], 0.06, 'box'); } },
  bibimbap(k) { k.fr(0x3a3a40, 0.2, 0.3, 0.2, 0, 0.1, 0); k.cyl(0xffffff, 0.28, 0.04, 0, 0.2, 0); for (const [c, a] of [[0xff7a1a, 0], [0x3fae4a, 1.6], [0xd8302f, 3.1], [0x8a4a24, 4.7]]) k.box(c, 0.12, 0.04, 0.12, Math.cos(a) * 0.14, 0.23, Math.sin(a) * 0.14); k.lo(0xffffff, 0.09, 0.03, 0.09, 0, 0.24, 0); k.dot(0xffc83a, 0.04, 0, 0.26, 0); },
  luckycat(k) { k.box(0xffffff, 0.4, 0.4, 0.3, 0, 0.2, 0); k.box(0xffffff, 0.42, 0.36, 0.32, 0, 0.58, 0); for (const s of [-1, 1]) { k.add('cone4', 0xffffff, 0.1, 0.14, 0.08, s * 0.13, 0.82, 0); k.box(INK, 0.04, 0.05, 0.02, s * 0.09, 0.62, 0.165); } k.box(0xd8302f, 0.36, 0.05, 0.33, 0, 0.4, 0); k.dot(0xffd23f, 0.06, 0, 0.36, 0.17); k.box(0xffffff, 0.1, 0.3, 0.1, 0.24, 0.72, 0.05); },
  pizza(k) { k.add('prism', 0xffd06a, 0.5, 0.06, 0.6, 0, 0.03, 0); k.box(0xe0a050, 0.52, 0.09, 0.08, 0, 0.05, -0.28); for (const [x, z] of [[-0.1, -0.15], [0.1, -0.1], [0, 0.08]]) k.cyl(0xd8302f, 0.06, 0.02, x, 0.07, z); },
  hotdog(k) { k.lo(0xe8b060, 0.14, 0.08, 0.36, 0, 0.08, 0); k.lo(0xc0402a, 0.07, 0.07, 0.42, 0, 0.13, 0); for (let i = -2; i <= 2; i++) k.box(0xffd23f, 0.12, 0.015, 0.03, 0, 0.2, i * 0.07, 0, 0.6 * (i % 2 ? 1 : -1), 0); },
  maple(k) { k.cyl(0xb06a2a, 0.12, 0.3, 0, 0.15, 0); k.cyl(0xb06a2a, 0.06, 0.1, 0, 0.35, 0); k.cyl(0xd8302f, 0.065, 0.04, 0, 0.42, 0); k.box(0xffffff, 0.2, 0.12, 0.02, 0, 0.17, 0.12); k.add('star', 0xd8302f, 0.06, 0.06, 0.02, 0, 0.17, 0.135); },
  surfboard(k) { k.lo(0xffe04a, 0.28, 0.05, 1.0, 0, 0.05, 0); k.box(0xff4f6d, 0.06, 0.055, 1.8, 0, 0.06, 0); k.box(0x3fd4c8, 0.04, 0.12, 0.14, 0, 0.12, -0.85); },
  pineapple(k) { k.lo(0xe8b83a, 0.16, 0.22, 0.16, 0, 0.22, 0); for (let i = 0; i < 6; i++) k.beam(0x3fae4a, [0, 0.42, 0], [Math.cos(i) * 0.1, 0.65, Math.sin(i) * 0.1], 0.04, 'box'); for (let i = 0; i < 5; i++) k.box(0xc8902a, 0.33, 0.015, 0.33, 0, 0.1 + i * 0.07, 0, 0, i * 0.6, 0); },
  coconut(k) { k.lo(0x7a4a24, 0.2, 0.18, 0.2, 0, 0.18, 0); k.cyl(0xf4f4ee, 0.12, 0.02, 0, 0.36, 0); k.box(0xff4f9a, 0.02, 0.25, 0.02, 0.04, 0.45, 0, 0, 0, 0.3); },
  football(k) { k.lo(0xffffff, 0.2, 0.2, 0.2, 0, 0.2, 0); for (let i = 0; i < 6; i++) k.box(0x1d1e2e, 0.08, 0.08, 0.02, Math.cos(i) * 0.15, 0.2 + Math.sin(i * 2) * 0.12, Math.sin(i) * 0.15); },
  empanada(k) { k.lo(0xe0a050, 0.3, 0.1, 0.18, 0, 0.1, 0); for (let i = -3; i <= 3; i++) k.box(0xc8883a, 0.05, 0.04, 0.05, i * 0.08, 0.1, 0.17); },
  tulip(k) { k.box(0x3fae4a, 0.04, 0.5, 0.04, 0, 0.25, 0); k.box(0x3fae4a, 0.14, 0.3, 0.03, 0.05, 0.15, 0, 0, 0, -0.3); k.lo(0xff4f6d, 0.1, 0.14, 0.1, 0, 0.58, 0); for (let i = 0; i < 3; i++) k.box(0xff4f6d, 0.05, 0.08, 0.05, Math.cos(i * 2.1) * 0.06, 0.7, Math.sin(i * 2.1) * 0.06); },
  bicycle(k) { for (const z of [-0.5, 0.5]) { k.add('cyl', 0x2a2a33, 0.34, 0.05, 0.34, 0, 0.34, z, 0, PI / 2, PI / 2); k.add('cyl', 0xd8dde6, 0.26, 0.055, 0.26, 0, 0.34, z, 0, PI / 2, PI / 2); } k.beam(0x3fd4c8, [0, 0.34, -0.5], [0, 0.75, 0.25], 0.05, 'box'); k.beam(0x3fd4c8, [0, 0.75, -0.25], [0, 0.75, 0.3], 0.05, 'box'); k.beam(0x3fd4c8, [0, 0.34, 0.5], [0, 0.85, 0.35], 0.05, 'box'); k.box(0x2a2a33, 0.4, 0.04, 0.04, 0, 0.88, 0.35); k.box(0x2a2a33, 0.14, 0.05, 0.24, 0, 0.8, -0.3); k.box(0x8a5a2a, 0.3, 0.2, 0.25, 0, 0.95, 0.5); },
  phonebox(k) { k.box(0xd8202f, 0.9, 2.4, 0.9, 0, 1.2, 0); k.box(0xd8202f, 1.0, 0.15, 1.0, 0, 2.45, 0); k.lo(0xd8202f, 0.45, 0.15, 0.45, 0, 2.55, 0); for (const r of [0, PI / 2, PI, -PI / 2]) { const sx = Math.sin(r), sz = Math.cos(r); for (let i = 0; i < 6; i++) k.box(0xe8f4ff, 0.14, 0.2, 0.02, sx * 0.46 + (sz ? (i % 3 - 1) * 0.2 : 0), 1.1 + Math.floor(i / 3) * 0.6, sz * 0.46 + (sx ? (i % 3 - 1) * 0.2 : 0), 0, r, 0); k.box(0x1d1e2e, 0.6, 0.12, 0.02, sx * 0.47, 2.25, sz * 0.47, 0, r, 0); } },
  doubledecker(k) { // long axis z
    k.box(0xd8202f, 2.4, 4.2, 10, 0, 2.5, 0); k.box(0xd8202f, 2.42, 0.2, 10.02, 0, 2.35, 0);
    for (const y of [1.9, 3.6]) for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) k.box(0xbfe4ff, 0.02, 0.8, 0.85, s * 1.21, y, i * 1.05);
    for (const z of [5.01, -5.01]) for (const y of [1.9, 3.6]) k.box(0xbfe4ff, 2.0, 0.8, 0.02, 0, y, z);
    k.box(0x1d1e2e, 1.8, 0.4, 0.04, 0, 4.25, 5.02); k.box(0xffd23f, 1.4, 0.25, 0.05, 0, 4.25, 5.04);
    for (const z of [-3.4, 3.4]) for (const s of [-1, 1]) k.add('cyl', 0x2a2a33, 0.55, 0.35, 0.55, s * 1.1, 0.55, z, 0, 0, PI / 2);
  },
  cablecar(k) { // long axis z
    k.box(0xd8302f, 2.4, 1.0, 8, 0, 1.1, 0); k.box(0xf4e8cc, 2.4, 1.5, 7, 0, 2.35, 0); k.box(0x8a3a2a, 2.6, 0.2, 8.2, 0, 3.2, 0);
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) k.box(0xbfe4ff, 0.02, 0.9, 0.8, s * 1.21, 2.4, i * 0.95);
    for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) k.box(0x5a3a2a, 0.08, 1.5, 0.08, s * 1.2, 2.35, z);
    for (const z of [-2.8, 2.8]) for (const s of [-1, 1]) k.add('cyl', 0x2a2a33, 0.4, 0.3, 0.4, s * 0.9, 0.4, z, 0, 0, PI / 2);
    k.box(0xffd23f, 1.4, 0.3, 0.05, 0, 3.0, 4.05);
  },
  slot(k) { k.box(0xd8302f, 0.9, 1.7, 0.7, 0, 0.85, 0); k.box(0xffd23f, 0.95, 0.25, 0.75, 0, 1.8, 0); k.box(0x1d1e2e, 0.7, 0.35, 0.02, 0, 1.25, 0.36); for (let i = -1; i <= 1; i++) k.box([0xff4f6d, 0xffd23f, 0x3fd47a][i + 1], 0.18, 0.25, 0.03, i * 0.22, 1.25, 0.37); k.beam(0xd8dde6, [0.5, 1.2, 0], [0.55, 1.6, 0], 0.05, 'box'); k.dot(0xd8302f, 0.08, 0.55, 1.65, 0); },
  dice(k) { k.box(0xffffff, 0.3, 0.3, 0.3, 0, 0.15, 0); for (const [x, y] of [[-0.08, 0.23], [0, 0.15], [0.08, 0.07]]) k.box(0xd8302f, 0.05, 0.05, 0.02, x, y, 0.151); k.box(0xd8302f, 0.05, 0.02, 0.05, 0, 0.301, 0); },
  urn(k) { k.fr(0xc8743a, 0.16, 0.26, 0.35, 0, 0.17, 0); k.fr(0xc8743a, 0.26, 0.12, 0.3, 0, 0.5, 0); k.cyl(0xc8743a, 0.12, 0.12, 0, 0.7, 0); k.box(0x1d1e2e, 0.5, 0.04, 0.5, 0, 0.35, 0); },
  magiclamp(k) { k.lo(0xffc83a, 0.2, 0.12, 0.3, 0, 0.12, 0); k.beam(0xffc83a, [0, 0.12, 0.2], [0, 0.22, 0.45], 0.05, 'box'); k.cyl(0xffc83a, 0.07, 0.1, 0, 0.25, 0); k.box(0xffc83a, 0.04, 0.14, 0.14, 0, 0.16, -0.32); },
  thistle(k) { k.box(0x3f8a4a, 0.04, 0.45, 0.04, 0, 0.22, 0); k.lo(0x3f8a4a, 0.09, 0.09, 0.09, 0, 0.48, 0); for (let i = 0; i < 5; i++) k.box(0xb06ad8, 0.03, 0.16, 0.03, Math.cos(i) * 0.04, 0.6, Math.sin(i) * 0.04); },
  shamrock(k) { k.box(0x2f9a3f, 0.03, 0.3, 0.03, 0, 0.15, 0); for (let i = 0; i < 3; i++) k.lo(0x3fbf4f, 0.1, 0.04, 0.1, Math.cos(i * 2.09) * 0.09, 0.32, Math.sin(i * 2.09) * 0.09); },
  umbrella(k) { k.box(0xf4f4f4, 0.05, 2.2, 0.05, 0, 1.1, 0); for (let i = 0; i < 8; i++) k.add('prism', i % 2 ? 0xff4f6d : 0xffffff, 0.75, 0.35, 0.9, Math.cos(i * PI / 4) * 0.45, 2.1, Math.sin(i * PI / 4) * 0.45, 0, -i * PI / 4 + PI / 2, 0); k.box(0x3fd4c8, 1.2, 0.08, 0.6, 0.5, 0.04, 0.6); },
});

// safari and jungle animals
Object.assign(BUILD, {
  lion(k) { const { ny, nz } = beast(k, { L: 1.5, W: 0.6, H: 0.6, leg: 0.6, head: 0.5, col: 0xd9a441, snout: 0xf0d9a0, ear: 0.1, tail: 0.6, tailUp: 0.3 }); k.box(0x9a5a1e, 0.8, 0.8, 0.3, 0, ny, nz + 0.02); k.box(0x9a5a1e, 0.7, 0.35, 0.5, 0, ny + 0.32, nz - 0.1); k.dot(0x9a5a1e, 0.1, 0, 0.85, -1.38); },
  zebra(k) { beast(k, { L: 1.4, W: 0.5, H: 0.6, leg: 0.8, neck: 0.35, head: 0.4, col: 0xffffff, snout: 0x2a2a30, ear: 0.12, tail: 0.35, tailUp: 0.1, tailCol: 0x2a2a30, hoof: 0x2a2a30 }); for (let i = 0; i < 6; i++) k.box(0x1d1e2e, 0.52, 0.62, 0.07, 0, 1.1, -0.58 + i * 0.23); for (let i = 0; i < 3; i++) k.box(0x1d1e2e, 0.2, 0.07, 0.2, 0, 1.45 + i * 0.13, 0.62 + i * 0.07); },
  giraffe(k) { beast(k, { L: 1.4, W: 0.55, H: 0.7, leg: 1.9, neck: 1.9, neckZ: 0.55, head: 0.42, col: 0xf0c050, snout: 0xe0a840, ear: 0.12, tail: 0.5, tailUp: -0.4, hoof: 0x6a4a2a }); for (let i = 0; i < 9; i++) k.box(0xa0622a, 0.57, 0.16, 0.18, 0, 2.05 + (i % 3) * 0.22, -0.5 + (i % 4) * 0.33 + (i % 2) * 0.08); for (let i = 0; i < 5; i++) k.box(0xa0622a, 0.21, 0.14, 0.21, 0, 3.0 + i * 0.3, 0.78 + i * 0.07); for (const s of [-1, 1]) k.box(0x6a4a2a, 0.05, 0.2, 0.05, s * 0.1, 4.85, 1.3); },
  monkey(k) { beast(k, { L: 0.5, W: 0.3, H: 0.32, leg: 0.3, head: 0.32, col: 0x8a5a2e, snout: 0xe8c8a0, ear: 0.1, earCol: 0xe8c8a0, tail: 0.5, tailUp: 1.6 }); },
  parrot(k) { bird(k, 0xe8302f, 0xffd23f, 0.12, 0.36, 0.05); for (const s of [-1, 1]) k.box(0x2f6fe8, 0.05, 0.18, 0.24, s * 0.12, 0.3, -0.02); k.box(0x2fb84a, 0.08, 0.05, 0.3, 0, 0.24, -0.3); },
  alligator(k) { beast(k, { L: 2.0, W: 0.6, H: 0.3, leg: 0.14, head: 0.5, col: 0x3f8a3f, snout: 0x357a35, tail: 1.0, tailUp: 0.1 }); k.box(0x357a35, 0.36, 0.16, 0.7, 0, 0.36, 1.75); for (let i = 0; i < 6; i++) k.box(0x2f6a2f, 0.12, 0.08, 0.12, 0, 0.48, -0.8 + i * 0.3); for (const s of [-1, 1]) k.box(0xffffff, 0.04, 0.06, 0.5, s * 0.16, 0.27, 1.8); },
});
// landmarks built by hand
Object.assign(BUILD, {
  // Manaus: the pink opera house in the jungle, with white columns and a tiled dome
  operahouse(k) {
    const pk = 0xf0a0a8, wh = 0xfff4ec;
    k.box(0xd8d0c0, 22, 1.2, 18, 0, 0.6, 0); for (let i = 0; i < 4; i++) k.box(0xe8e0d0, 10 - i * 0.01, 0.3, 1.2, 0, 0.15 + i * 0.3, 9.6 + (3 - i) * 0.6);
    k.box(pk, 18, 9, 14, 0, 5.7, 0); k.box(wh, 18.6, 0.8, 14.6, 0, 10.5, 0); k.box(wh, 18.4, 0.5, 14.4, 0, 5.6, 0);
    for (let i = 0; i < 6; i++) { const x = -6.5 + i * 2.6; k.cyl(wh, 0.45, 8.4, x, 5.4, 7.6); k.box(wh, 1.2, 0.5, 1.2, x, 9.8, 7.6); }
    k.add('prism', wh, 8, 2.6, 2.4, 0, 12.2, 7.4); k.box(pk, 14, 0.4, 1.8, 0, 10.9, 7.6);
    for (const x of [-6, -3, 0, 3, 6]) { k.box(0x5a3a3a, 1.2, 2.6, 0.15, x, 2.6, 7.02); k.cyl(0x5a3a3a, 0.6, 0.15, x, 3.9, 7.02, PI / 2); k.box(0xbfe8ff, 1.1, 1.6, 0.15, x, 7.6, 7.02); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0xbfe8ff, 0.15, 1.8, 1.2, s * 9.02, 4 + (i % 2) * 3.4, -4 + Math.floor(i / 2) * 6);
    k.cyl(wh, 5.2, 2.2, 0, 11.9, -1.5); k.lo(0x2fa86a, 5, 4.4, 5, 0, 13, -1.5);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.box(i % 2 ? 0xffd23f : 0x2f6fe8, 0.9, 3.4, 0.3, Math.cos(a) * 4.3, 14.6, -1.5 + Math.sin(a) * 4.3, 0, -a + PI / 2, 0.0); }
    k.cyl(wh, 0.8, 1.6, 0, 18, -1.5); k.dot(0xffd23f, 0.7, 0, 19.2, -1.5);
    for (const s of [-1, 1]) { k.cyl(0x6a4a2a, 0.3, 5, s * 12.5, 2.5, 9); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.beam(0x2f9e4f, [s * 12.5, 5, 9], [s * 12.5 + Math.cos(a) * 2.4, 4.4, 9 + Math.sin(a) * 2.4], 0.6, 'box', 0.12); } }
  },
  // Jerusalem: golden walls with a great gate, towers and a dome behind
  citywalls(k) {
    const st = 0xe8d4a0, dk = 0xd0bc88;
    k.box(st, 30, 9, 3, 0, 4.5, 0); for (let i = 0; i < 15; i++) k.box(st, 1.2, 1.2, 3.2, -14 + i * 2, 9.6, 0);
    for (const x of [-15, -5.5, 5.5, 15]) { k.box(dk, 4.4, 13, 4.4, x, 6.5, 0.4); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(dk, 1.2, 1.2, 1.2, x + sx * 1.6, 13.6, 0.4 + sz * 1.6); k.box(0x4a3a2a, 0.6, 1.8, 0.1, x, 9, 2.62); }
    k.box(0x3a2a1a, 5, 6.4, 0.4, 0, 3.2, 1.4); k.cyl(0x3a2a1a, 2.5, 0.4, 0, 6.4, 1.4, PI / 2); k.box(st, 7.6, 1, 0.8, 0, 9.6, 1.6);
    for (let i = 0; i < 5; i++) k.box(dk, 28, 0.12, 3.06, 0, 1.6 + i * 1.6, 0);
    k.cyl(0xf0e4c4, 5.5, 5, 3, 9, -8); k.lo(0xffc83a, 5.4, 5, 5.4, 3, 11.4, -8); k.cyl(0xffc83a, 0.2, 2.4, 3, 17.2, -8); k.dot(0xffc83a, 0.5, 3, 18.4, -8);
    k.box(0xf0e4c4, 14, 4, 12, 3, 2, -8); for (const x of [-10, -7]) { k.cyl(0x6a4a2a, 0.3, 7, x, 3.5, -7); k.dot(0x2f9e4f, 2.4, x, 8, -7); }
  },
});
// things of the sky: grabbed once the ball is tall enough to reach them
Object.assign(BUILD, {
  seagull(k) { // gliding, wings out (long axis z)
    k.lo(0xffffff, 0.55, 0.24, 0.22, 0, 0.5, 0); k.box(0xe8eef4, 0.3, 0.04, 1.7, 0, 0.58, 0);
    for (const z of [-0.95, 0.95]) k.box(0x3a4250, 0.22, 0.045, 0.3, 0, 0.58, z);
    k.box(0xffa64a, 0.16, 0.06, 0.06, 0.34, 0.5, 0); k.box(0xffffff, 0.22, 0.05, 0.16, -0.36, 0.52, 0);
    for (const z of [-0.05, 0.05]) k.box(INK, 0.03, 0.03, 0.02, 0.22, 0.56, z);
  },
  balloon(k) { // hot-air balloon
    k.ball(0xff5e7a, 3.2, 3.6, 3.2, 0, 6.2, 0); k.box(0xffd23f, 4.6, 0.7, 4.6, 0, 6.2, 0); k.fr(0xff5e7a, 0.7, 2.3, 2.2, 0, 2.6, 0);
    k.box(0xb07a3c, 1.3, 1.1, 1.3, 0, 0.55, 0); k.box(0x8a5a26, 1.4, 0.16, 1.4, 0, 1.1, 0);
    for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) k.box(0x6b4a2a, 0.05, 1.0, 0.05, x, 1.6, z);
  },
  heli(k) { // long axis x, nose +x
    k.ball(0x2f86e8, 2.2, 1.5, 1.5, 0.6, 2.0, 0); k.ball(GLASS, 1.1, 1.0, 1.3, 1.9, 2.1, 0); k.box(0x2f86e8, 4.2, 0.4, 0.4, -3.0, 2.3, 0);
    k.box(0xffffff, 0.3, 1.5, 0.12, -5.0, 2.9, 0); k.box(STEEL, 0.25, 0.7, 0.25, 0.5, 3.6, 0); k.box(0x30343c, 9.0, 0.08, 0.5, 0.5, 4.0, 0); k.box(0x30343c, 0.5, 0.08, 9.0, 0.5, 4.02, 0);
    for (const z of [-1.1, 1.1]) { k.box(STEEL, 3.6, 0.12, 0.12, 0.6, 0.2, z); for (const x of [-0.4, 1.6]) k.box(STEEL, 0.1, 0.9, 0.1, x, 0.65, z); }
  },
  plane(k) { // a jet airliner, long axis x, nose +x
    const w = 0xffffff, st = 0xe8344e;
    k.add('cyl', w, 1.5, 17, 1.5, 0, 3.2, 0, 0, 0, PI / 2); k.add('cone', w, 1.5, 3, 1.5, 10, 3.2, 0, 0, 0, -PI / 2); k.add('cone', w, 1.5, 4, 1.5, -10.5, 3.4, 0, 0, 0, PI / 2);
    k.box(GLASS, 15, 0.45, 3.06, 0.5, 3.6, 0); k.box(st, 17, 0.25, 3.04, 0, 2.7, 0); k.box(GLASS, 0.9, 0.6, 2.2, 9.2, 3.7, 0);
    k.box(0xdfe3ea, 4.2, 0.3, 22, -0.5, 2.6, 0); k.box(st, 3.2, 4.2, 0.3, -10.2, 5.6, 0); k.box(0xdfe3ea, 2.4, 0.22, 8, -10.6, 3.9, 0);
    for (const z of [-5, 5]) { k.add('cyl', STEEL, 0.8, 2.8, 0.8, 0.6, 1.7, z, 0, 0, PI / 2); k.add('cyl', INK, 0.6, 0.2, 0.6, 2.05, 1.7, z, 0, 0, PI / 2); }
  },
  blimp(k) { // long axis x
    k.ball(0xffd23f, 11, 3.6, 3.6, 0, 5.4, 0); k.box(0xe8344e, 9, 1.3, 7.3, 0, 5.4, 0); k.box(0x30343c, 4.4, 1.3, 1.6, 0.6, 1.5, 0); k.box(GLASS, 3.8, 0.55, 1.64, 0.7, 1.7, 0);
    k.box(0xe8344e, 2.6, 3.2, 0.25, -9.6, 7.2, 0); k.box(0xe8344e, 2.6, 3.2, 0.25, -9.6, 3.6, 0); k.box(0xe8344e, 2.6, 0.25, 6.4, -9.6, 5.4, 0);
    for (const x of [-1, 2.2]) k.box(STEEL, 0.08, 1.2, 0.08, x, 2.4, 0);
  },
});
const VARIANTS = { tree: 3, person: 6, kid: 6, cat: 4, dog: 2, car: 5, mochi: 3, scooter: 3 };
const CACHE = new Map();
const _rr = {};
function thingEntry(id, v) {
  const key = id + ':' + v + (id === 'chadsign' ? SIGN_WORD : '');
  const painted = glbEntry(id, v); // a Tripo model for this id, once its file has loaded
  if (painted) return painted;
  let e = CACHE.get(key);
  if (!e) {
    const k = new Kit(); k.blocky = true;
    (BUILD[id] || BUILD[BUILD_LIKE[id]] || BUILD.candy)(k, v);
    e = finish(k, true);
    e.halfH = e.geo.boundingBox.max.y / 2;
    CACHE.set(key, e);
  }
  return e;
}

// the scared look of a person or kid: arms up, mouth open; same size and base as the calm one
const SCARED = new Map();
function scaredEntry(id, v) {
  const key = id + ':' + v;
  let e = SCARED.get(key);
  if (!e) {
    const calm = thingEntry(id, v), k = new Kit(); k.blocky = true;
    ARMS_UP = true; try { BUILD[id](k, v); } finally { ARMS_UP = false; }
    e = finish(k, true, calm.box);
    SCARED.set(key, e);
  }
  return e;
}
/** setScared(mesh, on): people and kids throw their hands up (other things are left alone). */
export function setScared(mesh, on) {
  const u = mesh.userData;
  if ((u.id !== 'person' && u.id !== 'kid') || !!u.scared === !!on) return;
  u.scared = !!on;
  if (glbCount(u.id)) return; // painted models have one pose
  mesh.geometry = on ? scaredEntry(u.id, u.variant).geo : thingEntry(u.id, u.variant).geo;
}

/**
 * makeThing(id[, variant]) -> THREE.Mesh at unit size (largest half-extent 1), base centre at origin,
 * front +z (vehicles: long axis x, nose +x). Scale it by THINGS[id].r.
 * Living / vehicle ids with colour variants are handed out round-robin unless variant is given.
 * Glowing parts (vending glass, lamps, light bars) are a child Mesh with an unlit material.
 */
/** The painted model of a city's own landmark, or null while it is not loaded (or the city has none). */
export function makeLandmark(city) {
  const e = city && landmarkEntry(city); if (!e) return null;
  const m = meshOf(e); m.userData.id = 'landmark'; m.userData.variant = 0; return m;
}
export function makeThing(id, variant) {
  const nv = glbCount(id) || VARIANTS[id] || 1;
  const v = variant !== undefined ? variant % nv : (_rr[id] = ((_rr[id] ?? -1) + 1) % nv);
  const mesh = meshOf(thingEntry(id, v));
  mesh.userData.id = id;
  mesh.userData.variant = v;
  return mesh;
}
/** Build every cached geometry now (call during a loading screen to avoid hitches). */
export function warmThings() { for (const id of Object.keys(THINGS)) for (let v = 0; v < (VARIANTS[id] || 1); v++) thingEntry(id, v); }

// ------------------------------------------------------------------ idle animation for living things
const STYLE = { kangaroo: 'hop', squirrel: 'hop', chihuahua: 'bounce', alien: 'float', toucan: 'peck', magpie: 'peck', flamingo: 'peck', samba: 'bounce', moose: 'sway', camel: 'sway', llama: 'sway', panda: 'sway', sheep: 'sway', frog: 'hop', mochi: 'hop', puffball: 'float', kid: 'bounce', pigeon: 'peck', whale: 'float', elephant: 'sway', cow: 'sway' };
/** animateThing(mesh, dt, t, panic): offsets position.y / rotation.z only; never accumulates drift. */
export function animateThing(mesh, dt, t, panic = false) {
  const u = mesh.userData, th = THINGS[u.id];
  if (!th || !th.alive) return;
  if (u._ph === undefined) { u._ph = (mesh.id * 2.399) % TAU; u._by = mesh.position.y; u._ly = mesh.position.y; }
  if (mesh.position.y !== u._ly) u._by = mesh.position.y; // the game moved it: take that as the new base
  const s = mesh.scale.y, st = STYLE[u.id] || 'walk', f = panic ? 2.6 : 1, ph = t * f + u._ph;
  let y = 0, rz = 0;
  if (st === 'hop') { const h = Math.sin(ph * 4.2); y = Math.max(0, h) ** 1.5 * (panic ? 0.45 : 0.18) * s; rz = panic ? Math.sin(ph * 9) * 0.12 : 0; }
  else if (st === 'float') { y = (0.04 + Math.sin(ph * 1.6) * 0.04) * s * (panic ? 2.5 : 1); rz = Math.sin(ph * 1.1) * (panic ? 0.12 : 0.04); }
  else if (st === 'peck') {
    if (panic) { y = Math.abs(Math.sin(ph * 5)) * 0.35 * s; rz = Math.sin(t * 38 + u._ph) * 0.18; }
    else { rz = Math.sin(ph * 2.3) * 0.06; y = Math.max(0, Math.sin(ph * 1.3)) ** 8 * 0.08 * s; }
  } else if (st === 'sway') { y = Math.abs(Math.sin(ph * 2.2)) * 0.02 * s * (panic ? 3 : 1); rz = Math.sin(ph * 2.2) * (panic ? 0.08 : 0.03); }
  else { const b = st === 'bounce' ? 0.07 : 0.04; y = Math.abs(Math.sin(ph * 3.4)) * b * s * (panic ? 2.4 : 1); rz = Math.sin(ph * 3.4) * (panic ? 0.14 : 0.04); }
  if (panic && st !== 'peck') rz += Math.sin(t * 27 + u._ph) * 0.06;
  mesh.position.y = u._by + y;
  mesh.rotation.z = rz;
  u._ly = mesh.position.y;
}

// ------------------------------------------------------------------ the hero
const HC = {
  skin: 0xffdcc4, hair: 0x1f4fe0, hair2: 0x2a5cf0, /* all one deep blue; hair2 a touch lighter so the spikes read */ hoodie: 0xe8404e, hoodie2: 0xb8303e, scarf: 0xf2b72c, scarf2: 0xc98a14,
  shorts: 0x26242c, shoe: 0xe03a44, sole: 0x1c1a22, iris: 0x2a7bff, iris2: 0x8fe0ff, pupil: 0x141436, mouth: 0x9a1f3a, star: 0xffd23f,
};
let HERO_GEO = null;
function heroGeos() {
  if (HERO_GEO) return HERO_GEO;
  const G = {};
  const mk = (fn) => { const k = new Kit(); fn(k); return finish(k, false).geo; };
  // leg, local origin at hip, foot bottom at y=-0.34
  // the block-built stand-in shown until models/chad.glb loads (current look: art/chad-v2-refs): blocky limbs, gold trims, black track pants, red sneakers
  // leg, local origin at hip, foot bottom at y=-0.34
  G.leg = mk((k) => {
    k.box(HC.shorts, 0.104, 0.27, 0.11, 0, -0.125, 0);
    for (const sx of [-1, 1]) k.box(HC.scarf, 0.008, 0.27, 0.024, sx * 0.053, -0.125, 0);
    k.box(HC.shoe, 0.112, 0.07, 0.175, 0, -0.288, -0.03);
    k.box(HC.scarf, 0.116, 0.014, 0.179, 0, -0.318, -0.03);
    k.box(HC.sole, 0.116, 0.02, 0.179, 0, -0.333, -0.03);
    k.box(HC.scarf, 0.05, 0.006, 0.05, 0, -0.252, -0.07);
    k.box(HC.shoe, 0.034, 0.008, 0.034, 0, -0.25, -0.07);
  });
  // torso, local origin at hip (world y .34). Faces -z.
  G.torso = mk((k) => {
    k.box(HC.shorts, 0.24, 0.07, 0.15, 0, 0.0, 0);
    k.box(HC.scarf, 0.262, 0.045, 0.182, 0, 0.045, 0);
    for (let i = -5; i <= 5; i++) k.box(HC.scarf2, 0.006, 0.04, 0.184, i * 0.023, 0.045, 0); // ribbing
    k.box(HC.hoodie, 0.25, 0.21, 0.175, 0, 0.17, 0);
    k.box(HC.hoodie2, 0.27, 0.06, 0.18, 0, 0.255, 0); // shoulders
    k.box(HC.hoodie2, 0.15, 0.006, 0.004, 0, 0.095, -0.089); // pocket seam
    for (const s of [-1, 1]) k.box(HC.hoodie2, 0.006, 0.05, 0.004, s * 0.075, 0.115, -0.089, 0, 0, s * 0.5);
    // chest emblem: a gold disc with a red four-point star
    k.add('cyl', HC.star, 0.052, 0.01, 0.052, 0, 0.165, -0.09, PI / 2);
    k.lo(HC.hoodie2, 0.011, 0.04, 0.008, 0, 0.165, -0.097);
    k.lo(HC.hoodie2, 0.04, 0.011, 0.008, 0, 0.165, -0.097);
    k.lo(HC.hoodie2, 0.02, 0.02, 0.008, 0, 0.165, -0.098, 0, 0, PI / 4);
    for (const s of [-1, 1]) k.box(WHITE, 0.012, 0.075, 0.01, s * 0.035, 0.235, -0.092);
    k.cyl(HC.skin, 0.04, 0.06, 0, 0.31, 0);
    // gold hood: a collar round the neck and the hood lying on the back
    k.box(HC.scarf, 0.2, 0.05, 0.16, 0, 0.3, 0.005);
    k.box(HC.scarf2, 0.2, 0.012, 0.16, 0, 0.276, 0.005);
    k.box(HC.scarf, 0.17, 0.13, 0.05, 0, 0.23, 0.1, -0.25, 0, 0);
    k.box(HC.scarf2, 0.12, 0.08, 0.02, 0, 0.215, 0.123, -0.25, 0, 0);
  });
  G.arm = mk((k) => {
    k.box(HC.hoodie, 0.088, 0.088, 0.088, 0, -0.01, 0);
    k.box(HC.hoodie, 0.078, 0.15, 0.078, 0, -0.085, 0);
    k.box(HC.scarf, 0.082, 0.018, 0.082, 0, -0.165, 0);
    k.box(HC.skin, 0.066, 0.065, 0.06, 0, -0.205, 0);
  });
  // head, local origin at neck; head centre at y .19; faces -z
  G.head = mk((k) => {
    k.ball(HC.skin, 0.215, 0.2, 0.2, 0, 0.19, 0);
    k.lo(HC.skin, 0.13, 0.08, 0.12, 0, 0.09, -0.06);
    for (const s of [-1, 1]) k.add('dot', BLUSH, 0.038, 0.018, 0.012, s * 0.12, 0.115, -0.152);
    for (const s of [-1, 1]) k.lo(HC.skin, 0.026, 0.042, 0.03, s * 0.212, 0.165, 0.01); // ears
    for (const s of [-1, 1]) k.lo(HC.pupil, 0.052, 0.013, 0.012, s * 0.085, 0.258, -0.186, 0, 0, s * 0.22); // thick, determined brows
  });
  G.hair = mk((k) => {
    const c = [0, 0.19, 0];
    k.add('cap', HC.hair, 0.229, 0.219, 0.223, 0, 0.2, 0.006, 0.55);
    const spikes = [
      [[0, 1, 0.25], 0.12, 0.06], [[0.55, 0.8, 0.1], 0.14, 0.058], [[-0.55, 0.8, 0.1], 0.14, 0.058],
      [[0.3, 0.7, 0.65], 0.18, 0.062], [[-0.3, 0.7, 0.65], 0.18, 0.062], [[0.75, 0.45, 0.45], 0.15, 0.055],
      [[-0.75, 0.45, 0.45], 0.15, 0.055], [[0, 0.45, 0.9], 0.2, 0.065], [[0.45, 0.05, 0.9], 0.16, 0.055],
      [[-0.45, 0.05, 0.9], 0.16, 0.055], [[0, -0.2, 1], 0.13, 0.05], [[0.25, 0.9, -0.35], 0.1, 0.05], [[-0.25, 0.9, -0.35], 0.1, 0.05],
    ];
    spikes.forEach(([d, len, r], i) => {
      const v = new THREE.Vector3(...d).normalize();
      k.spike(i % 2 ? HC.hair2 : HC.hair, [c[0] + v.x * 0.18, c[1] + v.y * 0.18, c[2] + v.z * 0.18], d, len + 0.04, r);
    });
    for (let i = -2; i <= 2; i++) { // bangs over the forehead
      const a = i * 0.33, p = 0.78;
      const bx = 0.2 * Math.sin(p) * Math.sin(a), by = 0.19 + 0.21 * Math.cos(p), bz = -0.205 * Math.sin(p) * Math.cos(a);
      k.spike(i % 2 ? HC.hair2 : HC.hair, [bx, by, bz], [Math.sin(a) * 0.35, -1, -0.45], 0.1 - Math.abs(i) * 0.008, 0.045);
    }
    for (const s of [-1, 1]) k.spike(HC.hair, [s * 0.195, 0.2, -0.07], [s * 0.15, -1, -0.12], 0.16, 0.042); // side locks
    // gold star hair clip
    const d = new THREE.Vector3(-0.75, 0.45, -0.5).normalize();
    k.facing('star', HC.star, [0.06, 0.06, 0.1], [d.x * 0.235, 0.19 + d.y * 0.235, d.z * 0.235], [d.x, d.y, d.z]);
  });
  // eyes, local origin at eye-centre height (head-local y .17) so scale.y blinks in place
  G.eyes = mk((k) => {
    for (const s of [-1, 1]) {
      const x = s * 0.09;
      k.lo(WHITE, 0.07, 0.088, 0.02, x, 0, -0.172);
      k.lo(HC.iris, 0.06, 0.078, 0.016, x, -0.004, -0.185);
      k.lo(HC.iris2, 0.044, 0.032, 0.01, x, -0.04, -0.194);
      k.lo(HC.pupil, 0.03, 0.044, 0.01, x, 0.002, -0.197);
      k.add('dot', WHITE, 0.024, 0.027, 0.006, x + 0.022, 0.03, -0.204);
      k.add('dot', WHITE, 0.011, 0.011, 0.005, x - 0.02, -0.036, -0.204);
      k.lo(HC.pupil, 0.076, 0.017, 0.014, x, 0.078, -0.184, 0, 0, s * 0.04);
    }
  });
  G.mouth = mk((k) => { k.lo(HC.mouth, 0.054, 0.022, 0.012, 0, 0, 0); k.add('dot', 0xff6f8a, 0.03, 0.01, 0.008, 0, -0.01, -0.006); });
  G.seg = mk((k) => { k.box(HC.scarf, 0.07, 0.014, 0.11, 0, 0, 0.055); k.box(HC.scarf2, 0.072, 0.016, 0.025, 0, 0, 0.085); });
  G.segEnd = mk((k) => { k.box(HC.scarf, 0.07, 0.014, 0.1, 0, 0, 0.05); for (let i = -1; i <= 1; i++) k.box(HC.scarf2, 0.014, 0.012, 0.04, i * 0.025, 0, 0.115); });
  // orb decorations
  G.rings = mk((k) => {
    k.add('ring', WHITE, 1.002, 1.002, 0.25, 0, 0, 0, 0.5, 0.3, 0);
    k.add('ring', WHITE, 1.002, 1.002, 0.25, 0, 0, 0, -0.9, 1.4, 0.4);
    k.add('ring', WHITE, 1.002, 1.002, 0.18, 0, 0, 0, 1.6, -0.6, 0.2);
  });
  G.glint = mk((k) => {
    const d = new THREE.Vector3(-0.45, 0.6, 0.66).normalize();
    k.facing('sphere', WHITE, [0.2, 0.09, 0.02], [d.x * 0.985, d.y * 0.985, d.z * 0.985], [d.x, d.y, d.z]);
    const e = new THREE.Vector3(-0.2, 0.42, 0.88).normalize();
    k.facing('dot', WHITE, [0.05, 0.05, 0.015], [e.x * 0.99, e.y * 0.99, e.z * 0.99], [e.x, e.y, e.z]);
  });
  G.orb = new THREE.SphereGeometry(1, 28, 18);
  G.rim = new THREE.SphereGeometry(1.01, 28, 18);
  HERO_GEO = G;
  return G;
}
let HERO_MAT = null;
function heroMats() {
  if (HERO_MAT) return HERO_MAT;
  HERO_MAT = {
    orb: new THREE.MeshToonMaterial({ color: 0x9ff5e6, gradientMap: gradientMap(), transparent: true, opacity: 0.13, depthWrite: false }),
    rings: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false }),
    glint: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }),
    rim: new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(0xd8fff8) }, power: { value: 2.2 }, strength: { value: 0.85 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 color; uniform float power; uniform float strength; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), power); gl_FragColor = vec4(color, f*strength); }',
      transparent: true, depthWrite: false,
    }),
  };
  return HERO_MAT;
}

/**
 * makeHero(hatId) -> THREE.Group, origin = orb centre. userData:
 *  orb (Mesh r=1, rolls; children: inner, swirl rings), inner (Group of swallowed minis), rim, glint,
 *  rider (Group, feet at y=0, faces -z), body, torso, head, hair, eyes, mouth, legs[2], arms[2],
 *  tails[2][3] (scarf segment pivots), hat (may arrive async), orbR, riderScale.
 */
export function makeHero(hatId = 'none') {
  const G = heroGeos(), M = heroMats(), tm = thingMaterial();
  const hero = new THREE.Group();
  const orb = new THREE.Mesh(G.orb, M.orb); orb.renderOrder = 2; hero.add(orb);
  const inner = new THREE.Group(); orb.add(inner);
  const shell = new THREE.Group(); orb.add(shell); // gulped things tumbling INSIDE the clear ball, rolling with it
  const rings = new THREE.Mesh(G.rings, M.rings); rings.renderOrder = 3; orb.add(rings);
  const rim = new THREE.Mesh(G.rim, M.rim); rim.renderOrder = 4; hero.add(rim);
  const glint = new THREE.Mesh(G.glint, M.glint); glint.renderOrder = 5; hero.add(glint);

  const rider = new THREE.Group(); hero.add(rider);
  const body = new THREE.Group(); rider.add(body);
  const legs = [-1, 1].map((s) => { const l = new THREE.Mesh(G.leg, tm); l.position.set(s * 0.066, 0.34, 0); body.add(l); return l; });
  const torso = new THREE.Group(); torso.position.y = 0.34; body.add(torso);
  torso.add(new THREE.Mesh(G.torso, tm));
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.175, 0.255, 0); a.add(new THREE.Mesh(G.arm, tm)); a.userData.side = s; torso.add(a); return a; });
  const head = new THREE.Group(); head.position.y = 0.32; head.scale.setScalar(1.24); torso.add(head);
  head.add(new THREE.Mesh(G.head, tm));
  const hair = new THREE.Mesh(G.hair, tm); head.add(hair); // pivot at neck
  const eyes = new THREE.Mesh(G.eyes, tm); eyes.position.y = 0.16; eyes.scale.set(0.88, 0.85, 1); head.add(eyes);
  const mouth = new THREE.Mesh(G.mouth, tm); mouth.position.set(0, 0.085, -0.163); head.add(mouth);
  const tails = [[0.035, 0.29, 0.09], [-0.03, 0.28, 0.095]].map((p, ti) => {
    const chain = []; let parent = torso;
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      if (i === 0) g.position.set(...p); else g.position.z = 0.1;
      parent.add(g); parent = g; chain.push(g);
    }
    chain[0].rotation.y = ti ? -0.12 : 0.12;
    return chain;
  });
  hero.userData = {
    orb, inner, shell, rings, rim, glint, rider, body, torso, head, hair, eyes, mouth, legs, arms, tails, hat: null,
    orbR: 1, riderScale: 1, phase: 0, blinkT: 2 + Math.random() * 2, sRun: 0, sAir: 0, sCheer: 0, sLean: 0,
  };
  // Chad's real model replaces the block-built one as soon as it has loaded (the blocks stay as the fallback)
  const useRig = () => {
    const rig = makeChadRig(); if (!rig) return;
    for (const l of legs) l.visible = false; torso.visible = false;
    body.add(rig.root); hero.userData.rig = rig;
    const h = hero.userData.hat; if (h) seatHat(hero, h);
  };
  if (chadReady()) useRig(); else loadChad(gradientMap()).then((ok) => { if (ok) useRig(); });
  if (hatId && hatId !== 'none') {
    import('./models.js').then((m) => {
      const h = m.makeHat && m.makeHat(hatId);
      if (!h) return;
      hero.userData.hat = h; seatHat(hero, h);
    }).catch(() => {});
  }
  setHeroSize(hero, 1);
  return hero;
}

function seatHat(hero, h) { // on the model's head bone when it is there, else on the block head
  const u = hero.userData;
  if (u.rig) { h.scale.setScalar(HAT_RIG.s); h.position.set(0, HAT_RIG.y, HAT_RIG.z); u.rig.hatAnchor.add(h); }
  else { h.scale.setScalar(0.26); h.position.set(0, 0.37, 0.01); u.head.add(h); }
}
const HAT_RIG = { s: 0.34, y: 0.36, z: 0 };

/** setHeroSize(hero, orbR): orb (and inner) radius = orbR; rider grows slowly and stands on top. */
const POWER_LOOK = [0xd8fff8, 0x9ff5ff, 0x8dff9a, 0xffe45c, 0xff9a3c, 0xff5ce0];
let BALL_TINT = null;
/** setBallLook(hex | null): tint the glass, its swirl rings and its resting rim; null = the classic clear ball. Call before makeHero. */
export function setBallLook(hex) {
  const M = heroMats(); BALL_TINT = hex;
  M.orb.color.setHex(hex ?? 0x9ff5e6); M.orb.opacity = hex ? 0.24 : 0.13;
  M.rings.color.setHex(hex ?? 0xffffff); M.rings.opacity = hex ? 0.6 : 0.45;
}
export function setHeroSize(hero, orbR) {
  const u = hero.userData;
  u.orbR = orbR;
  u.orb.scale.setScalar(orbR); u.rim.scale.setScalar(orbR); u.glint.scale.setScalar(orbR);
  // power-up looks: the ball gets a hotter glow and spinning energy halos as it grows
  { const st = orbR < 1 ? 0 : orbR < 1.9 ? 1 : orbR < 3.6 ? 2 : orbR < 7 ? 3 : orbR < 14 ? 4 : 5;
    if (st !== u.powerStage) {
      u.powerStage = st; const col = st === 0 && BALL_TINT ? BALL_TINT : POWER_LOOK[st];
      u.rim.material.uniforms.color.value.setHex(col); u.rim.material.uniforms.strength.value = 0.85 + st * 0.05; u.rim.material.uniforms.power.value = 2.2 - st * 0.16;
      if (!u.halos) { u.halos = new THREE.Group(); hero.add(u.halos);
        for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(new THREE.TorusGeometry(1.16 + i * 0.1, 0.022, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); h.rotation.set(Math.PI / 2 + (i - 1) * 0.5, i * 1.1, 0); h.renderOrder = 6; u.halos.add(h); } }
      u.halos.children.forEach((h, i) => { h.visible = st >= 2 + i; h.material.color.setHex(col); });
    }
    if (u.halos) u.halos.scale.setScalar(orbR); }
  u.riderScale = clamp(0.75 * Math.pow(orbR, 0.45), 0.55, 6);
  u.rider.scale.setScalar(u.riderScale);
  u.rider.position.y = orbR;
  if (u.shell) for (let i = u.shell.children.length - 1; i >= 0; i--) {
    placeStuck(u, u.shell.children[i]);
  }
}

/** animateHero(hero, dt, t, { speed, lean, air, roll, cheer }) */
export function animateHero(hero, dt, t, { speed = 0, lean = 0, air = false, roll = 0, cheer = false, carry = false } = {}) {
  const u = hero.userData;
  u.orb.rotation.x = -roll;
  if (u.halos) u.halos.children.forEach((h, i) => { h.rotation.z += dt * (1.4 + i * 0.7) * (i % 2 ? -1 : 1); h.rotation.x += dt * 0.35 * (i + 1); });
  u.inner.rotation.y = Math.sin(t * 0.7) * 0.25;
  // things rolling up under Chad's feet press into the ball so they never poke through him
  const k = Math.min(1, dt * 8);
  u.sRun += (clamp(Math.abs(speed) / 4, 0, 1) - u.sRun) * k;
  u.sAir += ((air ? 1 : 0) - u.sAir) * Math.min(1, dt * 12);
  u.sCheer += ((cheer ? 1 : 0) - u.sCheer) * k;
  u.sCarry = (u.sCarry || 0) + ((carry ? 1 : 0) - (u.sCarry || 0)) * k; /* arms folded in front, cradling something */
  u.sLean += (clamp(lean, -1, 1) - u.sLean) * k;
  const run = u.sRun * (1 - u.sAir), air1 = u.sAir, ch = u.sCheer * (1 - u.sAir);
  u.phase += dt * (u.sRun > 0.05 ? 5 + 9 * u.sRun : 2.2);
  const ph = u.phase, sw = Math.sin(ph) * (0.15 + 0.8 * run);
  if (u.rig) { poseChad(u, t, ph, run, air1, ch); return; }
  // legs: swing, tuck in the air
  u.legs[0].rotation.x = sw * (1 - air1) + air1 * 1.0;
  u.legs[1].rotation.x = -sw * (1 - air1) + air1 * 0.55;
  u.legs[0].position.y = 0.34 + Math.max(0, -Math.sin(ph)) * 0.04 * run + air1 * 0.06;
  u.legs[1].position.y = 0.34 + Math.max(0, Math.sin(ph)) * 0.04 * run + air1 * 0.04;
  // arms: opposite swing; up for air / cheer
  const up = Math.max(air1, ch);
  for (const a of u.arms) {
    const s = a.userData.side, swing = (s > 0 ? sw : -sw) * 1.1;
    const wave = ch * Math.sin(t * 11 + s) * 0.3;
    a.rotation.x = swing * (1 - up) - 0.25 * run * (1 - up);
    a.rotation.z = (s * 0.22) * (1 - up) + s * (2.55 + wave) * up;
  }
  // body: lean forward with speed, sideways with steering, bob while running, hop when cheering
  u.body.rotation.x = -0.32 * run - 0.1 * air1;
  u.body.rotation.z = -u.sLean * 0.35;
  u.body.position.y = Math.abs(Math.sin(ph)) * 0.035 * run + Math.abs(Math.sin(t * 7)) * 0.16 * ch + air1 * 0.03;
  u.torso.rotation.y = Math.sin(ph) * 0.18 * run;
  u.head.rotation.x = 0.22 * run + Math.sin(t * 2.1) * 0.03 - 0.15 * ch;
  u.head.rotation.z = u.sLean * 0.15 + Math.sin(t * 1.7) * 0.04 * (1 - run);
  u.head.rotation.y = -u.torso.rotation.y * 0.8;
  u.hair.scale.y = 1 + Math.sin(ph * 2) * 0.04 * run + Math.sin(t * 14) * 0.03 * ch;
  // blink every 2-5 s
  u.blinkT -= dt;
  if (u.blinkT < 0) u.blinkT = 2 + Math.random() * 3;
  u.eyes.scale.y = u.blinkT < 0.12 ? 0.12 : air1 > 0.5 ? 1.12 : 1;
  const open = Math.max(air1, ch * 0.8, run * 0.3);
  u.mouth.scale.set(1 - 0.15 * open, 1 + 2.4 * open, 1);
  // scarf tails stream toward +z, flutter with a travelling sine
  const wind = clamp(0.2 + 0.8 * u.sRun + air1 * 0.5, 0, 1);
  u.tails.forEach((chain, ti) => chain.forEach((g, i) => {
    const wave = Math.sin(t * (6 + 9 * wind) - i * 1.2 + ti * 1.7) * (0.18 + 0.35 * wind);
    g.rotation.x = (i === 0 ? 1.25 + (0.15 - 1.25) * wind : 0.12 * (1 - wind)) + wave;
    if (i > 0) g.rotation.y = Math.sin(t * 5 + i + ti * 2) * 0.15 * wind;
  }));
}

// Chad's model: every turn is in rider space (x = his right, y = up, he faces -z).
function poseChad(u, t, ph, run, air1, ch) {
  const R = u.rig, s = Math.sin(ph), c = Math.cos(ph), g = 1 - air1, up = Math.max(air1, ch);
  R.reset();
  const stride = (0.12 + 0.75 * run) * g;
  // legs: thigh swings, knee folds on the back-swing; both tuck in the air
  [['Left', 1], ['Right', -1]].forEach(([side, sg]) => {
    const sw = s * sg * stride, lift = Math.max(0, -c * sg) * run * g;
    R.turn(side + 'UpLeg', 'x', sw + 0.55 * lift + air1 * (sg > 0 ? 1.1 : 0.6));
    R.turn(side + 'Leg', 'x', -(0.25 * run * g + 1.1 * lift) - air1 * (sg > 0 ? 1.3 : 0.9));
    R.turn(side + 'Foot', 'x', 0.3 * lift);
    // arms: down by his sides, swinging against the legs; thrown up for air and cheers
    const out = sg > 0 ? 1 : -1; // which way z lowers this arm
    const wave = ch * Math.sin(t * 11 + sg) * 0.3;
    const cy = (u.sCarry || 0) * (1 - up), fr = 1 - cy; /* carrying: both arms reach forward and fold up under what he holds, no swinging */
    R.turn(side + 'Arm', 'z', out * ((ARM_DOWN * fr + CARRY.z * cy) * (1 - up) - (ARM_UP + wave) * up));
    R.turn(side + 'Arm', 'x', (-s * sg * (0.2 + 0.9 * run) - 0.15 * run) * (1 - up) * fr + CARRY.arm * cy);
    R.turn(side + 'ForeArm', 'x', (0.25 + 0.9 * run) * (1 - up) * fr + CARRY.fore * cy);
    R.turn(side + 'ForeArm', 'y', -out * CARRY.in * cy);
  });
  // body: lean into the run and the steering, twist with the stride, bob, hop when cheering
  R.turn('Spine', 'y', s * 0.16 * run); R.turn('Spine1', 'x', -0.1 * run);
  R.turn('Neck', 'y', -s * 0.12 * run);
  R.turn('Head', 'x', 0.2 * run + Math.sin(t * 2.1) * 0.03 - 0.18 * ch - 0.12 * air1);
  R.turn('Head', 'z', u.sLean * 0.15 + Math.sin(t * 1.7) * 0.04 * (1 - run));
  u.body.rotation.x = -0.3 * run - 0.1 * air1;
  u.body.rotation.z = -u.sLean * 0.35;
  u.body.position.y = Math.abs(s) * 0.035 * run + Math.abs(Math.sin(t * 7)) * 0.16 * ch + air1 * 0.03;
}
let ARM_DOWN = 0.42, ARM_UP = 1.9;
const CARRY = { z: 0.3, arm: 0.75, fore: 1.15, in: 0.35 };
export function _tuneCarry(o) { Object.assign(CARRY, o); }
export function _tuneChad(o) { if (o.down != null) ARM_DOWN = o.down; if (o.up != null) ARM_UP = o.up; Object.assign(HAT_RIG, o.hat || {}); }

/** addSwallowed(hero, id): a mini copy tumbles inside the orb (orb-local, so it grows with the orb). Cap 24. */
export function addSwallowed(hero, id) {
  const u = hero.userData;
  if (!THINGS[id]) return null;
  // It goes INSIDE the clear ball: a random spot in the ball's volume, tumbling round with it.
  // As the ball grows the old things get relatively smaller, so the ball keeps filling up.
  const m = makeThing(id);
  const e = thingEntry(id, m.userData.variant);
  m.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
  const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  m.userData.dir = dir; m.userData.depth = Math.cbrt(Math.random()); m.userData.wr = THINGS[id].r;
  m.userData.off = new THREE.Vector3(0, e.halfH, 0).applyEuler(m.rotation);
  u.shell.add(m);
  while (u.shell.children.length > 140) u.shell.remove(u.shell.children[0]);
  placeStuck(u, m);
  return m;
}
const X_AXIS = new THREE.Vector3(1, 0, 0);
function placeStuck(u, m) {
  const R = u.orbR || 1, real = m.userData.wr / R, s = Math.min(0.4, Math.max(R < 2 ? 0.13 : Math.max(0.065, 0.13 * Math.sqrt(2 / R)), real * 1.1)); // a huge ball: its contents look small, so you still see through it m.userData.real = real;
  m.scale.setScalar(s);
  // keep the whole thing inside the glass: its centre can go no further out than (0.92 - its size)
  m.position.copy(m.userData.dir).multiplyScalar(Math.max(0, 0.92 - s) * m.userData.depth).addScaledVector(m.userData.off, -s);
  m.userData.s = s;
}

// ------------------------------------------------------------------ decor (not edible, real metres)
const BLOCK_COLS = [0xffd9c2, 0xc2e3ff, 0xd9f2c2, 0xf2d9ff, 0xfff0c2, 0xffc2d4, 0xdfe3ea, 0xc2f2ea];
const pick = (rnd, a) => a[Math.floor(rnd() * a.length) % a.length];
const shade = (hex, f) => new THREE.Color(hex).multiplyScalar(f);
function windows(k, rnd, w, d, h, y0, litCol, darkCol, litP) {
  const faces = [[0, 0, d / 2 + 0.03, w], [PI, 0, -d / 2 - 0.03, w], [PI / 2, w / 2 + 0.03, 0, d], [-PI / 2, -w / 2 - 0.03, 0, d]];
  const rows = Math.max(1, Math.floor((h - y0 - 1) / 3));
  for (const [ry, fx, fz, span] of faces) {
    const cols = Math.max(1, Math.floor(span / 2.8)), step = span / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = -span / 2 + step * (c + 0.5), y = y0 + 1.2 + r * 3;
      const x = fx + Math.cos(ry) * u, z = fz - Math.sin(ry) * u;
      k.quad(rnd() < litP ? litCol : darkCol, step * 0.5, 1.6, x, y, z, ry);
    }
  }
}
// 3x5 block letters for hillside signs
const GLYPH = { C: '111100100100111', H: '101101111101101', A: '010101111101101', D: '110101101101110', W: '101101111111101', O: '111101101101111', L: '100100100100111', Y: '101101010010010' };
// the big sign on the LA hill reads HOLLYWOOD until Chad rewrites it in the Los Angeles cut scene
let SIGN_WORD = 'HOLLYWOOD';
export function setSignWord(w) { if (w === SIGN_WORD) return; SIGN_WORD = w; for (const k of [...CACHE.keys()]) if (k.startsWith('chadsign:')) CACHE.delete(k); }
export const signWord = () => SIGN_WORD;
function blockText(k, text, cell, cx, y0, z, col = WHITE, tall = 1) {
  const W = text.length * 4 - 1, ch = cell * tall;
  [...text].forEach((c0, i) => { const g = GLYPH[c0]; if (!g) return;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') k.box(col, cell, ch, cell * 0.6, cx + (i * 4 + c - W / 2 + 0.5) * cell, y0 + (4.5 - r) * ch, z); });
  // scaffold legs behind every letter, right down to the hillside
  for (let i = 0; i < text.length; i++) for (const dx of [0, 2]) k.box(0x8a8fa0, cell * 0.22, y0 + ch, cell * 0.22, cx + (i * 4 + dx - W / 2 + 0.5) * cell, (y0 + ch) / 2, z - cell * 0.5);
}
/** One letter of the hill sign as its own mesh (for the cut scene), unit cell, standing on y = 0. */
export function makeSignLetter(ch, tall = 2.2) {
  const k = new Kit(); k.blocky = true; const g = GLYPH[ch] || GLYPH.O;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') k.box(WHITE, 1, tall, 0.6, c - 1, (4.5 - r) * tall, 0);
  return meshOf(finish(k, false));
}
// a Russian nesting doll, unit size s
function doll(k, s, col) {
  k.add('ball', col, 1.1 * s, 1.2 * s, 1.1 * s, 0, 1.1 * s, 0); k.add('ball', col, 0.8 * s, 0.85 * s, 0.8 * s, 0, 2.5 * s, 0);
  k.add('ball', 0xffdcc4, 0.5 * s, 0.5 * s, 0.1 * s, 0, 2.5 * s, 0.72 * s); k.box(0xffffff, 1.1 * s, 0.9 * s, 0.1 * s, 0, 1.1 * s, 1.0 * s);
  for (const x of [-0.18, 0.18]) k.box(0x1d1530, 0.08 * s, 0.1 * s, 0.05 * s, x * s, 2.6 * s, 0.82 * s);
  k.add('ball', 0xff5d8f, 0.25 * s, 0.25 * s, 0.1 * s, 0, 1.2 * s, 1.08 * s); k.add('ball', 0xffd23f, 0.18 * s, 0.18 * s, 0.1 * s, 0, 1.2 * s, 1.12 * s);
}
function signHill(k, R, H) {
  k.add('hemi', 0x9aa85a, R, H, R * 0.7, 0, 0, 0);
  k.add('hemi', 0xb0a060, R * 0.6, H * 0.7, R * 0.45, -R * 0.45, 0, -R * 0.1);
  k.add('hemi', 0x86a050, R * 0.5, H * 0.6, R * 0.4, R * 0.5, 0, -R * 0.15);
  // big tall letters right across the front of the hill, so the sign reads from far off
  const word = SIGN_WORD, cell = (R * 1.85) / (word.length * 4 - 1);
  blockText(k, word, cell, 0, H * 0.32, R * 0.74, WHITE, 2.2);
}
const DECOR = {
  stalintower(k) { BUILD.stalintower(k); },
  // Hollywood: a red movie palace with a green pagoda roof and two big stone dogs
  chinesetheater(k) {
    k.box(0x9a2a24, 16, 9, 8, 0, 4.5, 0); k.box(0xd8302f, 8, 12, 1, 0, 6, 4.4);
    k.box(0x2f6a4a, 12, 0.8, 4, 0, 12.6, 4, 0.25); k.box(0x2f6a4a, 9, 0.8, 3, 0, 14.2, 3.4, 0.3); k.box(0x2f6a4a, 5, 2, 2, 0, 15.6, 3);
    for (const s of [-1, 1]) { k.cyl(0xd8302f, 0.5, 11, s * 3.2, 5.5, 5.2); k.box(0x8a8a80, 1.4, 2.2, 2, s * 6, 1.1, 6); }
    k.box(0xffd23f, 5, 1.4, 0.2, 0, 9.2, 5); k.box(0x1d1e2e, 3, 4, 0.2, 0, 2, 4.95);
  },
  // Rio: little bright houses stacked up a hillside
  favela(k, rnd) {
    const cols = [0xff6a4a, 0xffd23f, 0x3fa9ff, 0x3fd47a, 0xff9ad0, 0xf4f0e6, 0xa86fd8];
    for (let y = 0; y < 4; y++) for (let x = -2 + (y > 1 ? 1 : 0); x <= 2 - (y > 1 ? 1 : 0); x++) { if (rnd() < 0.2) continue;
      const w = 3.2 + rnd() * 0.8, h = 2.6 + rnd() * 0.6, px = x * 3.5 + (rnd() - 0.5), py = y * 2.7, pz = -y * 2.4, c = pick(rnd, cols);
      k.box(c, w, h, 3.2, px, py + h / 2, pz); k.box(0x3a2a2a, 0.7, 1.4, 0.1, px - 0.7, py + 0.7, pz + 1.62); k.box(0xbfe8ff, 0.8, 0.8, 0.1, px + 0.7, py + 1.6, pz + 1.62); k.box(shade(c, 0.7), w + 0.3, 0.2, 3.5, px, py + h, pz); }
    k.box(0x4a8a4a, 18, 1, 12, 0, -0.4, -3);
  },
  // New York: a brick walk-up with a fire escape and a wooden water tank on the roof
  watertower(k, rnd) {
    const w = 8 + rnd() * 3, d = 8, h = 14 + rnd() * 8, col = pick(rnd, [0x9a4a3a, 0xb05a44, 0x7a4a3a, 0xa87858]);
    k.box(col, w, h, d, 0, h / 2, 0); windows(k, rnd, w, d, h, 1.5, 0xfff0b8, 0x2a2a3a, 0.5); k.box(shade(col, 0.7), w + 0.5, 0.6, d + 0.5, 0, h, 0);
    for (let y = 4; y < h - 2; y += 3) { k.box(0x2a2a30, w * 0.5, 0.12, 1.1, 0, y, d / 2 + 0.6); k.beam(0x2a2a30, [-w * 0.2, y - 3, d / 2 + 0.9], [w * 0.2, y, d / 2 + 0.9], 0.12, 'box'); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0x3a3a40, 0.2, 2.4, 0.2, x * 1.1 + w * 0.2, h + 1.2, z * 1.1);
    k.cyl(0x8a5a34, 1.7, 3, w * 0.2, h + 3.8, 0); k.add('cone', 0x5a3a24, 1.9, 1.4, 1.9, w * 0.2, h + 6, 0);
  },
  // Honolulu: a thatched beach hut with torches
  tikihut(k, rnd) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0x7a5a34, 0.22, 3.4, x * 2.2, 1.7, z * 1.8);
    k.add('prism', 0xc8a850, 3.4, 3, 5.6, 0, 4.9, 0); k.box(0xb89840, 7, 0.3, 5.9, 0, 3.4, 0);
    k.box(0x8a6a3a, 4.4, 1.1, 0.5, 0, 0.9, 1.8); k.box(pick(rnd, [0xff6a4a, 0x3fd4c8, 0xffd23f]), 4.6, 0.25, 0.9, 0, 1.55, 1.8);
    for (const x of [-3.4, 3.4]) { k.cyl(0x6a4a2a, 0.1, 2.6, x, 1.3, 2.6); k.glow(() => k.dot(0xffa64a, 0.32, x, 2.8, 2.6)); }
  },
  // Mexico: a bright flat-roofed house with paper flags
  adobe(k, rnd) {
    const w = 7 + rnd() * 3, d = 7, h = 5 + rnd() * 4, col = pick(rnd, [0xff7a4a, 0xffc83f, 0xe84f7a, 0x3fb8c8, 0x7ad85a, 0xc86fd8]);
    k.box(col, w, h, d, 0, h / 2, 0); k.box(shade(col, 1.15), w + 0.4, 0.7, d + 0.4, 0, h + 0.1, 0); k.box(shade(col, 0.6), w + 0.1, 0.9, d + 0.1, 0, 0.45, 0);
    k.box(0x5a3a24, 1.4, 2.6, 0.15, 0, 1.3, d / 2 + 0.04); for (const x of [-1, 1]) { k.box(0xbfe8ff, 1.3, 1.5, 0.12, x * w * 0.3, h * 0.6, d / 2 + 0.04); k.box(0x3fa94a, 1.5, 0.4, 0.5, x * w * 0.3, h * 0.6 - 1, d / 2 + 0.3); k.dot(0xff4f6d, 0.25, x * w * 0.3, h * 0.6 - 0.6, d / 2 + 0.4); }
    for (let i = 0; i < 7; i++) k.box([0xff4f9a, 0xffd23f, 0x3fd47a, 0x3fa9ff][i % 4], 0.7, 0.6, 0.05, -w / 2 + (i + 0.5) * w / 7, h - 0.4 - Math.sin(i / 6 * PI) * 0.5, d / 2 + 0.6);
  },
  // the desert cities: a slim prayer tower with a balcony
  minaret(k, rnd) {
    const h = 16 + rnd() * 8, st = pick(rnd, [0xe8d8b0, 0xf0e4c4, 0xdccca0]);
    k.box(st, 3.4, 5, 3.4, 0, 2.5, 0); k.cyl(st, 1.2, h, 0, 5 + h / 2, 0); k.cyl(shade(st, 0.85), 1.9, 0.5, 0, 5 + h * 0.7, 0); k.cyl(shade(st, 0.85), 1.7, 0.5, 0, 5 + h, 0);
    k.cyl(st, 0.9, 2.2, 0, 6.3 + h, 0); k.add('cone', pick(rnd, [0x3fa9a0, 0xd8a030, 0x4a7ac8]), 1.2, 2.6, 1.2, 0, 8.7 + h, 0); k.dot(0xffd23f, 0.3, 0, 10.2 + h, 0);
    k.box(0x4a3a2a, 1, 2.2, 0.1, 0, 1.1, 1.72);
  },
  // Jerusalem: a golden-stone house with arched windows and a flat roof
  stonehouse(k, rnd) {
    const w = 8 + rnd() * 4, d = 7, h = 6 + rnd() * 5, st = pick(rnd, [0xe8d4a0, 0xdcc890, 0xf0dcae]);
    k.box(st, w, h, d, 0, h / 2, 0); for (let i = 0; i < 6; i++) k.box(shade(st, 0.9), w / 9, 0.8, 0.5, -w / 2 + (i + 0.5) * w / 6, h + 0.4, d / 2 - 0.25);
    for (let y = 2.2; y < h - 1; y += 3) for (const x of [-1, 0, 1]) { k.box(0x3a4a5a, 1, 1.5, 0.1, x * w * 0.3, y, d / 2 + 0.04); k.cyl(0x3a4a5a, 0.5, 0.1, x * w * 0.3, y + 0.75, d / 2 + 0.04, PI / 2); }
    k.lo(st, w * 0.22, w * 0.16, w * 0.22, w * 0.2, h + 0.2, -d * 0.15); k.box(0x5a3a24, 1.3, 2.3, 0.12, -w * 0.3, 1.15, d / 2 + 0.05);
  },
  // the islands of the north: a painted pub with a hanging sign and flower baskets
  pub(k, rnd) {
    const w = 8 + rnd() * 3, d = 7, h = 8 + rnd() * 3, col = pick(rnd, [0x1f6a4a, 0xa8282a, 0x1f3a7a, 0x2a2a30, 0xd8a030]);
    k.box(0xf0e4d0, w, h, d, 0, h / 2, 0); k.box(col, w + 0.2, 3.4, d + 0.2, 0, 1.7, 0); k.box(0xffd23f, w * 0.7, 0.7, 0.1, 0, 3.0, d / 2 + 0.14);
    k.glow(() => { for (const x of [-1, 1]) k.box(0xffe8a0, w * 0.28, 1.6, 0.1, x * w * 0.28, 1.5, d / 2 + 0.14); }); k.box(0x3a2a1a, 1.2, 2.4, 0.1, 0, 1.2, d / 2 + 0.15);
    for (const x of [-1, 0, 1]) { k.box(0x4a4a5a, 1.1, 1.5, 0.1, x * w * 0.3, h * 0.72, d / 2 + 0.04); k.dot(pick(rnd, [0xff4f9a, 0xe8302f, 0xffa64a]), 0.4, x * w * 0.3, h * 0.72 - 1.1, d / 2 + 0.45); }
    k.add('prism', 0x4a4a55, (w + 0.6) / 2, 2.4, d + 0.6, 0, h + 1.2, 0); k.box(0x8a4a3a, 1, 2.4, 1, w * 0.3, h + 2.4, 0);
    k.box(0x2a2a30, 0.1, 0.1, 1.4, -w / 2 + 0.6, 5.2, d / 2 + 0.7); k.box(col, 0.1, 1.2, 1, -w / 2 + 0.6, 4.5, d / 2 + 0.9);
  },
  // Canada: a maple in autumn colours
  maple(k, rnd) {
    const h = 5 + rnd() * 3, c = pick(rnd, [0xe8402a, 0xf08a2a, 0xd82f2f, 0xf0b02a]);
    k.cyl(0x5a3a24, 0.5, h, 0, h / 2, 0); k.dot(c, 3.2, 0, h + 1.6, 0); k.dot(shade(c, 1.12), 2.3, 1.7, h + 2.6, 0.6); k.dot(shade(c, 0.88), 2.4, -1.6, h + 1.0, -0.8); k.dot(c, 1.8, 0.3, h + 4, -0.2);
  },
  // Canada: a log cabin with a stone chimney
  cabin(k, rnd) {
    const w = 8 + rnd() * 2, d = 6.5, h = 3.8;
    for (let i = 0; i < 6; i++) k.box(i % 2 ? 0x8a5a34 : 0x7a4f2e, w + (i % 2 ? 0.5 : 0), h / 6, d + (i % 2 ? 0 : 0.5), 0, (i + 0.5) * h / 6, 0);
    k.add('prism', pick(rnd, [0x2f5a3a, 0x7a2a2a, 0x3a4a5a]), (w + 1.2) / 2, 3, d + 1.4, 0, h + 1.5, 0); k.box(0x9a9aa4, 1.4, h + 4.2, 1.4, w * 0.32, (h + 4.2) / 2, -d * 0.2);
    k.box(0x3a2a1a, 1.2, 2.3, 0.1, -w * 0.15, 1.15, d / 2 + 0.3); k.glow(() => k.box(0xffe8a0, 1.4, 1.2, 0.1, w * 0.2, 2.1, d / 2 + 0.3));
  },
  // Sydney: a cluster of white sail-shaped roofs by the water
  sails(k, rnd) {
    k.box(0xc8b8a0, 16, 1.6, 10, 0, 0.8, 0);
    for (let i = 0; i < 4; i++) { const s = 1 - i * 0.17, x = -5 + i * 3.6; for (const z of [-1, 1]) k.lo(i % 2 ? 0xffffff : 0xf4f0e6, 2.4 * s, 6.5 * s, 4 * s, x, 1.6 + 2.6 * s, z * 1.2 * s, z * 0.32, 0, -0.42); }
    k.glow(() => k.box(0xffe8a0, 12, 0.6, 0.1, 0, 1.2, 5.05));
  },
  // Dubai: a tall tower shaped like a full sail
  sailtower(k, rnd) {
    const h = 30 + rnd() * 14;
    for (let i = 0; i < 9; i++) { const t = i / 8, w = 3 + Math.sin(t * PI) * 6.5; k.box(i % 2 ? 0xe8f4ff : 0xbfe0f8, w, h / 9 + 0.05, 5, w / 2 - 1.5, (i + 0.5) * h / 9, 0); }
    k.box(0xf4f4f4, 1.2, h + 6, 1.2, -1.5, (h + 6) / 2, 0); k.cyl(0xf4f4f4, 2.6, 0.5, 5.5, h * 0.82, 0); k.glow(() => k.dot(0xff4f6d, 0.4, -1.5, h + 6.3, 0));
  },
  // Paris: a cream apartment house with a slate roof and a café awning
  haussmann(k, rnd) {
    const w = 10 + rnd() * 4, d = 8, h = 12 + rnd() * 4, st = pick(rnd, [0xf0e4cc, 0xe8dcc0, 0xf4ecd8]);
    k.box(st, w, h, d, 0, h / 2, 0); windows(k, rnd, w, d, h, 3.4, 0xfff0c0, 0x4a5a6a, 0.5);
    for (let y = 6; y < h; y += 3) k.box(0x2a2a30, w + 0.3, 0.15, d + 0.6, 0, y - 0.9, 0);
    k.box(0x5a6a7a, w + 0.2, 2.6, d + 0.2, 0, h + 1.3, 0); k.box(0x5a6a7a, w - 1.2, 1, d - 1.2, 0, h + 3, 0); for (const x of [-1, 0, 1]) k.box(st, 1.1, 1.4, 0.3, x * w * 0.3, h + 1.3, d / 2 + 0.12);
    const aw = pick(rnd, [0xc8302f, 0x1f6a4a, 0x1f3a7a]); k.box(aw, w * 0.8, 0.25, 2.2, 0, 3.1, d / 2 + 1.1, 0.25); k.glow(() => k.box(0xffe8a0, w * 0.75, 2, 0.1, 0, 1.6, d / 2 + 0.05));
    for (const x of [-1, 1]) { k.cyl(0xf4f4f4, 0.5, 0.08, x * w * 0.22, 0.9, d / 2 + 1.6); k.cyl(0x2a2a30, 0.06, 0.9, x * w * 0.22, 0.45, d / 2 + 1.6); }
  },
  // space: a crater with a raised rim
  crater(k, rnd) {
    const r = 5 + rnd() * 4, c = pick(rnd, [0x8d8f99, 0x7a7c88, 0x9a9ca8]);
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; k.lo(c, r * 0.36, r * 0.18 + rnd() * 0.5, r * 0.3, Math.cos(a) * r, 0.3, Math.sin(a) * r, 0, -a, 0); }
    k.cyl(shade(c, 0.6), r * 0.9, 0.12, 0, 0.06, 0); k.dot(shade(c, 1.15), 0.8 + rnd(), r * 0.3, 0.4, -r * 0.2);
  },
  // space: a heap of big boulders
  boulders(k, rnd) { const c = pick(rnd, [0x8a5a40, 0x9a9890, 0x7a6a60]); for (let i = 0; i < 6; i++) { const r = 1.5 + rnd() * 3; k.lo(shade(c, 0.85 + rnd() * 0.3), r, r * (0.6 + rnd() * 0.4), r, (rnd() - 0.5) * 8, r * 0.5, (rnd() - 0.5) * 8, rnd(), rnd() * 3, 0); } },
  // space: a cluster of tall glowing crystal spires
  spires(k, rnd) { const c = pick(rnd, [0x8fe8ff, 0xff8fd8, 0xb08fff, 0x8fffb8]); for (let i = 0; i < 5; i++) { const h = 4 + rnd() * 9, x = (rnd() - 0.5) * 6, z = (rnd() - 0.5) * 6; k.glow(() => k.fr(i % 2 ? c : shade(c, 1.2), 0.6 + rnd() * 0.6, 0.05, h, x, h / 2, z, (rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4)); } k.lo(0x6a6c76, 3.6, 0.8, 3.6, 0, 0.3, 0); },
  // space: strange alien plants, round pods on stalks
  pods(k, rnd) { const c = pick(rnd, [0xd8507a, 0x7aef6a, 0xffb040, 0x6ad8ff]); for (let i = 0; i < 5; i++) { const h = 2 + rnd() * 5, x = (rnd() - 0.5) * 7, z = (rnd() - 0.5) * 7; k.box(shade(c, 0.6), 0.25, h, 0.25, x, h / 2, z); k.glow(() => k.lo(c, 0.9 + rnd() * 0.8, 0.9 + rnd() * 0.8, 0.9 + rnd() * 0.8, x, h + 0.6, z)); } },
  // space: a moon base of glass domes and a dish
  moonbase(k, rnd) {
    k.cyl(0xc8ccd8, 4.4, 1.2, 0, 0.6, 0); k.glow(() => k.lo(0x9ff5e6, 4, 3.6, 4, 0, 1.2, 0)); k.cyl(0xf4f4f8, 4.5, 0.3, 0, 1.3, 0);
    k.cyl(0xc8ccd8, 1, 1.6, 6.5, 0.8, 0, 0, 0, PI / 2); k.cyl(0xc8ccd8, 2.4, 1, 9.5, 0.5, 0); k.glow(() => k.lo(0xffd98a, 2.2, 2, 2.2, 9.5, 1, 0));
    k.box(0x8a8c98, 0.3, 5, 0.3, -5.5, 2.5, 2); k.add('cone', 0xf4f4f8, 2, 0.9, 2, -5.5, 5.4, 2, 0.7); k.glow(() => k.dot(0xff4f6d, 0.25, -5.5, 6.2, 2.4));
    for (const x of [-1, 1]) k.box(0x2f5fa8, 3, 0.1, 1.6, x * 2 - 4, 1.9, -5, 0.5);
  },
  // space: a rocket standing on its pad
  rocket(k, rnd) {
    const h = 16 + rnd() * 8, c = pick(rnd, [0xf4f4f8, 0xffd23f, 0xe8e8f0]), tr = pick(rnd, [0xe8302f, 0x2f6fe8, 0xff8a2a]);
    k.cyl(0x6a6c78, 4, 0.6, 0, 0.3, 0); k.cyl(c, 1.8, h, 0, 2 + h / 2, 0); k.add('cone', tr, 1.8, 4, 1.8, 0, 4 + h, 0); k.cyl(tr, 1.85, 1, 0, 2 + h * 0.7, 0);
    k.glow(() => k.dot(0x9ff5e6, 0.7, 0, 2 + h * 0.82, 1.6));
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; k.box(tr, 0.3, 4.5, 2.4, Math.cos(a) * 2.2, 3.4, Math.sin(a) * 2.2, 0, -a + PI / 2, 0); }
    k.box(0xa8302a, 0.6, h + 2, 0.6, 4.2, (h + 2) / 2, 0); for (let y = 4; y < h; y += 4) k.box(0xa8302a, 2.6, 0.3, 0.3, 3, y, 0);
  },
  // savanna: a flat-topped thorn tree
  acacia(k, rnd) {
    const h = 6 + rnd() * 4, lean = (rnd() - 0.5) * 1.6;
    k.beam(0x6a4a2a, [0, 0, 0], [lean, h * 0.6, 0], 0.7, 'box'); k.beam(0x6a4a2a, [lean, h * 0.6, 0], [lean - 2.2, h, 0.6], 0.4, 'box'); k.beam(0x6a4a2a, [lean, h * 0.6, 0], [lean + 2.4, h, -0.5], 0.4, 'box');
    const g = pick(rnd, [0x6a9a3a, 0x7aa83f, 0x5a8a34]);
    k.lo(g, 5.5, 0.9, 4.2, lean, h + 0.5, 0); k.lo(shade(g, 0.85), 3.2, 0.7, 2.6, lean - 2.5, h + 1.1, 0.8); k.lo(shade(g, 1.1), 3.0, 0.7, 2.4, lean + 2.8, h + 1.0, -0.6);
  },
  // savanna: a fat-trunked baobab
  baobab(k, rnd) {
    const h = 8 + rnd() * 3, r = 1.8 + rnd() * 0.6;
    k.cyl(0x9a7a5a, r, h, 0, h / 2, 0); k.cyl(0x8a6a4a, r * 1.15, 1.2, 0, 0.6, 0);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + rnd(), L = 2.6 + rnd() * 1.6; k.beam(0x8a6a4a, [0, h - 0.4, 0], [Math.cos(a) * L, h + 1.6 + rnd(), Math.sin(a) * L], 0.5, 'box'); k.dot(0x7aa83f, 1.0 + rnd() * 0.5, Math.cos(a) * L, h + 2.2, Math.sin(a) * L); }
  },
  // a round mud hut with a thatched cone roof
  hut(k, rnd) {
    const r = 2.6 + rnd() * 0.8, h = 2.6 + rnd() * 0.5;
    k.cyl(pick(rnd, [0xc8905a, 0xb8804a, 0xd8a06a]), r, h, 0, h / 2, 0); k.box(0x4a2a1a, 1.1, 1.9, 0.2, 0, 0.95, r - 0.02);
    for (let i = 0; i < 4; i++) k.cyl(i % 2 ? 0xd8b860 : 0xc8a850, (r + 0.9) * (1 - i * 0.24), 0.9, 0, h + 0.4 + i * 0.8, 0);
    k.box(0xe8302f, r * 1.2, 0.25, 0.1, 0, h * 0.75, r * 0.86);
  },
  // a pile of sun-baked boulders
  kopje(k, rnd) {
    for (let i = 0; i < 5; i++) { const s = 1.6 + rnd() * 2.6; k.lo(pick(rnd, [0xb08a5a, 0xa07a4a, 0xc09a6a]), s, s * 0.75, s * 0.9, (rnd() - 0.5) * 6, s * 0.55 + (i > 2 ? 2 : 0), (rnd() - 0.5) * 5); }
    k.dot(0x7aa83f, 0.9, 2.5, 0.6, 2);
  },
  // jungle: a giant tree with a layered canopy and hanging vines
  jungletree(k, rnd) {
    const h = 13 + rnd() * 7;
    k.cyl(0x5a3f26, 1.1, h, 0, h / 2, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + rnd(); k.beam(0x5a3f26, [0, 2.4, 0], [Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6], 0.6, 'box'); }
    const g = [0x1f7a3a, 0x2f9e4f, 0x258a44];
    k.lo(g[0], 6.5, 2.4, 6.5, 0, h, 0); k.lo(g[1], 4.6, 2.0, 4.6, 1.2, h + 2.2, -0.8); k.lo(g[2], 4.2, 1.8, 4.2, -2.4, h - 2.6, 1.6);
    for (let i = 0; i < 7; i++) { const a = rnd() * PI * 2, d = 3 + rnd() * 2.6, L = 3 + rnd() * 5; k.box(0x3fae5a, 0.14, L, 0.14, Math.cos(a) * d, h - 1.2 - L / 2, Math.sin(a) * d); }
    k.dot(0xff4f6d, 0.5, 2.6, h - 0.8, 3.4); k.dot(0xffd23f, 0.45, -3.2, h - 0.2, -2.2);
  },
  // jungle: a wooden house on stilts with a palm-leaf roof
  stilthouse(k, rnd) {
    const w = 5 + rnd() * 2, d = 4.5, lift = 2.2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0x6a4a2a, 0.35, lift + 0.2, 0.35, x * (w / 2 - 0.3), lift / 2, z * (d / 2 - 0.3));
    k.box(0x8a6a3a, w + 1.2, 0.3, d + 1.2, 0, lift, 0); k.box(pick(rnd, [0xb8905a, 0xa8804a, 0x3fa9a0, 0xe8a04a]), w, 2.6, d, 0, lift + 1.45, 0);
    k.add('prism', 0x7a9a3a, (w + 1.6) / 2, 2.2, d + 1.8, 0, lift + 3.85, 0); k.box(0x3a2a1a, 1, 1.7, 0.1, -w * 0.2, lift + 1.0, d / 2 + 0.02); k.box(0xffe8a0, 1.1, 0.9, 0.1, w * 0.22, lift + 1.6, d / 2 + 0.02);
    k.beam(0x8a6a3a, [-w * 0.2, 0, d / 2 + 2.2], [-w * 0.2, lift, d / 2 + 0.5], 0.9, 'box', 0.15);
  },
  // jungle floor: big ferns and a bright flower
  fern(k, rnd) {
    for (let i = 0; i < 7; i++) { const a = i * PI * 2 / 7 + rnd() * 0.4, L = 2.4 + rnd() * 1.6; k.beam(pick(rnd, [0x2f9e4f, 0x3fae5a, 0x1f8a3f]), [0, 0.2, 0], [Math.cos(a) * L, 1.6 + rnd() * 1.4, Math.sin(a) * L], 0.7, 'box', 0.12); }
    k.box(0x2f9e4f, 0.15, 2.2, 0.15, 0, 1.1, 0); k.dot(pick(rnd, [0xff4f9a, 0xffa64a, 0xe8302f]), 0.55, 0, 2.4, 0);
  },
  // Beijing: a red-walled courtyard house under a sweeping grey-green tiled roof with upturned corners
  chinahouse(k, rnd) {
    const w = 9 + rnd() * 4, d = 7 + rnd() * 2, h = 4 + rnd() * 1.5, wall = pick(rnd, [0xb8302a, 0xc8402f, 0xa8282a]), roof = pick(rnd, [0x2f5a4a, 0x3a4a5a, 0xc8902a]);
    k.box(0xd8d0c0, w + 1, 0.6, d + 1, 0, 0.3, 0); k.box(wall, w, h, d, 0, 0.6 + h / 2, 0);
    for (let i = -2; i <= 2; i++) { k.box(0x7a1a1a, 0.4, h, 0.4, i * w / 5, 0.6 + h / 2, d / 2 + 0.2); k.box(0xffe8a0, w / 7, h * 0.4, 0.05, i * w / 5 + w / 10, 0.6 + h * 0.55, d / 2 + 0.05); }
    k.add('prism', roof, w + 2.4, 2.4, d + 2.4, 0, 0.6 + h + 1.2, 0); k.box(roof, w + 3, 0.3, 0.4, 0, 0.6 + h + 2.4, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(roof, 0.4, 0.8, 0.4, sx * (w / 2 + 1.3), 0.6 + h + 0.5, sz * (d / 2 + 1.1), sz * 0.5, 0, -sx * 0.5);
    for (const sx of [-1, 1]) { k.lo(0xe8302f, 0.45, 0.6, 0.45, sx * w * 0.32, 0.6 + h - 0.6, d / 2 + 1.0); k.box(0xffd23f, 0.1, 0.3, 0.1, sx * w * 0.32, 0.6 + h - 0.05, d / 2 + 1.0); }
  },
  // Beijing: a painted memorial gateway arching over a footpath
  paifang(k, rnd) {
    const w = 12, h = 8;
    for (const x of [-w / 2, -w / 6, w / 6, w / 2]) { k.box(0xc8302a, 0.8, h, 0.8, x, h / 2, 0); k.box(0xd8d0c0, 1.4, 0.8, 1.4, x, 0.4, 0); }
    k.box(0x2a6aa8, w + 1, 1.2, 0.9, 0, h - 0.6, 0); k.box(0xffd23f, w * 0.3, 0.8, 0.95, 0, h - 0.6, 0);
    k.add('prism', 0x2f5a4a, w + 3, 1.6, 2.4, 0, h + 0.8, 0); k.add('prism', 0x2f5a4a, w * 0.4, 1.2, 2.0, 0, h + 2.2, 0);
    for (const sx of [-1, 1]) k.box(0x2f5a4a, 0.4, 0.9, 0.4, sx * (w / 2 + 1.5), h + 0.4, 0, 0, 0, -sx * 0.5);
  },
  // Miami-style art deco hotel: pastel block, rounded corner, coloured stripes and a neon name sign
  artdeco(k, rnd) {
    const w = 10 + rnd() * 4, d = 8 + rnd() * 2, h = 9 + rnd() * 7, col = pick(rnd, [0xffc8d8, 0xb8f0e8, 0xfff0b0, 0xd8c8ff, 0xffd8b0]), band = pick(rnd, [0x3fd4c8, 0xff6fa8, 0x4f9fff, 0xffa64a]);
    k.box(col, w, h, d, 0, h / 2, 0); k.cyl(col, d / 2, h, w / 2, h / 2, 0);
    for (let y = 3; y < h; y += 3) { k.box(band, w + 0.1, 0.3, d + 0.1, 0, y, 0); k.cyl(band, d / 2 + 0.05, 0.3, w / 2, y, 0); }
    windows(k, rnd, w, d, h, 1.5, 0xe8faff, shade(col, 0.6), 0.5);
    k.box(col, w * 0.4, 3, d * 0.5, -w * 0.2, h + 1.5, 0); k.glow(() => k.box(band, w * 0.3, 1.2, 0.2, -w * 0.2, h + 1.6, d * 0.26));
    k.box(0xffffff, w * 0.6, 0.3, 2, 0, 3.2, d / 2 + 1);
  },
  // the beach: a striped umbrella over a towel
  beachumb(k, rnd) {
    const c = pick(rnd, [0xff4f6d, 0x3fa9ff, 0xffd23f, 0x3fd47a]);
    k.box(0xf4f4f4, 0.12, 3, 0.12, 0, 1.5, 0);
    for (let i = 0; i < 8; i++) k.add('prism', i % 2 ? c : 0xffffff, 1.4, 0.6, 1.7, Math.cos(i * PI / 4) * 0.8, 2.9, Math.sin(i * PI / 4) * 0.8, 0, -i * PI / 4 + PI / 2, 0);
    k.box(pick(rnd, [0x3fd4c8, 0xff9ad0, 0xfff07a]), 1.0, 0.05, 2.0, 1.2, 0.03, 0.4);
  },
  // a lifeguard tower on stilts
  lifeguard(k, rnd) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0xf4f4f4, 0.2, 3, 0.2, x * 1.1, 1.5, z * 1.1);
    k.box(pick(rnd, [0xffd23f, 0xff6a4a, 0x7ad8ff]), 3, 2, 3, 0, 4, 0); k.add('prism', 0xff4f6d, 3.6, 1.2, 3.6, 0, 5.6, 0);
    k.box(0x7ad8ff, 2.2, 0.8, 0.05, 0, 4.2, 1.52); k.beam(0xf4f4f4, [0, 0, 3], [0, 3, 1.5], 0.8, 'box', 0.1);
    k.box(0xff4f6d, 0.05, 1.2, 0.8, 0, 6.8, 0); k.box(0xffffff, 0.05, 3, 0.05, 0, 6.2, -0.5);
  },
  palm(k, rnd) {
    const h = 7 + rnd() * 6, lean = (rnd() - 0.5) * 1.6;
    k.beam(0x9a7a4a, [0, 0, 0], [lean * 0.4, h * 0.5, 0], 0.32); k.beam(0xa8865a, [lean * 0.4, h * 0.5, 0], [lean, h, 0], 0.26);
    const n = 7; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(), L = 2.6 + rnd() * 0.8;
      k.beam(i % 2 ? 0x3faf4a : 0x2f9a3f, [lean, h, 0], [lean + Math.cos(a) * L * 0.6, h + 0.5, Math.sin(a) * L * 0.6], 0.75, 'box', 0.12);
      k.beam(i % 2 ? 0x3faf4a : 0x2f9a3f, [lean + Math.cos(a) * L * 0.6, h + 0.5, Math.sin(a) * L * 0.6], [lean + Math.cos(a) * L, h - 0.9, Math.sin(a) * L], 0.6, 'box', 0.12); }
    k.dot(0x6a4a2a, 0.3, lean + 0.25, h - 0.15, 0.2); k.dot(0x6a4a2a, 0.3, lean - 0.25, h - 0.2, -0.15);
  },
  cactus(k, rnd) {
    const h = 4 + rnd() * 4, g = pick(rnd, [0x3f9a5a, 0x4fae5a, 0x358a4f]);
    k.cyl(g, 0.6, h, 0, h / 2, 0); k.dot(g, 0.6, 0, h, 0);
    for (const sx of [-1, 1]) { if (rnd() < 0.15) continue; const y = h * (0.35 + rnd() * 0.25), up = h * (0.2 + rnd() * 0.2);
      k.cyl(g, 0.38, 1.4, sx * 0.9, y, 0, 0, 0, PI / 2); k.cyl(g, 0.38, up, sx * 1.55, y + up / 2, 0); k.dot(g, 0.38, sx * 1.55, y + up, 0); }
    if (rnd() < 0.5) k.dot(0xff5c8a, 0.28, 0, h + 0.55, 0);
  },
  // New York walk-up: brick, stoop, fire escape, water tank on the roof
  brownstone(k, rnd) {
    const h = 14 + rnd() * 10, w = 8 + rnd() * 3, d = 9 + rnd() * 3, col = pick(rnd, [0x8a4a3a, 0x9a5a44, 0x7a4434, 0xa8674a, 0x6f4a44]);
    k.box(col, w, h, d, 0, h / 2, 0); k.box(shade(col, 0.7), w + 0.5, 0.8, d + 0.5, 0, h + 0.4, 0);
    windows(k, rnd, w, d, h, 1.5, 0xffe9a8, 0x3a3038, 0.55);
    for (const z of [d / 2 + 0.5, -d / 2 - 0.5]) { for (let y = 5; y < h - 2; y += 3) k.box(0x2a2a30, w * 0.5, 0.12, 0.9, w * 0.12, y, z); k.box(0x2a2a30, 0.12, h - 6, 0.12, w * 0.36, h / 2 + 1, z + Math.sign(z) * 0.4); }
    for (const z of [d / 2, -d / 2]) for (let i = 0; i < 3; i++) k.box(0xb8a898, 2.2, 0.4, 0.5, -w * 0.25, 0.2 + i * 0.4, z + Math.sign(z) * (1.3 - i * 0.45));
    k.cyl(0x7a5a3a, 1.2, 2.2, w * 0.2, h + 2.6, 0); k.cone(0x5a4030, 1.4, 0.9, w * 0.2, h + 4.1, 0);
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) k.box(0x3a3a40, 0.15, 1.6, 0.15, w * 0.2 + x, h + 0.8, z);
  },
  pagoda(k, rnd) {
    const tiers = 3 + Math.floor(rnd() * 3), w = 7 + rnd() * 2; let y = 0;
    for (let i = 0; i < tiers; i++) { const s = 1 - i * 0.16, th = 3.2 * s + 0.8;
      k.box(0xc8382f, w * s, th, w * s, 0, y + th / 2, 0); k.box(0xf4e8d0, w * s * 0.5, th * 0.5, w * s + 0.1, 0, y + th * 0.45, 0);
      k.add('cone4', 0x2f4a4a, w * s * 1.05, 1.5 * s + 0.4, w * s * 1.05, 0, y + th + (1.5 * s + 0.4) / 2, 0); k.box(0x2f4a4a, w * s * 1.5, 0.25, w * s * 1.5, 0, y + th + 0.1, 0);
      y += th + 0.9 * s; }
    k.cyl(0xffd23f, 0.18, 2.4, 0, y + 1.6, 0); k.dot(0xffd23f, 0.4, 0, y + 2.9, 0);
  },
  pyramid(k, rnd) {
    const R = 12 + rnd() * 12, H = R * 0.95, c = pick(rnd, [0xe6c47a, 0xdcb86a, 0xeccf8a]);
    k.add('cone4', c, R, H, R, 0, H / 2, 0); k.add('cone4', shade(c, 1.12), R * 0.18, H * 0.18, R * 0.18, 0, H * 0.912, 0);
    k.box(shade(c, 0.8), R * 1.5, 0.5, R * 1.5, 0, 0.25, 0);
  },
  // tall narrow canal house with a stepped gable
  gabled(k, rnd) {
    const h = 11 + rnd() * 6, w = 5 + rnd() * 2, d = 9, col = pick(rnd, [0xc8553f, 0xe8c070, 0x7a9ac8, 0xe89aa8, 0x8fb88a, 0xf0e0c8, 0x9a6a8a]);
    k.box(col, w, h, d, 0, h / 2, 0); windows(k, rnd, w, d, h, 1.2, 0xfff4c8, 0x4a4a5a, 0.6);
    for (const z of [d / 2 - 0.3, -d / 2 + 0.3]) { k.box(shade(col, 1.1), w * 0.72, 1.5, 0.6, 0, h + 0.75, z); k.box(shade(col, 1.1), w * 0.4, 1.4, 0.6, 0, h + 2.2, z); k.box(WHITE, w * 0.42, 0.25, 0.7, 0, h + 3, z); }
    k.add('prism', 0x5a4a4a, w / 2, 2.6, d - 1, 0, h, 0);
    k.box(0x3a2a2a, 1.3, 2.4, 0.2, 0, 1.2, d / 2 + 0.05); k.box(0x3a2a2a, 1.3, 2.4, 0.2, 0, 1.2, -d / 2 - 0.05);
  },
  dome(k, rnd) {
    const w = 10 + rnd() * 5, h = 6 + rnd() * 3, st = pick(rnd, [0xe8d8b0, 0xf0e4c4, 0xdccca0]), gold = rnd() < 0.5;
    k.box(st, w, h, w, 0, h / 2, 0); k.box(shade(st, 0.85), w + 0.6, 0.5, w + 0.6, 0, h + 0.25, 0);
    k.cyl(shade(st, 0.95), w * 0.34, 1.6, 0, h + 1.3, 0); k.add('hemi', gold ? 0xffc83a : 0x4fb0b8, w * 0.36, w * 0.36, w * 0.36, 0, h + 2.1, 0);
    k.cyl(0xffd23f, 0.1, 1.4, 0, h + 2.1 + w * 0.36 + 0.6, 0);
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { k.cyl(st, 0.55, h + 3, x * w * 0.52, (h + 3) / 2, z * w * 0.52); k.cone(shade(st, 0.8), 0.7, 1.3, x * w * 0.52, h + 3.65, z * w * 0.52); }
    for (const z of [w / 2 + 0.05, -w / 2 - 0.05]) k.box(0x5a4030, 1.8, 3, 0.2, 0, 1.5, z);
  },
  windmill(k, rnd) {
    const h = 11 + rnd() * 3;
    k.fr(0xf0e8d8, 3.2, 0.6, h, 0, h / 2, 0); k.cone(0x6a4a3a, 2.5, 2.2, 0, h + 1.1, 0); k.box(0x4a3a30, 1.2, 2.2, 0.2, 0, 1.1, 3.0);
    const a0 = rnd() * PI; for (let i = 0; i < 4; i++) { const a = a0 + i * PI / 2, L = 7.5;
      k.beam(0x5a4030, [0, h - 0.3, 2.4], [Math.cos(a) * L, h - 0.3 + Math.sin(a) * L, 2.4], 0.14, 'box', 0.14);
      k.beam(0xf4ead8, [Math.cos(a) * L * 0.3, h - 0.3 + Math.sin(a) * L * 0.3, 2.5], [Math.cos(a) * L, h - 0.3 + Math.sin(a) * L, 2.5], 1.5, 'box', 0.08); }
  },
  clocktower(k, rnd) {
    const h = 34 + rnd() * 10, w = 6, st = 0xc8a868;
    k.box(st, w, h, w, 0, h / 2, 0); for (let y = 4; y < h - 4; y += 4) k.box(shade(st, 0.85), w + 0.3, 0.3, w + 0.3, 0, y, 0);
    k.box(shade(st, 1.08), w + 1.2, 6, w + 1.2, 0, h + 3, 0);
    for (const [ry, x, z] of [[0, 0, 1], [PI, 0, -1], [PI / 2, 1, 0], [-PI / 2, -1, 0]]) { k.add('cyl', WHITE, 2.1, 0.2, 2.1, x * (w / 2 + 0.7), h + 3, z * (w / 2 + 0.7), PI / 2, ry, 0); k.box(INK, 0.18, 1.5, 0.18, x * (w / 2 + 0.85), h + 3.6, z * (w / 2 + 0.85)); }
    k.add('cone4', 0x4a5a58, (w + 1.2) * 0.72, 8, (w + 1.2) * 0.72, 0, h + 10, 0); k.cyl(0xffd23f, 0.15, 2, 0, h + 15, 0);
  },
  signhill(k, rnd) { signHill(k, 26 + rnd() * 6, 13 + rnd() * 3); },
  block(k, rnd) {
    const h = 8 + rnd() * 22, w = 8 + rnd() * 8, d = 8 + rnd() * 6, col = pick(rnd, BLOCK_COLS);
    k.box(col, w, h, d, 0, h / 2, 0);
    k.box(shade(col, 0.72), w + 0.3, 3.2, d + 0.3, 0, 1.6, 0);
    k.box(shade(col, 0.85), w + 0.5, 0.5, d + 0.5, 0, h + 0.25, 0);
    windows(k, rnd, w, d, h, 3.2, 0xfff0a0, 0x5a78b0, 0.5);
    const aw = pick(rnd, [0xff4f6d, 0x3fae6a, 0x4fb6ff, 0xffd23f]);
    k.box(aw, w * 0.7, 0.2, 1.4, 0, 3.2, d / 2 + 0.6, 0.25);
    k.box(aw, w * 0.7, 0.2, 1.4, 0, 3.2, -d / 2 - 0.6, -0.25);
    if (rnd() < 0.6) { const x = (rnd() - 0.5) * w * 0.5, z = (rnd() - 0.5) * d * 0.5; k.cyl(0xb8bec8, 1.1, 1.8, x, h + 1.4, z); k.cone(0x8a8fa0, 1.25, 0.7, x, h + 2.65, z); }
    if (rnd() < 0.7) k.box(0xdfe3ea, 1.6, 0.9, 1.2, (rnd() - 0.5) * w * 0.6, h + 0.95, (rnd() - 0.5) * d * 0.6);
  },
  sakura(k, rnd) {
    const s = 5 + rnd() * 4;
    k.cyl(0xffc8dc, s * 0.55, 0.05, 0, 0.025, 0);
    k.fr(0x6b4a3a, s * 0.08, s * 0.05, s * 0.55, 0, s * 0.275, 0);
    for (let i = 0; i < 3; i++) { const a = rnd() * TAU; k.beam(0x6b4a3a, [0, s * 0.45, 0], [Math.cos(a) * s * 0.35, s * 0.7, Math.sin(a) * s * 0.35], s * 0.035); }
    const n = 6 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(), r = i ? s * (0.2 + rnd() * 0.25) : 0, rr = s * (0.22 + rnd() * 0.12);
      k.ball(pick(rnd, [0xffb3d1, 0xff9cc4, 0xffd1e3, 0xffc2dc]), rr, rr * 0.85, rr, Math.cos(a) * r, s * (0.72 + rnd() * 0.18), Math.sin(a) * r);
    }
  },
  pine(k, rnd) {
    const h = 7 + rnd() * 8, r = h * (0.22 + rnd() * 0.06);
    k.cyl(0x7a4a2a, h * 0.05, h * 0.3, 0, h * 0.15, 0);
    const tiers = 3 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < tiers; i++) {
      const f = 1 - i / (tiers + 0.5);
      k.add('cone8', i % 2 ? 0x3fa06a : 0x2f8a5a, r * f, h * 0.38, r * f, 0, h * (0.32 + i * 0.18) + h * 0.19, 0, 0, rnd(), 0);
    }
  },
  neon(k, rnd) {
    const h = 20 + rnd() * 20, w = 8 + rnd() * 4, d = 8 + rnd() * 4, col = pick(rnd, [0x3a3a5a, 0x4a3a6a, 0x2f3f5a, 0x3a2f4a]);
    k.box(col, w, h, d, 0, h / 2, 0);
    k.box(shade(col, 0.7), w + 0.4, 0.6, d + 0.4, 0, h + 0.3, 0);
    windows(k, rnd, w, d, h, 1, 0xb8a8ff, 0x24243a, 0.4);
    const N = [0xff3ea5, 0x39e5ff, 0xffe04a, 0x7dff6a, 0xff7a1a];
    k.glow(() => {
      const c1 = pick(rnd, N), c2 = pick(rnd, N);
      const sh = h * (0.35 + rnd() * 0.2);
      for (const z of [d / 2 + 0.8, -d / 2 - 0.8]) k.box(c1, 0.4, sh, 1.4, w / 2 - 1.2, h * 0.55, z);
      const ns = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < ns; i++) k.box(i % 2 ? c2 : c1, w + 0.25, 0.3, d + 0.25, 0, 3.5 + rnd() * (h - 6), 0);
      k.box(c2, w * 0.7, 1.6, 0.4, 0, h + 1.5, 0);
    });
    k.box(0x22222a, w * 0.75, 2.0, 0.3, 0, h + 1.5, -0.3);
  },
  // a little village cottage (the gulpable house at its real size, roof colour varies)
  cottage(k, rnd) { BUILD.house(k); if (rnd() < 0.5) k.add('prism', pick(rnd, [0x4f8fe8, 0x3fae6a, 0x9a6ad8]), 3.5, 2.45, 5.85, 0, 3.21, 0); },
  // downtown: a very tall glass tower with setbacks and a spire
  skyscraper(k, rnd) {
    const h = 55 + rnd() * 45, w = 12 + rnd() * 5, d = 12 + rnd() * 5, col = pick(rnd, [0x8fb8e8, 0x6f9fd8, 0xa8c8e8, 0x7f8fb8, 0x9fd0d8]);
    k.box(shade(col, 0.6), w + 1, 4, d + 1, 0, 2, 0);
    k.box(col, w, h * 0.6, d, 0, h * 0.3, 0);
    windows(k, rnd, w, d, h * 0.6, 4, 0xe8f4ff, shade(col, 0.55), 0.35);
    k.box(shade(col, 1.08), w * 0.78, h * 0.28, d * 0.78, 0, h * 0.6 + h * 0.14, 0);
    k.box(shade(col, 1.15), w * 0.55, h * 0.12, d * 0.55, 0, h * 0.88 + h * 0.06, 0);
    k.box(shade(col, 0.7), w * 0.6, 0.6, d * 0.6, 0, h + 0.3, 0);
    k.cyl(0xdfe3ea, 0.35, h * 0.14, 0, h + h * 0.07, 0);
    k.dot(0xff4f5e, 0.6, 0, h * 1.14 + 0.4, 0);
  },
  // a soft rolling grass hill: smooth two-tone mounds, a few boulders, flower patches and proper leafy trees and pines
  hill(k, rnd) {
    const R = 18 + rnd() * 16, H = 2.2 + rnd() * 3, sz = 0.7 + rnd() * 0.35, G = HILL_TINT !== null ? HILL_TINT + (pick(rnd, [0, 0x010400, 0x000200]) | 0) : pick(rnd, [0x5cc85a, 0x62c45a, 0x58be54]), G2 = shade(G, 1.12), G3 = shade(G, 0.86);
    k.add('hemiS', G, R, H, R * sz, 0, 0, 0);
    k.add('hemiS', G2, R * 0.62, H * 0.62, R * 0.55 * sz, -R * 0.12, H * 0.42, R * 0.05);
    k.add('hemiS', G3, R * 0.5, H * 0.6, R * 0.45, R * 0.62, 0, -R * 0.25 * sz);
    k.add('hemiS', G2, R * 0.42, H * 0.5, R * 0.4, -R * 0.66, 0, R * 0.2 * sz);
    const yAt = (x, z) => H * Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - (z / (R * sz)) ** 2));
    for (let i = 0, n = 2 + Math.floor(rnd() * 3); i < n; i++) { const a = rnd() * TAU, rr = R * (0.55 + rnd() * 0.35), x = Math.cos(a) * rr, z = Math.sin(a) * rr * sz, b = 0.6 + rnd() * 1.1; k.lo(pick(rnd, [0x9a9890, 0x8a8a84, 0xa8a298]), b * 1.3, b * 0.8, b, x, yAt(x, z) + b * 0.3, z, 0, rnd() * 3, 0); }
    for (let i = 0, n = 5 + Math.floor(rnd() * 5); i < n; i++) { const a = rnd() * TAU, rr = R * rnd() * 0.75, x = Math.cos(a) * rr, z = Math.sin(a) * rr * sz, c = pick(rnd, [0xffffff, 0xffd23f, 0xff8fb8, 0xb08fff]); for (let f = 0; f < 4; f++) k.dot(c, 0.22, x + (rnd() - 0.5) * 1.6, yAt(x, z) + 0.12, z + (rnd() - 0.5) * 1.6); }
    for (let i = 0, n = 2 + Math.floor(rnd() * 4); i < n; i++) {
      const a = rnd() * TAU, rr = R * (0.15 + rnd() * 0.5), x = Math.cos(a) * rr, z = Math.sin(a) * rr * sz, y = yAt(x, z) - 0.2, t = 1 + rnd() * 1.2;
      if (rnd() < 0.4) { k.cyl(0x7a4a2a, 0.18 * t, 0.8 * t, x, y + 0.4 * t, z); for (let l = 0; l < 3; l++) k.cone(shade(0x2f8a3a, 0.9 + l * 0.1), (1.3 - l * 0.3) * t, 1.3 * t, x, y + (1.1 + l * 0.8) * t, z); }
      else { k.cyl(0x7a4a2a, 0.2 * t, 1.4 * t, x, y + 0.7 * t, z); const c = pick(rnd, [0x3fae3a, 0x4cb844, 0x5ec24a]); k.lo(c, 1.1 * t, 1.0 * t, 1.1 * t, x, y + 1.9 * t, z); k.lo(shade(c, 1.12), 0.75 * t, 0.7 * t, 0.75 * t, x + 0.45 * t, y + 2.35 * t, z - 0.2 * t); k.lo(shade(c, 0.88), 0.7 * t, 0.6 * t, 0.7 * t, x - 0.5 * t, y + 1.7 * t, z + 0.3 * t); }
    }
  },
};
/** makeDecor(kind, rnd) -> Mesh (real metres, base centre at origin). kinds: block, sakura, pine, neon, hill. */
// scenery kind -> painted model ids (the second one is used for low buildings)
const PAINTED_DECOR = { block: ['k_block', 'k_shop'], cottage: ['k_house'], skyscraper: ['k_sky'], pine: ['q_pine'], palm: ['k_palm'], maple: ['q_tree'], sakura: ['q_twist'], cactus: ['k_cactus'], boulders: ['k_rock'] };
let HILL_TINT = null; /* the level's own ground colour, so a hill in a desert or at night is not lime */
export function setHillTint(c) { HILL_TINT = c === undefined ? null : c; }
export function makeDecor(kind, rnd = Math.random) {
  const k = new Kit();
  (DECOR[kind] || DECOR.block)(k, rnd);
  const e = finish(k, false);
  // A painted model stands in for the box building when one is loaded. The box is still built
  // first, so the level's random numbers and each building's height stay exactly as they were.
  const want = PAINTED_DECOR[kind];
  if (want) {
    e.geo.computeBoundingBox();
    const h = e.geo.boundingBox.max.y, id = want.length > 1 && h < 15 ? want[1] : want[0], nv = glbCount(id), pe = glbEntry(id, nv > 1 ? Math.floor(Math.random() * nv) : 0); // (Math.random, so the level layout stays the same)
    if (pe) {
      e.geo.dispose(); if (e.glow) e.glow.dispose();
      const m = meshOf(pe);
      m.scale.setScalar(h / pe.box.max.y);
      m.userData.decor = kind;
      return m;
    }
  }
  const m = meshOf(e);
  m.userData.decor = kind;
  return m;
}

/** makeLandmarkGlow() -> Group, unit radius 1 at the ground: a glowing ring plus a soft light beam.
 *  Scale it to the landmark's footprint; call group.userData.update(t) each frame for a pulse. */
export function makeLandmarkGlow() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffe04a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = PI / 2; ring.position.y = 0.05; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1, 3, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2a8, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 1.5; g.add(beam);
  g.userData.update = (t) => { const p = 0.5 + 0.5 * Math.sin(t * 3); ring.scale.setScalar(1 + p * 0.06); ring.material.opacity = 0.6 + 0.4 * p; beam.material.opacity = 0.12 + 0.1 * p; };
  return g;
}

// Painted models load before the first level is built (the game waits here, 5 s at most; any
// file that is missing or late just leaves that thing as its box version).
await Promise.race([loadPaintedThings(), new Promise((r) => setTimeout(r, 5000))]);

// ------------------------------------------------------------------ famous sights: the giants of the landmark hunts
function latticeTower(k, col, band) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.beam(col, [sx * 7, 0, sz * 7], [sx * 3.2, 10, sz * 3.2], 1.3, 'box'); k.beam(col, [sx * 3.2, 10, sz * 3.2], [sx * 1.5, 20, sz * 1.5], 1.0, 'box'); }
  for (const s of [-1, 1]) { k.box(col, 10, 0.7, 0.7, 0, 5, s * 5); k.box(col, 0.7, 0.7, 10, s * 5, 5, 0); }
  k.box(band || col, 8.4, 1, 8.4, 0, 10, 0); k.box(band || col, 4.6, 0.9, 4.6, 0, 20, 0);
  k.add('cone4', col, 2.5, 15, 2.5, 0, 27.8, 0); k.box(band || col, 1.7, 1, 1.7, 0, 33, 0); k.cyl(col, 0.14, 5, 0, 36.5, 0);
}
Object.assign(BUILD, {
  empire(k) {
    const st = 0xd4ccbc, dk = 0xb4ac9c;
    k.box(dk, 13, 3, 10, 0, 1.5, 0); k.box(st, 9, 17, 7.5, 0, 11.5, 0); for (const s of [-1, 1]) k.box(st, 2.4, 11, 6, s * 5.6, 8.5, 0);
    k.box(st, 7, 6, 6, 0, 23, 0); k.box(st, 5, 3, 4.4, 0, 27.5, 0); k.box(dk, 3.2, 2, 3.2, 0, 30, 0);
    k.cyl(0x9aa3ad, 1.2, 3, 0, 32.5, 0); k.cone(0x9aa3ad, 1, 2.4, 0, 35.2, 0); k.cyl(0x8a929c, 0.16, 6, 0, 39, 0);
    for (let y = 5; y < 19.5; y += 1.7) for (let x = -3; x <= 3; x += 2) { k.box(GLASS, 0.9, 1, 0.1, x, y, 3.78); k.box(GLASS, 0.9, 1, 0.1, x, y, -3.78); }
    for (let y = 21; y < 26; y += 1.7) for (let x = -2; x <= 2; x += 2) k.box(GLASS, 0.9, 1, 0.1, x, y, 3.03);
  },
  liberty(k) {
    const g = 0x6fc3a8, gd = 0x58a890;
    k.box(0xb8b0a0, 11, 2, 11, 0, 1, 0); k.box(0xc8c0b0, 6, 8, 6, 0, 6, 0); k.box(0xb8b0a0, 7.2, 1, 7.2, 0, 10.5, 0);
    k.fr(g, 2.8, 1.5, 10, 0, 16, 0); k.box(gd, 3.4, 1.2, 2.6, 0, 19.2, 0); k.dot(g, 1.35, 0, 22.2, 0);
    for (let i = 0; i < 7; i++) { const a = PI * (i / 6); k.spike(g, [0, 22.9, 0], [Math.cos(a), 0.9, 0.25], 1.9, 0.28); }
    k.beam(g, [1.4, 20, 0], [3.4, 26.2, 0], 0.75); k.cyl(gd, 0.55, 1.1, 3.5, 26.8, 0); k.glow(() => k.cone(0xffd23f, 0.7, 1.8, 3.5, 28.2, 0));
    k.beam(g, [-1.4, 20, 0], [-2.2, 17.6, 1.2], 0.7); k.box(gd, 1.5, 2.3, 0.5, -2.3, 18.4, 1.5, 0, 0, 0.25);
  },
  irontower(k) { latticeTower(k, 0x8a7460, 0x6a5848); },
  redtower(k) { latticeTower(k, 0xe8452f, 0xffffff); },
  clocktower(k) {
    const st = 0xcfae70, dk = 0xb89858, rf = 0x55666a;
    k.box(st, 5, 24, 5, 0, 12, 0); for (const s of [-1, 1]) for (const z of [-1, 1]) k.box(dk, 0.7, 24, 0.7, s * 2.3, 12, z * 2.3);
    k.box(dk, 5.8, 5.8, 5.8, 0, 26.5, 0);
    for (const s of [-1, 1]) { k.cyl(0xfff8e0, 2.1, 0.16, 0, 26.5, s * 2.95, PI / 2); k.cyl(0xfff8e0, 2.1, 0.16, s * 2.95, 26.5, 0, 0, 0, PI / 2);
      k.box(INK, 0.22, 1.7, 0.1, 0, 27.2, s * 3.06); k.box(INK, 1.2, 0.22, 0.1, 0.5, 26.5, s * 3.06); k.box(INK, 0.1, 1.7, 0.22, s * 3.06, 27.2, 0); }
    k.add('cone4', rf, 4.4, 7.5, 4.4, 0, 33.1, 0); k.cyl(0xffd23f, 0.16, 2.4, 0, 38, 0);
    k.box(st, 15, 7, 6, -10, 3.5, 0); k.box(rf, 15.4, 0.9, 6.4, -10, 7.4, 0);
    for (let i = 0; i < 6; i++) { k.box(GLASS, 0.9, 3.2, 0.1, -16 + i * 2.4, 3.6, 3.02); k.add('cone4', rf, 0.6, 2, 0.6, -16.4 + i * 2.6, 8.8, 2.6); }
  },
  towerbridge(k) {
    const st = 0xd8c8a8, bl = 0x4a9ad8;
    for (const s of [-1, 1]) { k.box(0xb0a898, 6, 4, 6, s * 7, 2, 0); k.box(st, 4.2, 15, 4.2, s * 7, 11.5, 0); k.add('cone4', 0x5a6a80, 3.2, 4.4, 3.2, s * 7, 21.2, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) k.add('cone4', 0x5a6a80, 0.7, 2.6, 0.7, s * 7 + a * 1.8, 20.2, b * 1.8);
      k.beam(bl, [s * 9, 15, 1.4], [s * 17, 4.6, 1.4], 0.35); k.beam(bl, [s * 9, 15, -1.4], [s * 17, 4.6, -1.4], 0.35); k.box(GLASS, 1.2, 2.2, 0.1, s * 7, 12, 2.12); }
    k.box(bl, 34, 0.9, 3.6, 0, 4, 0); k.box(0x4a4a55, 34, 0.12, 2.8, 0, 4.5, 0); k.box(bl, 10, 0.8, 1.2, 0, 15.5, 1); k.box(bl, 10, 0.8, 1.2, 0, 15.5, -1);
  },
  redbridge(k) {
    const red = 0xd8442a;
    for (const s of [-1, 1]) { k.box(0xb0a898, 4, 4, 7, s * 9, 2, 0); for (const z of [-1, 1]) { k.box(red, 1.3, 24, 1.3, s * 9, 12, z * 1.7); k.beam(red, [s * 9, 24, z * 1.7], [s * 19, 6.6, z * 1.7], 0.3); }
      for (const y of [9, 14, 19, 23.4]) k.box(red, 1, 0.9, 4.2, s * 9, y, 0); }
    k.box(red, 40, 0.9, 4.4, 0, 6, 0); k.box(0x4a4a55, 40, 0.12, 3.4, 0, 6.5, 0);
    for (const z of [-1.7, 1.7]) for (let i = 0; i < 8; i++) { const x0 = -9 + i * 2.25, x1 = x0 + 2.25, y = (x) => 9 + 15 * (x / 9) * (x / 9); k.beam(red, [x0, y(x0), z], [x1, y(x1), z], 0.3); if (i) k.beam(red, [x0, y(x0), z], [x0, 6.4, z], 0.12); }
  },
  archbridge(k) {
    const gr = 0x7a8590;
    for (const z of [-1.8, 1.8]) for (let i = 0; i < 12; i++) { const a0 = PI * i / 12, a1 = PI * (i + 1) / 12; k.beam(gr, [-Math.cos(a0) * 15, 4 + Math.sin(a0) * 12, z], [-Math.cos(a1) * 15, 4 + Math.sin(a1) * 12, z], 0.8, 'box'); if (i > 1 && i < 11) k.beam(gr, [-Math.cos(a0) * 15, 4 + Math.sin(a0) * 12, z], [-Math.cos(a0) * 15, 6.4, z], 0.16); }
    k.box(gr, 40, 0.9, 4.6, 0, 6, 0); k.box(0x4a4a55, 40, 0.12, 3.6, 0, 6.5, 0);
    for (const s of [-1, 1]) for (const z of [-1, 1]) { k.box(0xd8c8a8, 2.6, 13, 2.2, s * 17, 6.5, z * 2.6); k.box(0xc8b898, 3, 0.8, 2.6, s * 17, 13.2, z * 2.6); }
  },
  operasails(k) {
    k.box(0xd8b8a0, 26, 1.8, 13, 0, 0.9, 0); k.box(0xc8a890, 22, 0.8, 11, 0, 2.2, 0);
    for (const [z, m] of [[-2.8, 1], [3, 0.72]]) for (let i = 0; i < 4; i++) { const f = (1 - i * 0.2) * m; k.lo(0xfffaf0, 2.4 * f, 9 * f, 4 * f, -7 * m + i * 4.4 * m + (m < 1 ? 2 : 0), 2.4 + 6 * f, z, 0, 0, -0.55); }
    k.lo(0xfffaf0, 1.6, 5, 2.6, 9.5, 5.4, -3, 0, 0, 0.55);
  },
  windmill(k) {
    k.fr(0xc98a4b, 4.2, 2.4, 13, 0, 6.5, 0); k.box(0x8a5a2a, 9, 0.5, 9, 0, 5, 0); k.cone(0x5a3a2a, 3, 3.4, 0, 14.7, 0); k.box(0x5a3a2a, 1.6, 3, 0.2, 0, 1.5, 4.05); k.box(PANE, 1.2, 1.2, 0.2, 0, 9, 3.1);
    k.cyl(0x3a2a1a, 0.5, 2.6, 0, 13.4, 2.6, PI / 2);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.5, c = Math.cos(a), s = Math.sin(a); k.beam(0x5a3a2a, [0, 13.4, 3.7], [c * 10, 13.4 + s * 10, 3.7], 0.3, 'box'); k.beam(0xf4ecd8, [c * 3, 13.4 + s * 3, 3.8], [c * 10, 13.4 + s * 10, 3.8], 2.2, 'box', 0.12); }
  },
  needle(k) {
    k.fr(0xd8d8dc, 2.4, 1, 24, 0, 12, 0); k.cyl(0x3a4458, 3.7, 0.8, 0, 24.4, 0); k.lo(0xeeeeee, 3.5, 1.7, 3.5, 0, 25.2, 0); k.lo(0xd8d8dc, 3.5, 1.4, 3.5, 0, 23.8, 0);
    k.cyl(0xd8d8dc, 0.8, 8, 0, 30, 0); k.cyl(0xffffff, 0.3, 5, 0, 36.5, 0); k.cyl(0xe8452f, 0.3, 4, 0, 41, 0);
  },
  tvtower(k) {
    k.fr(0xc8c8cc, 1.8, 1, 22, 0, 11, 0); k.dot(0xd8dde6, 3.6, 0, 24.5, 0); k.cyl(0x8fd8ff, 3.66, 0.5, 0, 24.5, 0);
    for (let i = 0; i < 5; i++) k.cyl(i % 2 ? 0xffffff : 0xe8452f, 0.55 - i * 0.07, 2.4, 0, 29.2 + i * 2.4, 0); k.cyl(0xe8452f, 0.12, 4, 0, 42, 0);
  },
  burj(k) {
    for (let i = 0; i < 8; i++) { const a = i * TAU / 3, off = Math.max(0, 1.5 - i * 0.2); k.cyl(i % 2 ? 0xb8d4e8 : 0xa8c8e0, 4.6 - i * 0.55, 5.2, Math.cos(a) * off, 2.6 + i * 5, Math.sin(a) * off); }
    k.cone(0xd8e8f4, 0.7, 12, 0, 46.5, 0); k.box(0x9ab0c0, 12, 1, 12, 0, 0.5, 0);
  },
  pyramid(k) {
    k.add('cone4', 0xe8c878, 19, 18, 19, 0, 9, 0); k.add('cone4', 0xfff2c0, 3, 2.9, 3, 0, 16.6, 0);
    k.add('cone4', 0xd8b868, 9, 8.5, 9, 15, 4.25, 8); k.add('cone4', 0xd0b060, 5, 4.6, 5, 21, 2.3, 15);
    for (let i = 1; i < 6; i++) k.box(0xd8b868, 27 - i * 4.4 + 0.1, 0.14, 27 - i * 4.4 + 0.1, 0, i * 3, 0);
  },
  sphinx(k) {
    const s = 0xe0c080, d = 0xd0a850;
    k.box(0xc8b070, 9, 1, 20, 0, 0.5, 0); k.box(s, 5, 4, 12, 0, 3, -2); k.lo(s, 2.6, 2.4, 3, 0, 4, -7.5);
    for (const x of [-1.8, 1.8]) { k.box(s, 1.5, 1.4, 7, x, 1.7, 6.5); k.box(s, 1.6, 2.6, 4, x * 1.4, 2.3, -6); }
    k.box(s, 3.2, 3.8, 3.2, 0, 7.4, 3.6); k.box(d, 5, 4.6, 1.4, 0, 7.4, 2.6); k.box(d, 1.2, 4, 2.4, -2.2, 6.4, 3.4); k.box(d, 1.2, 4, 2.4, 2.2, 6.4, 3.4);
    for (const x of [-0.75, 0.75]) k.box(INK, 0.6, 0.35, 0.1, x, 8, 5.22); k.box(d, 0.6, 1.1, 0.5, 0, 7.2, 5.3); k.box(0xb08840, 1.4, 0.25, 0.1, 0, 6.3, 5.22);
  },
  steppyramid(k) {
    for (let i = 0; i < 5; i++) { k.box(i % 2 ? 0xc0a880 : 0xcdb690, 18 - i * 3.4, 2.4, 18 - i * 3.4, 0, 1.2 + i * 2.4, 0); k.box(0xeadcb8, 3.4, 2.4, 1.7, 0, 1.2 + i * 2.4, 9.85 - i * 1.7); }
    k.box(0xb09868, 4, 2.8, 3.4, 0, 13.4, 0); k.box(0x9a8258, 4.6, 0.7, 4, 0, 15.1, 0); k.box(INK, 1.3, 1.9, 0.1, 0, 13, 1.72);
  },
  angel(k) {
    const gold = 0xffc83a;
    k.box(0xd8d0c0, 9, 1.4, 9, 0, 0.7, 0); k.box(0xe8e0d0, 6, 3, 6, 0, 2.9, 0); k.cyl(0xf0e8d8, 1.1, 19, 0, 13.9, 0); k.box(0xe8e0d0, 3.2, 1, 3.2, 0, 23.9, 0);
    k.fr(gold, 1.1, 0.5, 3.6, 0, 26.2, 0); k.dot(gold, 0.7, 0, 28.6, 0);
    for (const s of [-1, 1]) { k.beam(gold, [s * 0.4, 27, -0.3], [s * 3.4, 29.6, -0.8], 1.5, 'box', 0.16); k.beam(gold, [s * 0.6, 27.4, 0], [s * 1.6, 30.4, 0.4], 0.3); }
    k.dot(gold, 0.5, 1.7, 30.8, 0.4);
  },
  redeemer(k) {
    const w = 0xf4f0e8;
    k.cone(0x5aa04a, 13, 15, 0, 7.5, 0); k.cone(0x4a9040, 8, 8, 9, 4, 4); k.cone(0x7a8a6a, 5, 6, -1, 12.4, 0);
    k.box(0xd8d0c0, 3.4, 2.6, 3.4, 0, 16.3, 0); k.fr(w, 1.5, 0.9, 8.4, 0, 21.8, 0); k.box(w, 12, 1.1, 1.1, 0, 24.6, 0); k.dot(w, 1.05, 0, 26.9, 0);
    for (const s of [-1, 1]) k.box(w, 1.3, 2.4, 0.5, s * 4.6, 23.2, 0);
  },
  volcano(k) {
    k.fr(0x4a9a4a, 17, 11, 6, 0, 3, 0); k.fr(0x6a5a4a, 11.4, 4.2, 12, 0, 12, 0);
    k.glow(() => { k.cyl(0xff6a2a, 3.9, 0.6, 0, 18, 0); for (const a of [0.4, 2.3, 4.4]) k.beam(0xff8a2a, [Math.cos(a) * 3.6, 18, Math.sin(a) * 3.6], [Math.cos(a) * 9.6, 7, Math.sin(a) * 9.6], 0.9, 'box', 0.3); });
    for (let i = 0; i < 4; i++) k.dot(0xdedede, 2.2 + i * 0.5, i * 1.1 - 1, 21 + i * 2.6, (i % 2) * 1.4);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; k.cyl(0x6a4a2a, 0.25, 3, Math.cos(a) * 15, 1.5, Math.sin(a) * 15); k.dot(0x2f9e4f, 1.3, Math.cos(a) * 15, 3.4, Math.sin(a) * 15); }
  },
  gate(k) {
    const st = 0xe4d8ba, dk = 0xd0c4a6, br = 0x5a8a7a;
    k.box(dk, 27, 0.8, 5, 0, 0.4, 0); for (let i = 0; i < 6; i++) { k.box(st, 1.7, 10.4, 2.8, -11 + i * 4.4, 6, 0); k.box(dk, 2.1, 0.6, 3.2, -11 + i * 4.4, 11.3, 0); }
    k.box(st, 26, 2.4, 3.8, 0, 12.8, 0); k.box(dk, 27, 0.6, 4.4, 0, 14.3, 0); k.box(st, 14, 1.6, 3.2, 0, 15.4, 0);
    k.box(br, 4.4, 0.4, 1.6, 0, 16.4, 0); for (const x of [-1.4, -0.5, 0.5, 1.4]) { k.box(br, 0.6, 1.2, 1.4, x, 17.2, 0.4); k.dot(br, 0.4, x, 18.1, 1); } k.box(br, 0.5, 2.6, 0.5, 0, 18, -0.6); k.dot(br, 0.5, 0, 19.6, -0.6);
  },
  arch(k) {
    const st = 0xe8dcc0, dk = 0xd4c8aa;
    for (const s of [-1, 1]) { k.box(st, 6, 14, 7, s * 5.5, 7, 0); k.box(dk, 3, 5, 0.3, s * 5.5, 5, 3.52); }
    k.box(st, 17, 6.5, 7, 0, 17.2, 0); k.cyl(dk, 2.5, 7.1, 0, 14, 0, PI / 2); k.box(dk, 18, 0.9, 7.8, 0, 20.9, 0); k.box(st, 15, 2, 6, 0, 22.3, 0);
    for (let i = 0; i < 7; i++) k.box(dk, 1, 1.4, 0.2, -6 + i * 2, 18.6, 3.56);
  },
  pagoda(k) {
    k.box(0xb8b0a0, 13, 1, 13, 0, 0.5, 0);
    for (let i = 0; i < 5; i++) { const w = 9.4 - i * 1.5; k.box(i % 2 ? 0xd8452f : 0xc83a28, w * 0.72, 3.2, w * 0.72, 0, 2.6 + i * 4.4, 0); k.add('cone4', 0x35454a, w * 1.05, 1.9, w * 1.05, 0, 5.1 + i * 4.4, 0); k.box(0xfff2c0, w * 0.3, 1.5, w * 0.74, 0, 2.5 + i * 4.4, 0); }
    k.cyl(0xffd23f, 0.22, 4.6, 0, 26.4, 0); for (let i = 0; i < 3; i++) k.cyl(0xffd23f, 0.7 - i * 0.16, 0.25, 0, 25 + i * 1.1, 0);
  },
  greatwall(k) {
    const st = 0xb8ae98, dk = 0xa09680;
    for (const [x, y, rz] of [[-11.5, 3, 0.16], [0, 4.6, 0], [11.5, 3, -0.16]]) { k.box(st, 12.4, 5, 3.4, x, y, 0, 0, 0, rz); for (let i = 0; i < 6; i++) for (const z of [-1.5, 1.5]) k.box(dk, 1, 1, 0.5, x - 5 + i * 2, y + 3 + (x ? -Math.sign(x) * (i - 2.5) * 0.33 : 0), z); }
    for (const [x, h] of [[-18, 7], [-5.8, 11], [5.8, 11], [18, 7]]) { k.box(dk, 5, h, 5, x, h / 2, 0); k.box(st, 5.6, 0.7, 5.6, x, h + 0.3, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(st, 1.2, 1.1, 1.2, x + a * 2, h + 1.2, b * 2); k.box(INK, 1.1, 1.8, 0.1, x, h - 2.2, 2.52); }
    k.cone(0x7aa860, 16, 5, 0, 0.2, -7);
  },
  torii(k) {
    const red = 0xe8452f;
    for (const s of [-1, 1]) { k.fr(red, 1, 0.8, 15, s * 6.4, 7.5, 0, 0, 0, s * 0.03); k.box(0x2a2a33, 2.6, 1.2, 2.6, s * 6.5, 0.6, 0); }
    k.box(red, 17.4, 1.3, 1.5, 0, 11.6, 0); k.box(red, 20, 1, 1.8, 0, 15, 0); k.box(0x2a2a33, 22, 1.1, 2.2, 0, 16, 0); k.box(red, 1.2, 2.6, 1.2, 0, 13.3, 0);
    for (const s of [-1, 1]) k.box(0x2a2a33, 2.4, 0.8, 2.2, s * 11, 16.7, 0, 0, 0, s * 0.35);
  },
  observatory(k) {
    const w = 0xf6f2ea, dm = 0x4a6a6a;
    k.cone(0x7aa860, 20, 7, 0, 0, 0); k.box(w, 24, 5, 8, 0, 6, 0); k.box(0xe6e2da, 24.6, 0.6, 8.6, 0, 8.8, 0);
    k.cyl(w, 4, 3.4, 0, 9.6, 2.5); k.lo(dm, 4, 3.8, 4, 0, 11.3, 2.5); for (const s of [-1, 1]) { k.cyl(w, 2.4, 2.4, s * 9.4, 9.6, 0); k.lo(dm, 2.4, 2.3, 2.4, s * 9.4, 10.8, 0); }
    for (let i = 0; i < 7; i++) k.box(GLASS, 1, 2.6, 0.1, -9 + i * 3, 6.2, 4.02); k.box(0x3a2a1a, 2, 3.4, 0.1, 0, 5.2, 6.56);
  },
  welcomesign(k) {
    for (const s of [-1, 1]) k.cyl(STEEL, 0.45, 13, s * 3, 6.5, 0);
    k.box(0xffffff, 15, 5.4, 0.8, 0, 12.4, 0); k.box(0xffd23f, 15.6, 0.5, 1, 0, 15.3, 0); k.box(0xffd23f, 15.6, 0.5, 1, 0, 9.5, 0);
    k.box(0x2f6fe8, 12, 1.2, 0.2, 0, 12.6, 0.42); k.box(0xe8452f, 9, 0.9, 0.2, 0, 10.9, 0.42);
    for (let i = 0; i < 7; i++) { k.cyl(0xffffff, 0.85, 0.5, -5.4 + i * 1.8, 16.4, 0, PI / 2); k.cyl(0xe8452f, 0.5, 0.56, -5.4 + i * 1.8, 16.4, 0, PI / 2); }
    k.glow(() => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.box(0xff3e3e, 0.5, 2.6, 0.5, Math.cos(a) * 1, 19.6 + Math.sin(a) * 1, 0, 0, 0, a - PI / 2); } k.dot(0xffd23f, 0.9, 0, 19.6, 0); });
  },
  totem(k) {
    const cols = [0x8a4a2a, 0xe8452f, 0x2a2a33, 0x2f8a8a, 0x8a4a2a, 0xe8452f];
    k.box(0x6a6a6a, 6, 1, 6, 0, 0.5, 0);
    for (let i = 0; i < 6; i++) { const y = 2.8 + i * 3.6; k.box(cols[i], 3.6, 3.6, 3.4, 0, y, 0); for (const s of [-1, 1]) { k.box(0xffffff, 1, 0.9, 0.1, s * 0.9, y + 0.5, 1.72); k.box(INK, 0.45, 0.5, 0.1, s * 0.9, y + 0.5, 1.78); } k.box(i % 2 ? 0xffd23f : 0xffffff, 2, 0.5, 0.1, 0, y - 0.9, 1.72); }
    k.box(0xe8452f, 14, 2.4, 0.5, 0, 20.8, 0); k.box(0x2a2a33, 12, 0.5, 0.56, 0, 20.8, 0); k.add('cone4', 0xffd23f, 0.9, 2, 0.9, 0, 13.6, 2.4, PI / 2);
    k.add('cone4', 0x8a4a2a, 2.4, 2.4, 2.4, 0, 24.4, 0);
  },
});
// things of the other planets
Object.assign(BUILD, {
  ufo(k) { k.lo(0xb8c4d8, 1.5, 0.32, 1.5, 0, 0.7, 0); k.lo(0x8fd8ff, 0.7, 0.55, 0.7, 0, 1.0, 0); k.cyl(0x6a7488, 0.8, 0.2, 0, 0.42, 0); k.glow(() => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.dot(i % 2 ? 0xffd23f : 0xff5fa2, 0.13, Math.cos(a) * 1.25, 0.7, Math.sin(a) * 1.25); } }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; k.beam(0x6a7488, [Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.6], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], 0.06); } },
  robot(k) { const m = 0xc8d0dc, d = 0x6a7488; k.box(m, 0.7, 0.75, 0.5, 0, 0.95, 0); k.box(m, 0.6, 0.5, 0.5, 0, 1.65, 0); k.box(INK, 0.46, 0.2, 0.05, 0, 1.68, 0.25); k.glow(() => { for (const s of [-1, 1]) k.box(0x5ff6ff, 0.12, 0.1, 0.06, s * 0.12, 1.68, 0.26); k.box(0xff4f6d, 0.14, 0.14, 0.06, 0, 1.05, 0.26); }); k.cyl(d, 0.03, 0.3, 0, 2.05, 0); k.dot(0xff4f6d, 0.07, 0, 2.22, 0); for (const s of [-1, 1]) { k.box(d, 0.16, 0.6, 0.18, s * 0.45, 0.95, 0); k.box(d, 0.22, 0.58, 0.26, s * 0.2, 0.29, 0); } },
  rover(k) { k.box(0xe8e0d0, 1.5, 0.35, 0.9, 0, 0.6, 0); k.box(0x2b3a66, 1.2, 0.05, 0.8, 0, 0.82, 0); for (const s of [-1, 1]) for (const x of [-0.6, 0, 0.6]) k.cyl(TIRE, 0.24, 0.16, x, 0.24, s * 0.52, PI / 2); k.cyl(STEEL, 0.04, 0.8, 0.5, 1.2, 0); k.box(0xe8e0d0, 0.3, 0.16, 0.2, 0.5, 1.64, 0); k.box(INK, 0.06, 0.1, 0.12, 0.66, 1.64, 0); k.cyl(STEEL, 0.03, 0.5, -0.5, 1.05, 0.2); k.lo(STEEL, 0.22, 0.05, 0.22, -0.5, 1.32, 0.2, 0.5); },
  spacerock(k) { k.lo(0x8a8078, 0.5, 0.42, 0.46, 0, 0.42, 0); k.lo(0x6a625c, 0.2, 0.16, 0.2, 0.25, 0.6, 0.15); k.lo(0x9a9088, 0.16, 0.14, 0.16, -0.22, 0.28, 0.25); k.glow(() => k.dot(0x5ff6ff, 0.07, -0.05, 0.72, 0.2)); },
  crystal(k) { k.cone(0x6a625c, 9, 3, 0, 1.5, 0); const c = [0x7fe8ff, 0xa9f0ff, 0x5cc8f0, 0xc8f8ff]; k.glow(() => { k.add('cone4', c[1], 3.4, 30, 3.4, 0, 16, 0); [[5, 18, 0.35, 0], [-5, 15, -0.4, 1], [2, 12, 0.3, 2], [-2.5, 20, -0.2, 3], [0, 10, 0.6, 0]].forEach(([x, h, rz, i], j) => k.add('cone4', c[i], 2.2, h, 2.2, x, h / 2 + 1, (j % 2 ? 3.5 : -3), j * 0.2, 0, -rz)); }); },
  ringworld(k) { k.cone(0x6a625c, 6, 2, 0, 1, 0); k.cyl(0x8a8078, 0.6, 6, 0, 4, 0); k.lo(0xe8c070, 8, 7.6, 8, 0, 14, 0); k.lo(0xd8a850, 8.05, 1.2, 8.05, 0, 15.6, 0); k.lo(0xf0d898, 8.05, 0.9, 8.05, 0, 12, 0);
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24, b = a + TAU / 24, R = 14, t = 0.38; k.beam(i % 2 ? 0xffe8a0 : 0xe8c880, [Math.cos(a) * R, 14 + Math.sin(a) * R * t, Math.sin(a) * R * 0.92], [Math.cos(b) * R, 14 + Math.sin(b) * R * t, Math.sin(b) * R * 0.92], 2.6, 'box', 0.25); } },
});

// ------------------------------------------------------------------ more wonders of the world
Object.assign(BUILD, {
  colosseum(k) {
    const st = 0xd8c4a0, dk = 0xc0aa84, N = 22, rx = 14, rz = 11;
    k.cyl(0xc8b890, 1, 0.6, 0, 0.3, 0, 0, 0, 0); k.add('cyl', 0xcbb88e, rx + 1.5, 0.6, rz + 1.5, 0, 0.3, 0); k.add('cyl', 0xe0d0a8, rx - 4.5, 0.3, rz - 4.5, 0, 0.75, 0);
    for (let t = 0; t < 4; t++) for (let i = 0; i < N; i++) { if (t === 3 && i > 12) continue; if (t === 2 && i > 17) continue;
      const a = i / N * TAU, x = Math.cos(a) * rx, z = Math.sin(a) * rz, ry = -a + PI / 2;
      k.box((i + t) % 2 ? st : dk, 4.3, 4.4, 2.6, x, 2.8 + t * 4.4, z, 0, ry, 0); if (t < 3) k.box(INK, 1.7, 2.6, 0.2, Math.cos(a) * (rx + 1.25), 2.4 + t * 4.4, Math.sin(a) * (rz + 1.25), 0, ry, 0); }
    for (let i = 0; i < N; i++) { const a = i / N * TAU; k.box(0xb89c78, 3, 5, 2.4, Math.cos(a) * (rx - 4), 3, Math.sin(a) * (rz - 4), 0, -a + PI / 2, 0.0); }
  },
  tajmahal(k) {
    const w = 0xf8f4ec, s = 0xe6e0d4;
    k.box(0xd8a890, 30, 1.2, 30, 0, 0.6, 0); k.box(s, 24, 2, 24, 0, 2.2, 0); k.box(w, 13, 10, 13, 0, 8.2, 0);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2, x = Math.sin(a) * 6.55, z = Math.cos(a) * 6.55; k.box(0x9a8a80, 4.4, 7, 0.2, x, 7.4, z, 0, a, 0); k.box(w, 5.4, 1, 0.5, x * 1.01, 11.6, z * 1.01, 0, a, 0); }
    k.cyl(w, 4.2, 2.6, 0, 14.5, 0); k.lo(w, 4.9, 6, 4.9, 0, 18.6, 0); k.cone(w, 1.4, 3, 0, 23.6, 0); k.cyl(0xffc83a, 0.14, 2.4, 0, 25.8, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.cyl(w, 1.1, 1.2, sx * 4.6, 13.8, sz * 4.6); k.lo(w, 1.5, 1.7, 1.5, sx * 4.6, 15.2, sz * 4.6);
      k.fr(w, 1, 0.75, 17, sx * 10.8, 11.7, sz * 10.8); k.cyl(s, 1.2, 0.4, sx * 10.8, 9, sz * 10.8); k.cyl(s, 1.1, 0.4, sx * 10.8, 15, sz * 10.8); k.lo(w, 1.1, 1.3, 1.1, sx * 10.8, 21, sz * 10.8); }
    k.box(0x6ac8e8, 3, 0.1, 12, 0, 1.25, 20);
  },
  machupicchu(k) {
    const g = [0x6aa850, 0x5c9846], st = 0xb0a890;
    k.cone(0x4f8a44, 9, 34, -4, 17, -13); k.cone(0x5c9846, 6, 20, 8, 10, -12); k.cone(0x6a7a6a, 16, 10, 0, 5, 0);
    for (let i = 0; i < 6; i++) { k.box(g[i % 2], 28 - i * 3.6, 1.6, 20 - i * 2.4, 0, 6 + i * 1.6, 2 + i * 0.5); k.box(st, 28 - i * 3.6, 1.2, 0.5, 0, 5.8 + i * 1.6, 12 - i * 0.7); }
    for (const [x, z, w, h] of [[-6, 2, 3, 2.4], [-2, 3, 2.6, 2], [3, 2, 3.4, 2.6], [7, 4, 2.4, 2], [-4, 6, 2, 1.6], [1, 6, 2.6, 1.8], [5, 7, 2, 1.5]]) { k.box(st, w, h, w * 0.8, x, 15.6 + h / 2, z - 2); k.add('cone4', 0x9a8a60, w * 0.8, 1.2, w * 0.7, x, 16.2 + h, z - 2); }
  },
  petra(k) {
    const r = 0xd88a6a, l = 0xe8a080, d = 0xb86a50;
    k.box(r, 30, 30, 10, 0, 15, -4); k.box(d, 9, 24, 9, -13, 12, 1); k.box(d, 8, 20, 9, 13, 10, 1.5); k.box(0xc87a5c, 32, 3, 12, 0, 31, -4);
    k.box(l, 16, 1, 3, 0, 0.5, 2.4); for (let i = 0; i < 6; i++) k.cyl(l, 0.75, 9, -6.5 + i * 2.6, 5.5, 2.6);
    k.box(l, 16, 1.4, 3, 0, 10.7, 2.4); k.add('cone4', l, 8, 3, 2, 0, 12.9, 2.4); k.box(INK, 2.6, 5.4, 0.3, 0, 3.7, 1.5);
    k.cyl(l, 2.2, 6, 0, 17.6, 2.4); k.cone(l, 2.6, 2.4, 0, 21.8, 2.4); k.dot(l, 0.8, 0, 23.4, 2.4);
    for (const s of [-1, 1]) { k.box(l, 3.4, 6, 2.4, s * 5.6, 17.6, 2.2); k.add('cone4', l, 2.2, 1.6, 1.6, s * 5.6, 21.4, 2.2); }
  },
  angkor(k) {
    const s = 0x9a8c74, d = 0x857860;
    k.box(0x6aa850, 34, 0.6, 34, 0, 0.3, 0); k.box(d, 28, 2.4, 28, 0, 1.8, 0); k.box(s, 21, 2.4, 21, 0, 4.2, 0); k.box(d, 14, 2.4, 14, 0, 6.6, 0);
    const tower = (x, z, h, y0) => { for (let i = 0; i < 6; i++) k.fr(i % 2 ? s : d, 2.6 - i * 0.36, 2.3 - i * 0.36, h / 6, x, y0 + h / 12 + i * h / 6, z); k.cone(s, 0.7, h * 0.18, x, y0 + h * 1.09, z); };
    tower(0, 0, 20, 7.8); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { tower(sx * 8.4, sz * 8.4, 13, 5.4); k.box(s, 1.6, 2.4, 1.6, sx * 12.6, 4.2, sz * 12.6); }
    k.box(s, 4, 3, 6, 0, 2.6, 16); k.box(INK, 1.6, 2.2, 0.2, 0, 2.4, 19.05); k.box(0x6ac8e8, 30, 0.1, 5, 0, 0.66, 20);
  },
  parthenon(k) {
    const m = 0xf0e8d8, sh = 0xd8cdb8;
    k.box(0xb8a078, 32, 7, 20, 0, 3.5, 0); k.box(0xa89068, 26, 3, 15, 2, 8, -1); k.box(sh, 23, 0.6, 12, 0, 9.8, 0); k.box(m, 22, 0.6, 11, 0, 10.4, 0);
    for (let i = 0; i < 8; i++) for (const z of [-4.8, 4.8]) k.cyl(m, 0.62, 8, -9.8 + i * 2.8, 14.7, z);
    for (let j = 1; j < 4; j++) for (const x of [-9.8, 9.8]) k.cyl(m, 0.62, 8, x, 14.7, -4.8 + j * 2.4);
    k.box(sh, 15, 7, 6, 0, 14.2, 0); k.box(m, 22.4, 1.3, 11.4, 0, 19.35, 0); k.add('cone4', sh, 15.8, 3.4, 8, 0, 21.7, 0);
  },
  stonehenge(k) {
    const s = 0x9a9aa0, d = 0x86868e;
    k.add('cyl', 0x6aa850, 18, 0.6, 18, 0, 0.3, 0); k.add('cyl', 0x7ab860, 13, 0.2, 13, 0, 0.7, 0);
    for (let i = 0; i < 14; i++) { if (i === 5 || i === 10) continue; const a = i / 14 * TAU, x = Math.cos(a) * 12, z = Math.sin(a) * 12; k.box(i % 2 ? s : d, 2, 7, 1.5, x, 4.2, z, 0, -a + PI / 2, 0);
      if (i % 2 === 0 && i !== 4 && i !== 12) { const b = (i + 0.5) / 14 * TAU; k.box(d, 5.8, 1.3, 1.7, Math.cos(b) * 12, 8.3, Math.sin(b) * 12, 0, -b + PI / 2, 0); } }
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.62 + PI / 2, x = Math.cos(a) * 6, z = Math.sin(a) * 6 - 1; for (const o of [-1.5, 1.5]) k.box(s, 1.8, 10, 1.6, x + Math.sin(a) * o, 5.6, z - Math.cos(a) * o, 0, -a + PI / 2, 0); k.box(d, 5.4, 1.5, 1.9, x, 11.3, z, 0, -a + PI / 2, 0); }
    k.box(d, 2.4, 1, 5, 0, 1.1, 2, 0, 0.3, 0);
  },
  sagrada(k) {
    const s = 0xc8a878, d = 0xb09060, tip = [0xffd23f, 0xff6f5c, 0x6ad0ff, 0x8fe03a];
    k.box(d, 16, 10, 26, 0, 5, 0); k.add('cone4', s, 9, 5, 14, 0, 12.5, 0); k.box(INK, 3, 5, 0.3, 0, 2.5, 13.05); k.cyl(0x6ad0ff, 1.6, 0.3, 0, 8, 13.1, PI / 2, 0, 0);
    const spire = (x, z, h, r, i) => { k.fr(s, r, r * 0.25, h, x, h / 2, z); for (let j = 1; j < 5; j++) k.cyl(d, r * (1 - j * 0.17) + 0.1, 0.35, x, h * j / 5.5, z); k.dot(tip[i % 4], r * 0.55, x, h + r * 0.4, z); k.cyl(0xffffff, 0.12, 1.4, x, h + r + 0.5, z); };
    [-4.5, -1.6, 1.6, 4.5].forEach((x, i) => { spire(x, 12, i % 3 ? 30 : 26, 1.7, i); spire(x, -12, i % 3 ? 28 : 24, 1.6, i + 2); });
    spire(0, 0, 42, 3, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(sx * 4, sz * 4, 32, 1.8, sx + sz + 2);
  },
  hagiasophia(k) {
    const w = 0xe0a890, r = 0xd09078, dm = 0x8a98a8;
    k.box(r, 26, 6, 22, 0, 3, 0); k.box(w, 18, 9, 18, 0, 10.5, 0); k.cyl(w, 8.4, 2.4, 0, 16.2, 0); k.lo(dm, 8.6, 6.4, 8.6, 0, 18.2, 0); k.cyl(0xffc83a, 0.14, 2.6, 0, 25.6, 0); k.dot(0xffc83a, 0.4, 0, 27, 0);
    for (const s of [-1, 1]) { k.lo(dm, 6.5, 5, 5, 0, 9.5, s * 11); k.lo(dm, 3, 2.6, 3, s * 10, 6.4, 8); k.lo(dm, 3, 2.6, 3, s * 10, 6.4, -8); k.box(w, 3, 12, 5, s * 10.6, 6, 0); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.box(INK, 0.7, 1.2, 0.2, Math.cos(a) * 8.45, 16.3, Math.sin(a) * 8.45, 0, -a + PI / 2, 0); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.fr(0xf0ece4, 1.1, 0.8, 24, sx * 15, 12, sz * 13); k.cyl(0xf0ece4, 1.5, 0.5, sx * 15, 17, sz * 13); k.cone(dm, 1.2, 5, sx * 15, 26.5, sz * 13); }
    k.box(INK, 3, 4, 0.3, 0, 2, 11.05);
  },
  canyon(k) {
    const c = [0xc8643a, 0xd87a4a, 0xb85432, 0xe09060];
    k.box(0x3fa8d8, 5, 0.6, 34, 0, 0.3, 0); k.box(0xb85432, 34, 0.4, 34, 0, 0.2, 0);
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const z = -12.5 + j * 8.4, w = 9 + ((j * 7 + (s > 0 ? 3 : 0)) % 5); for (let i = 0; i < 5; i++) k.box(c[(i + j) % 4], w - i * 1.3, 4.6, 8.2 - i * 0.5, s * (4 + (w - i * 1.3) / 2 + i * 0.9), 2.3 + i * 4.6, z); }
    k.box(c[1], 5, 14, 5, -3.5, 7, 3); k.box(c[3], 3.6, 3, 3.6, -3.5, 15.5, 3); k.cyl(0x4f8a44, 0.5, 2, 9, 24, -4); k.dot(0x4f8a44, 1.3, 9, 25.6, -4);
  },
  waterfall(k) {
    const rock = 0x6a7a6a, top = 0x5c9846, wa = 0xbfe8ff;
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.26, x = Math.sin(a) * 16, z = -Math.cos(a) * 16 + 10; k.box(i % 2 ? rock : 0x5a6a5c, 5.4, 20, 6, x, 10, z, 0, -a, 0); k.box(top, 5.6, 1, 6.4, x, 20.5, z, 0, -a, 0);
      if (i > 0 && i < 6) { k.box(wa, 4.2, 20, 0.8, Math.sin(a) * 13.4, 10, -Math.cos(a) * 13.4 + 10, 0, -a, 0); k.box(0xffffff, 1.2, 20, 0.9, Math.sin(a) * 13.3 + 0.6, 10, -Math.cos(a) * 13.3 + 10, 0, -a, 0); } }
    k.add('cyl', 0x3fa8d8, 15, 0.6, 12, 0, 0.3, 4); for (let i = 0; i < 9; i++) k.lo(0xffffff, 2.2, 1.6, 2.2, -8 + i * 2, 1.4, -2.6 + Math.abs(i - 4) * 0.9);
    k.box(0x3fa8d8, 26, 0.5, 4, 0, 20.9, -8); for (const s of [-1, 1]) { k.cone(0x4f8a44, 2, 5, s * 14, 23.5, 0); k.cyl(0x6a4a30, 0.4, 2, s * 14, 21.5, 0); }
  },
  fuji(k) {
    k.cone(0x56689a, 20, 28, 0, 14, 0); k.cone(0x6a7cb0, 14, 20, 0, 18, 0); k.cone(0xffffff, 6.2, 9, 0, 23.6, 0); k.cyl(0xe8eef8, 1.6, 0.6, 0, 28, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.box(0xffffff, 1.4, 5, 1, Math.cos(a) * 6.4, 18.4, Math.sin(a) * 6.4, 0.5 * Math.sin(a), -a, 0.5 * Math.cos(a)); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3; k.cyl(0x6a4a30, 0.3, 1.6, Math.cos(a) * 19, 0.8, Math.sin(a) * 19); k.lo(0xffb7d5, 1.6, 1.4, 1.6, Math.cos(a) * 19, 2.6, Math.sin(a) * 19); }
    k.add('cyl', 0x3fa8d8, 9, 0.2, 5, 4, 0.1, 21);
  },
  everest(k) {
    const r = 0x7a8090, d = 0x666c7c, s = 0xffffff;
    k.add('cone4', r, 30, 38, 30, 0, 19, 0, 0, 0.5, 0); k.add('cone4', d, 20, 24, 20, -12, 12, 5, 0, 0.2, 0); k.add('cone4', d, 18, 22, 18, 12, 11, 4, 0, 0.9, 0); k.add('cone4', r, 14, 15, 14, 3, 7.5, 13, 0, 0.4, 0);
    k.add('cone4', s, 12.4, 15.8, 12.4, 0, 30.2, 0, 0, 0.5, 0); k.add('cone4', s, 7.4, 9, 7.4, -12, 19.6, 5, 0, 0.2, 0); k.add('cone4', s, 6.4, 8, 6.4, 12, 18.1, 4, 0, 0.9, 0);
    k.cyl(0x6a4a30, 0.1, 3, 0.6, 39.2, 0); k.box(0xff3e4e, 1.6, 0.9, 0.1, 1.4, 40.2, 0);
  },
  reef(k) {
    const c = [0xff6f8c, 0xffa24a, 0xffd23f, 0xb05cff, 0x4ad8c0, 0xff4f6e];
    k.add('cyl', 0x2a9ad8, 19, 1, 19, 0, 0.5, 0); k.add('cyl', 0xe6d1a2, 13, 0.5, 13, 0, 1.2, 0);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, R = 2 + (i * 5 % 11), x = Math.cos(a) * R, z = Math.sin(a) * R, h = 4 + (i * 7 % 9), col = c[i % 6];
      if (i % 3 === 0) { k.cyl(col, 0.7, h, x, 1.4 + h / 2, z); for (let j = 0; j < 3; j++) { const b = j * 2.1 + i; k.beam(col, [x, 1.4 + h * (0.4 + j * 0.2), z], [x + Math.cos(b) * 2.6, 1.4 + h * (0.7 + j * 0.2), z + Math.sin(b) * 2.6], 0.45); } }
      else if (i % 3 === 1) { k.lo(col, 2.6, 1.8 + h * 0.2, 2.6, x, 2.4, z); k.lo(0xffffff, 0.5, 0.4, 0.5, x + 0.8, 3.6 + h * 0.2, z); }
      else { k.fr(col, 0.6, 2.4, h * 0.7, x, 1.4 + h * 0.35, z); } }
    for (let i = 0; i < 8; i++) { const a = i * 0.9; k.lo(i % 2 ? 0xffa24a : 0x4a8cff, 1.1, 0.6, 0.4, Math.cos(a) * 9, 9 + (i % 3) * 3, Math.sin(a) * 9, 0, -a, 0); }
    k.lo(0x4ac870, 2.4, 1, 2, -6, 14, 2); k.lo(0x3a9a58, 0.8, 0.6, 0.8, -3.6, 14.2, 2);
  },
});
