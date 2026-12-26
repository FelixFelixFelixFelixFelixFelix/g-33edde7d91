// City levels: downhill streets that widen district by district as the orb grows.
// Builds on Level (track space, turns, drops, the path maths) and swaps snacks for city things.
import * as THREE from '../vendor/three.module.min.js';
import { Level, DS, S0 } from './level.js';
import { swapText } from './level.js';
import { geo, mat, textSprite, makeKey } from './models.js';
import { makePet } from './garden.js';
import { save } from './save.js';
import { THINGS, BY_TIER, EAT_RATIO } from './things.js';
import { makeThing, makeDecor, makeLandmark, setHillTint } from './city-models.js';
import { cloudSprite } from './pretty.js';
import { glbEntry, glbCount } from './glb-things.js';
// turn each painted landmark so its front faces the oncoming orb
const LM_YAW = { 'San Francisco': Math.PI / 2 }; // the bridge spans the road

// Design size of the orb while it rolls through a district of each tier, and the street built for it.
export const TIER_R = [0.5, 1.0, 1.9, 3.6, 7, 14, 28];
// roadside buildings grow with the district, but gently, so they don't shoot up too fast (was TIER_R/3.2: x2.2, x4.4, x8.8)
const sideScale = (T) => Math.max(1, Math.pow(TIER_R[T] / 3.2, 0.75));
// streets are stretched so a level's road takes about a minute (bonus rounds and free roam keep the short pieces)
let STRETCH = null;
const TAU_ = Math.PI * 2;
// height of a grind rail above the road, from its start (u = 0) to its end (u = 1)
/* rail shapes: wave (the classic), coaster (big dives), stairs (down a flight of steps), twister (swings side to side as it dives) */
export function railP(kind, u, H) { const e = (x) => x * x * (3 - 2 * x), a = Math.min(1, u / 0.12), b = Math.min(1, (1 - u) / 0.1);
  if (kind === 'coaster') return H * 1.5 * e(a) * e(b) * (0.58 + 0.42 * Math.cos(u * Math.PI * 6));
  if (kind === 'twister') return H * 1.3 * e(a) * e(b) * (0.7 + 0.3 * Math.sin(u * Math.PI * 8));
  if (kind === 'stairs') { if (u < 0.14) return H * 1.8 * e(u / 0.14); const n = 7, x = (u - 0.14) / 0.86 * n, fl = Math.floor(x), fr = x - fl, dr = Math.min(n, fl + e(Math.max(0, (fr - 0.7) / 0.3))); return H * 1.8 * (1 - dr / n); }
  return railH(u, H); }
export function railX(kind, u, W) { return kind === 'twister' ? Math.sin(u * Math.PI * 4) * W * 0.26 * Math.min(1, u / 0.12, (1 - u) / 0.1) : 0; }
export function railH(u, H) { const a = Math.min(1, u / 0.12), b = Math.min(1, (1 - u) / 0.1), e = (x) => x * x * (3 - 2 * x); return H * e(a) * e(b) * (1 + 0.14 * Math.sin(u * Math.PI * 5)); }
const zoneLen = (T) => Math.round((36 + 24 * TIER_R[T]) * 1.6 * (STRETCH ? STRETCH[T] ?? 1 : 1));
const zoneW = (T) => Math.min(200, Math.max(8.5, 4 + 7.4 * TIER_R[T]));
// What lives in each kind of district, by tier. Weighted lists; repeats = more common.
export const MIX = {
  0: ['candy', 'can', 'onigiri', 'apple', 'teacup', 'duck', 'sneaker', 'frog', 'pigeon', 'pigeon', 'flower', 'mochi', 'mochi', 'teddy', 'beachball'],
  1: ['cat', 'cat', 'cone', 'hydrant', 'dog', 'dog', 'puffball', 'trashcan', 'mailbox', 'kid', 'kid'],
  2: ['scooter', 'person', 'person', 'person', 'bench', 'vending', 'mascot', 'cow'],
  3: ['car', 'car', 'taxi', 'kiosk', 'foodtruck', 'elephant', 'car', 'taxi'],
  4: ['bus', 'firetruck', 'house', 'house', 'tram', 'shop', 'tree', 'sakura', 'lamppost'],
  5: ['shrine', 'apartment', 'apartment', 'watertower', 'lighthouse', 'ship', 'ferris', 'whale'],
  6: ['tower', 'tower', 'castle', 'stadium', 'radiotower'],
};
// Things that come in groups, and how they group.
// which Glugpedia page a piece of roadside scenery counts as
const FLAT = new Map(), SWIMMERS = new Set(['fish', 'turtle', 'manta', 'shark', 'dolphin', 'whale', 'seagull', 'octopus', 'jellyfish']);
const SCENERY_ID = { crater: 'spacerock', boulders: 'spacerock', spires: 'icecrystal', pods: 'tree', moonbase: 'ufo', rocket: 'ufo', chinahouse: 'house', paifang: 'shrine', artdeco: 'apartment', beachumb: 'umbrella', lifeguard: 'kiosk', block: 'apartment', sakura: 'sakura', pine: 'tree', neon: 'tower', hill: 'mountain', cottage: 'house', skyscraper: 'tower',
  palm: 'tree', cactus: 'tree', brownstone: 'apartment', pagoda: 'shrine', pyramid: 'mountain', gabled: 'house', dome: 'shrine', windmill: 'watertower', clocktower: 'tower', signhill: 'chadsign' };
// The World: a little planet (unit size, resting on its base like every thing) for the last landmark
export function makeWorld() {
  const g = new THREE.Group(), lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const sea = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), lam(0x2f86e8)); sea.position.y = 1; g.add(sea);
  const land = lam(0x5cc85a), ice = lam(0xffffff), cloud = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const blob = (lat, lon, sx, sz, m, lift = 0.985) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), m), v = new THREE.Vector3().setFromSphericalCoords(lift, Math.PI / 2 - lat, lon);
    b.position.copy(v).add(new THREE.Vector3(0, 1, 0)); b.scale.set(sx, 0.06, sz); b.lookAt(new THREE.Vector3(0, 1, 0)); b.rotateX(Math.PI / 2); g.add(b);
  };
  [[0.5, 0.2, 0.45, 0.3], [0.1, 0.9, 0.35, 0.5], [-0.4, 0.5, 0.3, 0.35], [0.3, 2.3, 0.5, 0.35], [-0.2, 3.0, 0.25, 0.4], [0.6, 4.2, 0.4, 0.25], [-0.5, 4.8, 0.3, 0.3], [0.05, 5.6, 0.3, 0.45]].forEach(([la, lo, a, b]) => blob(la, lo, a, b, land));
  blob(1.45, 0, 0.35, 0.35, ice); blob(-1.45, 0, 0.3, 0.3, ice);
  [[0.3, 0.6], [-0.1, 2.0], [0.45, 3.4], [-0.35, 5.2], [0.15, 4.4]].forEach(([la, lo]) => blob(la, lo, 0.28, 0.1, cloud, 1.04));
  g.userData.id = 'world';
  return g;
}
// the town that grows with you (levels with town: true): village, town, city, downtown
const TOWN = [['cottage', 'pine', 'cottage', 'sakura', 'pine'], ['cottage', 'cottage', 'pine', 'sakura'], ['cottage', 'block', 'sakura', 'cottage'],
  ['block', 'block', 'cottage', 'sakura'], ['block', 'block', 'neon', 'skyscraper'], ['skyscraper', 'block', 'skyscraper', 'neon'], ['skyscraper', 'skyscraper', 'neon', 'skyscraper']];
// Gems: little floating treasures laid out in trails (lines, zigzags, arcs over jumps, along risky edges). Small ones count 1, a big one 10.
const GEM_GEO = new THREE.OctahedronGeometry(1, 0);
// little beach things built from boxes: [x, y, z, width, height, depth, colour]; white parts take each one's own tint
let BEACH_KIT = null;
function beachKit() {
  if (BEACH_KIT) return BEACH_KIT;
  const W = 0xffffff, K = 0xf6ecd6, WD = 0xb98a55, S = 0xe9cf94, S2 = 0xd8b978, G = 0x9aa3ad;
  const make = (wt, plain, parts) => {
    const pos = [], nor = [], col = [], c = new THREE.Color();
    for (const [x, y, z, a, b, d, hex] of parts) { const g = new THREE.BoxGeometry(a, b, d).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal; c.set(hex); for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return { wt, plain, geo, mat: new THREE.MeshLambertMaterial({ vertexColors: true }) };
  };
  const towel = (y) => [[0, y, -0.72, 0.9, 0.06, 0.36, W], [0, y, -0.36, 0.9, 0.06, 0.36, K], [0, y, 0, 0.9, 0.06, 0.36, W], [0, y, 0.36, 0.9, 0.06, 0.36, K], [0, y, 0.72, 0.9, 0.06, 0.36, W]];
  BEACH_KIT = [
    make(3, false, towel(0.04)),
    make(3, false, [[0, 0.95, 0, 0.09, 1.9, 0.09, K], [0, 1.72, 0, 1.9, 0.14, 1.9, W], [0, 1.86, 0, 1.3, 0.16, 1.3, K], [0, 2.02, 0, 0.7, 0.16, 0.7, W], [0, 2.14, 0, 0.16, 0.12, 0.16, K], ...towel(0.04).map((q) => [q[0] + 0.9, ...q.slice(1)])]),
    make(2, false, [[0, 0.32, 0.15, 0.7, 0.1, 1.3, W], [0, 0.6, -0.62, 0.7, 0.55, 0.1, W], [-0.3, 0.14, -0.4, 0.08, 0.28, 0.08, WD], [0.3, 0.14, -0.4, 0.08, 0.28, 0.08, WD], [-0.3, 0.14, 0.7, 0.08, 0.28, 0.08, WD], [0.3, 0.14, 0.7, 0.08, 0.28, 0.08, WD], [0, 0.4, -0.35, 0.5, 0.1, 0.25, K]]),
    make(1.4, false, [[0, 0.24, 0, 0.8, 0.48, 0.5, W], [0, 0.54, 0, 0.86, 0.12, 0.56, K], [0, 0.66, 0, 0.5, 0.06, 0.08, G]]),
    make(1.6, true, [[0, 0.16, 0, 1.4, 0.32, 1.4, S], [0, 0.46, 0, 0.8, 0.3, 0.8, S2], [0, 0.78, 0, 0.42, 0.34, 0.42, S], [-0.55, 0.5, -0.55, 0.3, 0.4, 0.3, S], [0.55, 0.5, -0.55, 0.3, 0.4, 0.3, S], [-0.55, 0.5, 0.55, 0.3, 0.4, 0.3, S], [0.55, 0.5, 0.55, 0.3, 0.4, 0.3, S], [0, 1.12, 0, 0.04, 0.4, 0.04, WD], [0.13, 1.24, 0, 0.24, 0.16, 0.03, 0xff5a6e]]),
    make(1.2, false, [[0, 0.95, 0, 0.5, 1.3, 0.1, W], [0, 0.2, 0, 0.34, 0.3, 0.1, W], [0, 1.68, 0, 0.36, 0.2, 0.1, W], [0, 1.84, 0, 0.2, 0.14, 0.1, W], [0, 0.95, 0.06, 0.1, 1.3, 0.02, K]]),
  ];
  return BEACH_KIT;
}
const BEACH_DECOR = ['palm', 'beachumb', 'beachumb', 'palm', 'lifeguard', 'beachumb'];
const SAND = new THREE.Color(0xf4dca0), FOAM = new THREE.Color(0xffffff), SEA = new THREE.Color(0x3fb8e8), SEA2 = new THREE.Color(0x48c0ee);
const GEM_MAT = [new THREE.MeshLambertMaterial({ color: 0x45e6ff, emissive: 0x2aa8d8, flatShading: true }), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0xa86a00, flatShading: true })];
// small crystals come in colours, one colour per stretch of road: blue, green, pink, purple (the big ones stay gold)
const GEM_COLS = [GEM_MAT[0], ...[[0x5cf07a, 0x2aa84a], [0xff7ad0, 0xc83a96], [0xb58aff, 0x7a4ad8]].map(([c, e]) => new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true }))];
export const FLOCK = { sheep: 4, magpie: 4, squirrel: 3, sushi: 3, dumpling: 4, taco: 3, croissant: 3, tulip: 5, shamrock: 5, flamingo: 4, camel: 2, llama: 2, dice: 2, pizza: 3, pigeon: 5, mochi: 4, frog: 3, duck: 3, candy: 4, cat: 3, dog: 2, kid: 4, person: 5, puffball: 3, cow: 3, cone: 4, car: 3, taxi: 3, house: 3, apartment: 3, tower: 2 };

// a fine surface grain for the street and ground: asphalt speckle, little cracks and patches, so nothing looks like flat plastic
// a soft cartoon cloud: smooth round puffs, the biggest in the middle, sitting on a flat base with a slightly shaded underside
const CLOUD_GEO = new THREE.SphereGeometry(1, 18, 12), CLOUD_MATS = new Map();
function puffCloud(sc, rnd, col) {
  const key = col || 0xffffff; let m = CLOUD_MATS.get(key);
  if (!m) { const c = new THREE.Color(key); m = { top: new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.35) }), base: new THREE.MeshLambertMaterial({ color: c.clone().lerp(new THREE.Color(0xc8d4f0), 0.45), emissive: c.clone().multiplyScalar(0.18) }) }; CLOUD_MATS.set(key, m); }
  const g = new THREE.Group(), n = 4 + Math.floor(rnd() * 3), W = 3.2 * sc;
  for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1), mid = 1 - Math.abs(t - 0.5) * 1.4, r = (1.1 + mid * 1.4 + rnd() * 0.4) * sc;
    const b = new THREE.Mesh(CLOUD_GEO, m.top); b.scale.set(r, r * 0.9, r * 0.85); b.position.set((t - 0.5) * W * 2, r * 0.55, (rnd() - 0.5) * sc * 0.8); g.add(b); }
  const base = new THREE.Mesh(CLOUD_GEO, m.base); base.scale.set(W * 1.15, 0.9 * sc, 1.4 * sc); base.position.y = 0.35 * sc; g.add(base);
  g.rotation.y = rnd() * Math.PI; return g;
}
// loop looks per place: [road, frame, stripe A, stripe B, centre line]
const LOOP_LOOKS = {
  'Los Angeles': [0x3a3d4a, 0xff8fc8, 0xff5fa2, 0x5fe3e0, 0xffd23f], London: [0x2a2d3a, 0x1d1e2e, 0xd8202f, 0xffffff, 0xffd23f], Berlin: [0x3a3d4a, 0x2a2a33, 0x1d1e2e, 0xffd23f, 0xd8302f],
  Moscow: [0x3a3d4a, 0xd8302f, 0xffd23f, 0x2f8a5a, 0xffffff], Beijing: [0x3a2a2a, 0xd8302f, 0xffd23f, 0xd8302f, 0xffd23f], Tokyo: [0x2a2d3a, 0xff3e8e, 0xffffff, 0xff3e8e, 0x6ad8ff],
  Honolulu: [0x2a8ac8, 0x8a5a2a, 0xff8f5a, 0x5ec24a, 0xffffff], 'Mexico City': [0x5a3a2a, 0x3fae4a, 0xff5fa2, 0xffd23f, 0x6ad8ff], Miami: [0x3a3d4a, 0x5fe3e0, 0xff8fc8, 0x5fe3e0, 0xffffff],
  'San Francisco': [0x3a3d4a, 0xd8602a, 0xd8602a, 0xffffff, 0xffd23f], 'New York': [0x2a2d3a, 0xffd21f, 0xffd21f, 0x1d1e2e, 0xffffff], Toronto: [0x3a3d4a, 0xd8202f, 0xd8202f, 0xffffff, 0xffffff],
  'Las Vegas': [0x1d1e2e, 0xffd23f, 0xff3e8e, 0x6ad8ff, 0xffd23f], Cairo: [0x8a6a3a, 0xd8b060, 0x2a6ad8, 0xffd23f, 0xffffff], Agra: [0x6a4a3a, 0xf4f0e8, 0xff8f2a, 0x3fae4a, 0xffd23f],
  Rome: [0x6a5a4a, 0xe8dcc0, 0xc8402a, 0xe8dcc0, 0xffd23f], Paris: [0x3a3d4a, 0x6a5a4a, 0x2a4ad8, 0xffffff, 0xd8302f], Sydney: [0x3a3d4a, 0xf4f4f8, 0x2a8ad8, 0xffd23f, 0xffffff],
};
function loopLook(def) {
  if (def.planet) { const P = def.planet, c = new THREE.Color(P.ground), hi = c.clone().offsetHSL(0.5, 0.3, 0.15).getHex(); return [P.rock, hi, 0x8fe8ff, hi, 0xffffff]; } // alien: glowing frame in the planet's opposite colour
  if (def.wave) return [0x2a8ac8, 0xffffff, 0x7fe0ff, 0xffffff, 0xffffff];
  return LOOP_LOOKS[def.place] || [0x3a3d4a, 0x8a93a8, 0xff3e4e, 0xffffff, 0xffffff];
}
let GRAIN = null;
// a planet's ground: a free CC0 photo texture (ambientCG) turned grey and bright, so the planet's own colours show through it
const PLANET_TEX = new Map();
function planetTex(name) {
  if (PLANET_TEX.has(name)) return PLANET_TEX.get(name);
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const img = new Image(); img.onload = () => { x.filter = name === 'grass004' ? 'grayscale(1) brightness(2.5) contrast(0.9)' : 'grayscale(1) brightness(1.55) contrast(1.15)'; x.drawImage(img, 0, 0, 512, 512); t.needsUpdate = true; };
  img.src = new URL('../models/tex/' + name + '.jpg', import.meta.url).href;
  PLANET_TEX.set(name, t); return t;
}
// moving sea: soft swell bands (map) and bright sun glints (emissive), both scrolling
let WATER = null;
function waterTex() {
  if (WATER) return WATER;
  const N = 256, mkC = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const a = mkC(), x = a.getContext('2d'); x.fillStyle = '#d8e8ee'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 70; i++) { const cx = rnd() * N, cy = rnd() * N, rx = 14 + rnd() * 30; x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(150,180,200,0.25)';
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.beginPath(); x.ellipse(cx + dx, cy + dy, rx, rx * 0.28, 0, 0, Math.PI * 2); x.fill(); } }
  const b = mkC(), y = b.getContext('2d'); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
  for (let i = 0; i < 90; i++) { const cx = rnd() * N, cy = rnd() * N, w = 3 + rnd() * 9; y.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.5) + ')';
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { y.beginPath(); y.ellipse(cx + dx, cy + dy, w, 1.1, 0, 0, Math.PI * 2); y.fill(); } }
  const T = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  WATER = { map: T(a), glint: T(b) }; return WATER;
}
function grainTex() {
  if (GRAIN) return GRAIN;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N);
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const val = new Float32Array(N * N); for (let i = 0; i < N * N; i++) val[i] = 0.8 + rnd() * 0.2; // fine speckle
  for (let b = 0; b < 46; b++) { const cx = rnd() * N, cy = rnd() * N, r = 6 + rnd() * 22, d = (rnd() - 0.5) * 0.22; // soft patches (wear, tar, dirt)
    for (let y = -r; y <= r; y++) for (let xx = -r; xx <= r; xx++) { const q = Math.hypot(xx, y) / r; if (q > 1) continue; const px = ((Math.floor(cx + xx) % N) + N) % N, py = ((Math.floor(cy + y) % N) + N) % N; val[py * N + px] += d * (1 - q); } }
  for (let k = 0; k < 7; k++) { let px = rnd() * N, py = rnd() * N, a = rnd() * 6.28; for (let t = 0; t < 40; t++) { a += (rnd() - 0.5) * 0.9; px += Math.cos(a); py += Math.sin(a); const i = ((Math.floor(py) % N + N) % N) * N + ((Math.floor(px) % N + N) % N); val[i] -= 0.22; } } // hairline cracks
  for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(1, val[i])) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  GRAIN = new THREE.CanvasTexture(c); GRAIN.wrapS = GRAIN.wrapT = THREE.RepeatWrapping; GRAIN.colorSpace = THREE.SRGBColorSpace; GRAIN.anisotropy = 4; GRAIN.generateMipmaps = true;
  return GRAIN;
}
export class CityLevel extends Level {
  // ------------------------------------------------------------ profile: wider streets, curbs on, width carried along
  extend(len) {
    const a = this.s, n = Math.round(len / DS), w = this.curW || 7;
    const sl = this.def.steep && !this.flatNow && !this.levelOut && a > 24 ? this.def.steep : 0; // a steep stage: the whole street runs downhill
    for (let k = 0; k < n; k++) { this.cx.push(this.curCx); this.w.push(w); this.y.push(0); this.solid.push(true); this.rail.push(true); this.th.push(this.curTh); this.base.push(this.curBase - sl * k * DS); this.gl.push(0); this.gr.push(0); (this.gnd || (this.gnd = [])).push(0); }
    this.curBase -= sl * n * DS;
    this.s += len; return a;
  }
  // never a long empty stretch: wherever the road runs 12 m or more with nothing on it, drop a few things of the size that was just being eaten
  fillGaps() {
    const MAXG = 12, road = (it) => it.type === 'thing' && !it.scenery && !it.sky && !it.air && Math.abs(it.u) < (this.at(it.s).w || 7) / 2 + 1 && it.r < 6;
    const on = this.items.filter(road).sort((a, b) => a.s - b.s), solidAt = (x) => { const k = this.i(x); return this.solid[k] && this.solid[k + 1]; };
    const spans = []; let prev = { s: S0 + 14, r: 0.8, id: null };
    let small = null; const recent = [];
    for (const it of on) { if (it.s - prev.s > MAXG) spans.push([prev.s, it.s, small]); prev = it; if (it.r < 3.2 && it.id) { recent.push(it); if (recent.length > 6) recent.shift(); small = recent.reduce((m, x) => (x.r < m.r ? x : m)); } } /* what he can eat right now: the smallest of the last few */
    if (this.end - 10 - prev.s > MAXG) spans.push([prev.s, this.end - 10, small]);
    let made = 0;
    for (const [a, b, cur] of spans) { /* cur: the last small thing before the gap says what size fits here */
      const hw = Math.max(1, (this.at((a + b) / 2).w || 7) / 2 - 1.3);
      for (let s = a + 5 + this.rnd() * 2; s < b - 3; s += 5 + this.rnd() * 3) {
        if (!solidAt(s)) continue;
        const n = 1 + (this.rnd() < 0.5 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const u = (this.rnd() * 2 - 1) * hw + this.at(s).cx * 0, h = 0;
          const it = cur && THINGS[cur.id] && !(THINGS[cur.id].sky) ? this.thing(this.def.planet ? cur.id : this.def.wild ? this.least(this.wilds()) : this.least(this.menu(0, 1, 2)), s, u, h, { rr: cur.r * (0.75 + this.rnd() * 0.5), gapfill: true }) : this.food('x', s, u, h);
          if (it) made++;
        }
      }
    }
    this.gapsFilled = made;
  }
  // gnd: how far the land beside the street sits below it (0 = level with it; very negative = a bridge high in the air)
  at(s) {
    const p = super.at(s), g = this.gnd;
    if (!g || g.length < 2) { p.gnd = 0; return p; }
    const f = (s - S0) / DS, k = Math.max(0, Math.min(g.length - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - k));
    p.gnd = g[k] + (g[k + 1] - g[k]) * t;
    return p;
  }
  lanes() { const hw = (this.curW || 7) / 2 - 1; return [-hw, 0, hw]; }
  // Snack spots from the shared chunk words (turns, steps, waves) get a small thing of the current district instead.
  food(id, s, u, h = 0) { const T = Math.max(0, (this.tier || 0) - 1); const pool = MIX[T]; return this.thing(pool[Math.floor(this.rnd() * pool.length)], s, u, Math.max(0, h - 0.6)); }
  // Variety: of everything that would suit this spot, take what the street has seen least of. The city's own things count half, so they still turn up most.
  least(list) {
    const u = this.used || (this.used = {}), loc = this.def.local || []; let best = list[0], bs = 1e9;
    for (const id of list) { const sc = (u[id] || 0) * (loc.includes(id) ? 0.5 : 1) + this.rnd() * 12 + (id === this.lastKind ? 40 : 0); if (sc < bs) { bs = sc; best = id; } }
    this.lastKind = best; return best;
  }
  menu(...tiers) {
    const k = tiers.join(), M = this.menus || (this.menus = {}); if (M[k]) return M[k];
    const ok = (id) => id !== 'walkstar' && THINGS[id] && !THINGS[id].lm && THINGS[id].cat !== 'building' && !SWIMMERS.has(id);
    return (M[k] = [...new Set([...(this.def.local || []), ...tiers.flatMap((t) => MIX[t] || [])])].filter(ok));
  }
  wilds() { return this.wildPool || (this.wildPool = [...(this.def.local || []), 'tree', 'flower', 'cow', 'duck', 'elephant', 'sheep', 'dog', 'monkey', 'parrot', 'coconut', 'pineapple', 'watermelon', 'mushroom', 'bush', 'horse', 'pig', 'deer', 'frog'].filter((x) => THINGS[x] && !THINGS[x].sky)); }
  thing(id, s, u, h = 0, props = {}) {
    if (!props.landmark) { const c = this.used || (this.used = {}); c[id] = (c[id] || 0) + 1; }
    if (id === 'walkstar') id = 'filmcamera';
    // out in the wild (jungle, savanna) there are no taxis or vending machines: animals, trees and rocks of the same size stand in
    let wk = 1;
    if (this._scaleTo && !props.landmark && !props.sky && THINGS[id] && (this.def.local || []).includes(id)) wk = this._scaleTo / THINGS[id].r; // a local thing resized to stand in for this size
    if (this.def.planet && !props.landmark && THINGS[id] && !THINGS[id].lm) { // a planet: everything is a planet thing, scaled to the size it stands in for (giant martians!)
      const pool = this.planetPool || (this.planetPool = [...new Set([...this.def.planet.local, 'spacerock', 'alien', 'ufo', 'astronaut', 'robot', 'rover'])].filter((x) => THINGS[x]));
      { /* whole shapes stay one kind, but the kind keeps changing down the road (it used to be nine rocks out of ten) */ const r0 = THINGS[id].r, key = Math.floor(s / 14) + '|' + id; this.plan = this.plan || {}; const best = this.plan[key] || (this.plan[key] = this.least(pool)); wk = r0 / THINGS[best].r; id = best; this.used[id] = (this.used[id] || 0) + 1; }
    } else if (this.def.wild && !props.landmark && !props.sky && THINGS[id] && (THINGS[id].cat === 'vehicle' || THINGS[id].cat === 'street' || THINGS[id].cat === 'building' || THINGS[id].cat === 'toy')) {
      const pool = this.wilds();
      const r0 = THINGS[id].r, key = Math.floor(s / 14) + '|' + id; this.plan = this.plan || {}; let w = this.plan[key];
      const pn = this.planN || (this.planN = {}); pn[key] = (pn[key] || 0) + 1; if (pn[key] % 24 === 0) w = null; /* two dozen of one thing is a crowd; more is wallpaper */
      if (!w) { const c = pool.filter((x) => { const k = r0 / THINGS[x].r; return k > 0.3 && k < 3.4; }); if (c.length) w = this.plan[key] = this.least(c); }
      if (w) { wk = r0 / THINGS[w].r; id = w; this.used[id] = (this.used[id] || 0) + 1; }
    }
    const d = THINGS[id], m = id === 'world' ? makeWorld() : makeThing(id);
    // natural variety: every item a little bigger or smaller than the next, and now and then a strange giant person or animal
    let j = 1;
    if (!props.landmark && id !== 'world') {
      // a smooth ladder of sizes, no gaps between the small and the big: cars, buildings and people stay near real size, the rest varies a lot
      const c = d.cat, lo = c === 'vehicle' ? 0.65 : c === 'person' ? 0.65 : 0.6, hi = c === 'vehicle' ? 1.55 : c === 'person' ? 1.5 : 1.8; // small cars and big trucks, kids and giants, cottages and mansions
      j = lo * Math.pow(hi / lo, this.rnd()); if ((d.cat === 'person' || d.cat === 'critter') && this.rnd() < 0.03) j = 2.4 + this.rnd() * 0.6;
    }
    const r = props.rr || d.r * j * wk;
    m.scale.setScalar(r); m.rotation.y = (this.rnd() - 0.5) * 0.9 + (props.face || 0);
    { // nothing lies flat on the ground: flat things stand up on their edge, and sea creatures swim through the air
      let f = FLAT.get(id); if (f === undefined) { const b = new THREE.Box3().setFromObject(m), z = b.getSize(new THREE.Vector3()).divideScalar(r || 1), w = Math.max(z.x, z.z); f = z.y / w < 0.42 && !THINGS[id].lm && id !== 'mountain' ? { w: Math.max(z.x, 0.01), l: z.z, end: z.z >= z.x, sea: SWIMMERS.has(id) } : null; FLAT.set(id, f); }
      if (f && !props.landmark) { if (f.sea || h > 0.3) { if (h < 0.3) h += r * (1.2 + this.rnd() * 1.4); props = { air: true, ...props }; m.rotation.x = (this.rnd() - 0.5) * 0.5; }
        else { m.rotation.order = 'YXZ'; if (f.end) { m.rotation.x = -Math.PI / 2; h += f.l * r / 2; } else { m.rotation.z = Math.PI / 2; h += f.w * r / 2; } } } // stood up on its end, like a surfboard stuck in the sand
    }
    return this.add('thing', s, u, { id, mesh: m, h, r, giant: j > 2, alive: true, live: !!d.alive, ...props });
  }
  widen(T, over = 14) {
    const from = this.curW || 7, to = zoneW(T), a = this.s;
    this.extend(over);
    this.range(a, a + over, (k, s) => { const t = Math.min(1, (s - a) / over), e = t * t * (3 - 2 * t); this.w[k] = from + (to - from) * e; });
    this.curW = to;
  }
  // ------------------------------------------------------------ build
  build() {
    const d = this.def;
    STRETCH = d.bonus || d.free || d.hunt ? null : [4.7, 4.7, 4.3, 3.8, 2.9, 2.0, 1.5];
    if (STRETCH) { const nz = d.chunks.filter((c) => c.startsWith('zone')).length; if (nz > 5) STRETCH = STRETCH.map((v) => Math.max(1, v * 5 / nz)); } // a level with many districts is long already
    this.gnd = [];
    this.tier = 0; this.curW = 7; this.tierLog = [[S0, 0]];
    this.extend(24);
    if (d.launchGap !== 0) this.range(-11, -1.5, (k) => { this.solid[k] = false; });
    this.extend(16);
    this.launchRing = 10;
    // a trail of tiny things along the arc of a well-judged fling
    for (let k = 0; k < 5; k++) { const t = 0.22 + k * 0.2; this.thing('candy', -22.4 + 25.8 * t, 0, 1.7 + 12.76 * t - 11 * t * t - 0.4, { air: true }); }
    const chunks = [...d.chunks];
    // at least two ramp jumps per level, after the 1st and 3rd districts, never just before the landmark plaza
    const lastZone = chunks.map((c) => c.startsWith('zone')).lastIndexOf(true);
    for (let need = (d.free ? 0 : 2) - chunks.filter((c) => c === 'ramp').length, zi = 0, i = 0; need > 0 && i < lastZone; i++) if (chunks[i].startsWith('zone') && ++zi % 2 === 1) { chunks.splice(i + 1, 0, 'ramp'); need--; i++; }
    // every level winds: at least three bends, put after districts that don't already have one next to them
    const bendy = (c) => /^(turn|sbend|spiral|skyway)/.test(c);
    for (let need = 3 - chunks.filter(bendy).length, zi = 0, i = 0; need > 0 && i < lastZone + 4 && i < chunks.length - 1; i++) {
      if (!chunks[i].startsWith('zone') || bendy(chunks[i + 1] || '')) continue;
      chunks.splice(i + 1, 0, ['sbend', 'turn:L', 'turn:R'][zi++ % 3]); need--; i++;
    }
    // from level 3 on, every level climbs into the sky at least once: a sky road before the last district
    if (!d.free && !d.bonus && !d.hunt && this.index >= 1) { // every street gets a loop-de-loop and a sky jump
      const zs = []; chunks.forEach((c, i) => { if (c.startsWith('zone')) zs.push(i); });
      if (zs.length >= 3 && this.index >= 2 && !chunks.includes('rocket')) chunks.splice(zs[zs.length - 1] + 1, 0, 'rocket');
      if (zs.length >= 3 && this.index >= 3 && !chunks.includes('chase')) chunks.splice(zs[zs.length - 1], 0, 'chase');
      if (zs.length >= 3 && !chunks.includes('skyjump')) chunks.splice(zs[zs.length - 2] + 1, 0, 'skyjump');
      if (zs.length >= 4 && !chunks.includes('feast')) chunks.splice(zs[2] + 1, 0, 'feast');
      if (zs.length >= 3 && this.index >= 6 && !chunks.includes('lasers')) chunks.splice(zs[2], 0, 'lasers');
      if (zs.length >= 2 && this.index >= 4 && !chunks.includes('choice')) chunks.splice(zs[1], 0, 'choice');
      if (zs.length >= 2 && !chunks.includes('power')) chunks.splice(zs[0] + 1, 0, 'power');
    }
    if (!d.free && !d.bonus) { // every street, first and last of each city too: a grind rail and a loop-de-loop
      const zs = []; chunks.forEach((c, i) => { if (c.startsWith('zone')) zs.push(i); });
      if (zs.length >= 2 && !chunks.includes('loop')) chunks.splice(zs[1] + 1, 0, 'loop');
      if (zs.length >= 1 && !chunks.includes('rail')) chunks.splice(zs[0] + 1, 0, 'rail');
    }
    if (this.index >= 2 && !d.free && !chunks.includes('skyway')) { const z = chunks.map((c) => c.startsWith('zone')).lastIndexOf(true); chunks.splice(z, 0, 'skyway'); }
    if (!d.free && !d.bonus && this.index >= 1) { /* one giant set piece per street: the sky tower ramp or the long bridge, turn about */
      const zs = []; chunks.forEach((c, i) => { if (c.startsWith('zone')) zs.push(i); });
      const pick = d.planet || this.index % 2 ? 'skytower' : 'longbridge';
      if (zs.length >= 3 && !chunks.includes('skytower') && !chunks.includes('longbridge')) chunks.splice(zs[zs.length - 2], 0, pick);
      if (d.planet && zs.length >= 2 && !chunks.includes('rainbow')) chunks.splice(zs[1], 0, 'rainbow'); /* every space street gets the rainbow runway too */
    }
    { const nm = d.name || '', sw = swapText(nm.toUpperCase()); if (nm && sw !== nm.toUpperCase() && !d.free && !d.bonus) this.sign('⭐ ' + sw + ' ⭐', 16, 0, 4.2, '#ffd23f'); } /* a rebuilt city wears its new name over the start line */
    for (const c of chunks) {
      const i = c.indexOf(':'), name = i < 0 ? c : c.slice(0, i), arg = i < 0 ? undefined : c.slice(i + 1);
      const fn = this['c_' + name];
      this.marks.push({ s: this.s, name });
      const keep = this.flatNow; if (['loop', 'rail', 'skyway', 'skytower', 'longbridge', 'rainbow', 'spiral', 'skyjump', 'ringride', 'pads', 'rings', 'islands'].includes(name)) this.flatNow = true; // stunt pieces are built level, even on a steep street
      const zs0 = this.s; if (fn) fn.call(this, arg); else console.warn('unknown chunk', name);
      if (name === 'zone' && !d.free && !d.bonus && this.index >= 1 && this.s - zs0 > 40) { const q = this.rnd(); if (q < 0.34) this.megaPad(zs0 + (this.s - zs0) * 0.3); if (q > 0.72) this.gooPad(zs0 + (this.s - zs0) * 0.62, (this.rnd() < 0.5 ? -1 : 1) * this.curW * 0.22, Math.max(2, this.curW * 0.26)); }
      if (name !== 'landmark') this.flatNow = keep;
      this.extend(4);
    }
    if (d.planet) this.spaceBackdrop();
    try { this.sideShows(); } catch (e) { console.warn('side shows', e); }
    if (!this.landmark) this.c_landmark('house');
    this.end = this.s;
    try { this.fillGaps(); } catch (e) { console.warn('fill gaps', e); }
    this.cx.push(this.curCx); this.w.push(this.curW); this.y.push(0); this.solid.push(true); this.rail.push(true); this.th.push(this.curTh); this.base.push(this.curBase); this.gl.push(0); this.gr.push(0); this.gnd.push(0);
    this.integrate();
    this.buildTrackMesh();
    setHillTint(this.world && this.world.ground2 !== undefined && !this.def.planet ? this.world.ground2 : undefined);
    this.buildDecor();
    setHillTint();
    try { this.groundCover(); this.beachCover(); } catch (e) { console.warn('ground cover', e); }
    this.buildSpoon();
    this.layout();
    for (const it of this.items) if (it.type === 'thing') { it.x0 = it.x; it.ys = it.y - this.at(it.s).y; }
  }
  // ------------------------------------------------------------ district words
  // zone:T  a stretch of street for an orb of tier T. Mostly things it can already gulp, some it will soon, a few walls.
  // funny little scenes made of things: conga lines, picnics, traffic jams, marching bands, duck families, stacks, CHAD in letters...
  setPiece(s, hw, T) {
    const loc = (this.def.local || []).filter((id) => THINGS[id] && !THINGS[id].lm && THINGS[id].cat !== 'building'), near = (t) => { const c = loc.filter((id) => THINGS[id].tier === t); return c.length && this.rnd() < 0.6 ? c[Math.floor(this.rnd() * c.length)] : null; };
    const people = near(2) || (this.def.planet ? 'martian' : 'person'), small = near(0) || (this.def.planet ? 'spacerock' : 'pigeon'), food = this.def.planet || this.def.wild ? near(0) || ['candy', 'onigiri', 'apple', 'mochi'][Math.floor(this.rnd() * 4)] : this.least(this.menu(0).filter((id) => THINGS[id].tier === 0)), car = near(3) || (this.def.planet ? 'rover' : 'car');
    const kinds = T <= 1 ? ['ducks', 'chad', 'smiley', 'stack', 'dominoes'] : T === 2 ? ['conga', 'picnic', 'band', 'circle', 'chad', 'stack'] : ['jam', 'conga', 'band', 'circle', 'chad'], kind = kinds[Math.floor(this.rnd() * kinds.length)];
    const P = (id, ds, u, h = 0) => { const R = THINGS[id].r; this.thing(id, s + ds, Math.max(-hw + R, Math.min(hw - R, u)), h); };
    const r0 = (id) => THINGS[id].r;
    let len = 0;
    if (kind === 'ducks') { const big = THINGS.duck ? 'duck' : small, sp = r0(big) * 2.2; P(big, 0, 0); for (let i = 1; i <= 7; i++) { P(small === big ? big : 'duck', i * sp * 0.8, Math.sin(i * 0.7) * sp); } len = 8 * sp; }
    else if (kind === 'stack') { const id = THINGS.crate ? 'crate' : food, R = r0(id); for (let i = 0; i < 6; i++) P(id, (i % 2) * R * 0.2, (i % 2 ? 0.15 : -0.15) * R, i * R * 1.7); len = R * 3; }
    else if (kind === 'dominoes') { const id = food, R = r0(id); for (let i = 0; i < 16; i++) P(id, i * R * 1.6, Math.sin(i * 0.4) * hw * 0.6); len = 16 * R * 1.6; }
    else if (kind === 'smiley') { const id = food, R = r0(id), A = Math.min(hw - R, R * 9); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; P(id, A + Math.cos(a) * A, Math.sin(a) * A); } for (const e of [-1, 1]) P(id, A * 0.6, e * A * 0.4); for (let i = 0; i < 5; i++) { const a = Math.PI * (0.25 + i * 0.125); P(id, A + Math.cos(a) * A * 0.55 + A * 0.05, Math.sin(a - Math.PI / 2) * A * 0.55); } len = A * 2; }
    else if (kind === 'chad') { // the word CHAD in little things, 5 rows tall
      const F = { C: ['111', '100', '100', '100', '111'], H: ['101', '101', '111', '101', '101'], A: ['010', '101', '111', '101', '101'], D: ['110', '101', '101', '101', '110'] }, id = T <= 1 ? food : people, R = r0(id), sp = Math.max(R * 2.4, (hw * 2 - R * 2) / 15);
      'CHAD'.split('').forEach((ch, li) => F[ch].forEach((row, ry) => row.split('').forEach((b, cx) => { if (b === '1') P(id, ry * sp, -hw + R + (li * 4 + cx) * sp); }))); len = 5 * sp; }
    else if (kind === 'conga') { const R = r0(people); for (let i = 0; i < 12; i++) P(people, i * R * 1.6, Math.sin(i * 0.5) * hw * 0.55); len = 12 * R * 1.6; }
    else if (kind === 'picnic') { const R = r0(people); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P(food, R * 3 + Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); } for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P(people, R * 3 + Math.cos(a) * R * 2.4, Math.sin(a) * R * 2.4); } len = R * 6; }
    else if (kind === 'band') { const R = r0(people); for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) P(people, r * R * 2.2, c * R * 2.1); len = 4 * R * 2.2; }
    else if (kind === 'circle') { const R = r0(people), A = Math.min(hw - R, R * 4); P(THINGS.mascot ? 'mascot' : people, A, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P(people, A + Math.cos(a) * A, Math.sin(a) * A); } len = A * 2; }
    else { const R = r0(car); for (let r = 0; r < 4; r++) for (const u of [-hw * 0.55, 0, hw * 0.55]) P(car, r * R * 2.6 + (u > 0 ? R * 0.6 : 0), u); len = 4 * R * 2.6; } // traffic jam: three lanes bumper to bumper
    return len;
  }
  // items laid out in a shape, so the street reads like a designed course: returns how many and how long
  pattern(id, s, hw, R, rr = 0) {
    if (rr) R = rr;
    const sp = Math.max(R * 2.4, 0.9), shapes = ['line', 'zigzag', 'ring', 'arrow', 'diamond', 'heart', 'spiral', 'C', 'rows', 'wave'];
    const kind = this.rnd() < 0.5 ? ['snake', 'slalom', 'wave', 'zigzag'][Math.floor(this.rnd() * 4)] : shapes[Math.floor(this.rnd() * shapes.length)], pts = [], A = Math.min(hw - R, sp * 4);
    if (kind === 'snake') { const W2 = (hw - R) * 0.85; for (let i = 0; i < 22; i++) pts.push([i * sp, Math.sin(i * 0.32) * W2]); } // a long weave from kerb to kerb
    if (kind === 'slalom') { const W2 = (hw - R) * 0.8; for (let g2 = 0; g2 < 4; g2++) for (let i = 0; i < 5; i++) pts.push([(g2 * 6 + i) * sp, (g2 % 2 ? 1 : -1) * W2 * (1 - Math.abs(i - 2) * 0.25)]); } // lane to lane
    if (kind === 'snake' || kind === 'slalom') { /* built above */ } else if (kind === 'line') { const u = (this.rnd() * 2 - 1) * (hw - R) * 0.6; for (let i = 0; i < 14; i++) pts.push([i * sp, u]); }
    else if (kind === 'zigzag') for (let i = 0; i < 16; i++) pts.push([i * sp, ((i % 4 < 2 ? i % 2 : 1 - (i % 2)) * 2 - 1) * A * 0.7]);
    else if (kind === 'wave') for (let i = 0; i < 20; i++) pts.push([i * sp, Math.sin(i * 0.55) * A * 0.8]);
    else if (kind === 'ring') { const n = 12; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([A + Math.cos(a) * A, Math.sin(a) * A]); } }
    else if (kind === 'arrow') { for (let i = 0; i < 6; i++) { pts.push([i * sp, -i * sp * 0.7]); if (i) pts.push([i * sp, i * sp * 0.7]); } for (let i = 1; i < 5; i++) pts.push([i * sp * 1.4, 0]); }
    else if (kind === 'diamond') { const n = 4; for (let i = 0; i < n; i++) { const t = i / n; pts.push([t * A, t * A], [t * A, -t * A], [2 * A - t * A, t * A], [2 * A - t * A, -t * A]); } pts.push([2 * A, 0]); }
    else if (kind === 'heart') { for (let i = 0; i < 18; i++) { const t = i / 18 * Math.PI * 2, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); pts.push([(17 - y) * A / 17, x * A / 17]); } }
    else if (kind === 'spiral') for (let i = 0; i < 16; i++) { const a = i * 0.7, rr = A * (0.15 + i / 16 * 0.85); pts.push([A + Math.cos(a) * rr, Math.sin(a) * rr]); }
    else if (kind === 'C') for (let i = 0; i < 13; i++) { const a = Math.PI * 0.25 + i / 12 * Math.PI * 1.5; pts.push([A + Math.cos(a) * A, Math.sin(a) * A]); }
    else for (let r = 0; r < 6; r++) for (let c = -2; c <= 2; c++) pts.push([r * sp * 1.3, c * Math.min(sp * 1.3, (hw - R) / 2)]);
    // twins: lines, waves and zigzags often come as a mirrored pair, one each side of the road
    if ((kind === 'line' || kind === 'wave' || kind === 'zigzag') && this.rnd() < 0.6) { const m = pts.length; for (let i = 0; i < m; i++) pts.push([pts[i][0], kind === 'line' ? -pts[i][1] || (hw - R) * 0.5 : -pts[i][1] * 0.999]); }
    let len = 0; const trail = { n: pts.length, got: 0 }; for (const [ds, u] of pts) { const it = this.thing(id, s + ds, Math.max(-hw + R, Math.min(hw - R, u)), 0, rr ? { rr: rr * (0.92 + this.rnd() * 0.16) } : {}); if (it) it.trail = trail; len = Math.max(len, ds); }
    return { n: pts.length, len };
  }
  zoneScatter(a, L, T, mix = null) {
    const W = this.curW, hw = W / 2 - 0.6;
    const loc = this.def.local;
    const pick = (t) => {
      this._scaleTo = 0;
      if (loc && this.rnd() < 0.8) { const c = loc.filter((id) => id !== 'walkstar' && THINGS[id] && THINGS[id].tier === t); if (c.length) return c[Math.floor(this.rnd() * c.length)]; // the city's own things
        // none of the city's own things is this size: blow one up (or shrink it) to fit, like a car-sized sushi
        const any = loc.filter((id) => id !== 'walkstar' && THINGS[id] && !THINGS[id].lm && THINGS[id].cat !== 'building'); if (any.length && t <= 4) { const p = MIX[Math.max(0, Math.min(6, t))], ref = THINGS[p[Math.floor(this.rnd() * p.length)]]; this._scaleTo = ref.r; return any[Math.floor(this.rnd() * any.length)]; } }
      const p = MIX[Math.max(0, Math.min(6, t))]; return p[Math.floor(this.rnd() * p.length)];
    };
    const n = Math.round((10 + L / ((T === 0 ? 1.1 : 2.2) + TIER_R[T] * 0.9)) * 1.15); // fewer things, each worth more: tidy shapes to follow, not litter // tiny things come thicker on the ground
    let placed = 0, s = a + 3;
    while (s < a + L - 2 && placed < n) {
      const roll = this.rnd(), t = mix || (T === 0 ? (roll < 0.9 ? 0 : 1) : roll < 0.5 ? T - 1 : roll < 0.88 ? T : T + 1);
      const id = typeof t === 'string' ? t : pick(t), R = THINGS[id].r, flock = FLOCK[id] || 1;
      // houses, shops and other buildings stand along the edges of the road, not in the middle of it
      const u0 = THINGS[id].cat === 'building' ? (this.rnd() < 0.5 ? -1 : 1) * Math.max(0, hw - R * 0.9) : (this.rnd() * 2 - 1) * Math.max(0, hw - R);
      if (!mix && T <= 4 && this.rnd() < 0.3 && (this._lastSet || -1e9) < s - 30) { this._lastSet = s; const len = this.setPiece(s, hw, T); placed += 10; s += len + 6; continue; }
      if (THINGS[id].cat !== 'building' && R < hw * 0.3 && this.rnd() < 0.97) { // a shape made of one thing: lines, rings, arrows, hearts... not just random
        // sizes climb smoothly down the street: each shape is sized for the ball Chad should have by this point,
        // a mix of small, medium and big-but-still-gluggable, so there is always something just right
        const fz = Math.max(0, Math.min(1, (s - a) / L)), rb = TIER_R[T] * Math.pow(TIER_R[Math.min(6, T + 1)] / TIER_R[T], fz * 0.7), rr = rb * [0.16, 0.26, 0.38, 0.52, 0.66][Math.floor(this.rnd() * 5)];
        const free = this.def.planet || this.def.wild, used = this.pattern(free ? id : this.least(this.menu(...(T <= 1 ? [0, 1] : [T - 2, T - 1, T]))), s, hw, R, free ? 0 : rr); placed += used.n;
        // now and then a big thing to steer round (too big to glug yet): it shoves Chad aside but never stops him
        if (T <= 3 && this.rnd() < 0.35) { const bid = pick(Math.min(6, T + 2)), side = this.rnd() < 0.5 ? -1 : 1, br = rb * (1.5 + this.rnd() * 0.8);
          if (THINGS[bid] && THINGS[bid].cat !== 'building') this.thing(bid, s + used.len + Math.max(3, br * 2), side * Math.max(0, hw - br) * this.rnd(), 0, { rr: br, wall: true }); } s += used.len + Math.max(3, R * 4); continue; } // clear road between shapes so each one reads
      const count = 1 + Math.floor(this.rnd() * flock);
      for (let j = 0; j < count && placed < n; j++) {
        const u = THINGS[id].cat === 'building' ? u0 : Math.max(-hw + R * 0.9, Math.min(hw - R * 0.9, u0 + (this.rnd() - 0.5) * R * 3.2 * Math.min(3, count)));
        this.thing(id, s + (this.rnd() - 0.5) * R * 2.2, u); placed++;
      }
      s += Math.max(1.4, R * (1.2 + this.rnd() * 1.6)) + L / n * 0.7;
    }
    // the sky over the district: flocks of gulls from the first big streets on, then balloons, helicopters, airliners and blimps,
    // each hanging about as high as the top of a ball that has grown into this district
    if (!mix && T >= 2) {
      const R = TIER_R[T], fly = (id, y, k = 1) => { const it = this.thing(id, a + 6 + this.rnd() * (L - 12), (this.rnd() * 2 - 1) * hw * 0.8, y, { air: true, sky: true }); it.r *= k; it.mesh.scale.multiplyScalar(k); it.mv = { w: 0.5 + this.rnd() * 0.6, ph: this.rnd() * 6, amp: Math.min(hw * 0.3, 2 + R) }; return it; };
      for (let f = 0; f < 2; f++) { const big = Math.max(1, R * 0.35) * (0.8 + this.rnd() * 0.8), s0 = a + 8 + this.rnd() * (L - 16), u0 = (this.rnd() * 2 - 1) * hw * 0.6;
        for (let j = 0; j < 5; j++) { const it = this.thing('seagull', s0 + j * big * 1.4, u0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * big * 1.3, R * (1.25 + this.rnd() * 0.35), { air: true, sky: true }); it.r *= big; it.mesh.scale.multiplyScalar(big); } }
      if (T >= 4) fly(this.rnd() < 0.5 ? 'balloon' : 'heli', R * 1.2, T >= 6 ? 2.2 : T === 5 ? 1.4 : 0.8);
      if (T >= 5) { fly('plane', R * 1.25, T >= 6 ? 1.25 : 0.7); fly('blimp', R * 1.4, T >= 6 ? 1.2 : 0.7); }
      if (T >= 6) fly('plane', R * 1.5, 1.5);
    }
    // crumbs: plenty of smaller things sprinkled all over the district, so there is always something to grab
    // (the random crumb sprinkle is gone: it made the street look like litter. Small stuff now comes in shapes only.)
    // Hollywood: the Walk of Fame stars run along both sidewalks, where they really are
    if (false) {
      const m = Math.round(n * 0.9);
      for (let j = 0; j < m; j++) {
        const t = Math.max(0, T - 1 - (T >= 2 && this.rnd() < 0.45 ? 1 : 0)), id = pick(t), R = THINGS[id].r;
        if (THINGS[id].cat === 'building') continue;
        const k = 1 + (FLOCK[id] && this.rnd() < 0.5 ? 1 + Math.floor(this.rnd() * 2) : 0), s0 = a + 3 + this.rnd() * (L - 6), u0 = (this.rnd() * 2 - 1) * Math.max(0, hw - R);
        for (let i = 0; i < k; i++) this.thing(id, s0 + (this.rnd() - 0.5) * R * 4, Math.max(-hw + R, Math.min(hw - R, u0 + (this.rnd() - 0.5) * R * 4)));
      }
    }
    this._scaleTo = 0;
  }
  c_zone(arg = '0') {
    const T = Math.max(0, Math.min(6, parseInt(arg, 10) || 0));
    if (T >= 2 && T > (this.tier || 0) && !this.def.gauntlet) this.sizeGate(TIER_R[this.tier || 0] * 2 * 0.85); // the size the last district was built for, less a little
    this.tierLog.push([this.s, T]);
    if (zoneW(T) !== this.curW) this.widen(T);
    this.tier = T;
    const L = zoneLen(T), a = this.extend(L);
    this.drop(a, L, -L * 0.07); // gently downhill all the way
    this.zoneScatter(a, L, T);
    this.gemPattern(a, L); if (L > 90) this.gemPattern(a + L / 2, L / 2);
    this.curbs(a, L);
  }
  // crowd:id  a parade of one kind of thing filling the street (a flock of pigeons, a crowd, a traffic jam)
  // gemrush: a street paved with crystals (the Gem Frenzy mini game)
  c_gemrush() {
    const T = this.tier || 0, L = zoneLen(T), a = this.extend(L);
    this.drop(a, L, -L * 0.05);
    for (let i = 0; i < 5; i++) this.gemPattern(a + 2 + i * (L - 4) / 5, (L - 4) / 5);
    this.zoneScatter(a, L, T, Math.max(0, T - 1));
    this.curbs(a, L);
  }
  // goldhunt: big gold crystals tucked about a street of small things (the Gold Hunt mini game)
  c_goldhunt() {
    const T = this.tier || 0, L = zoneLen(T), a = this.extend(L), hw = this.curW / 2 - 1;
    this.drop(a, L, -L * 0.05);
    this.zoneScatter(a, L, T, Math.max(0, T - 1));
    for (let i = 0; i < 3; i++) this.gem(a + 8 + i * (L - 16) / 2, (this.rnd() * 2 - 1) * hw, this.rnd() < 0.3 ? 2.5 : 0, true);
    this.curbs(a, L);
  }
  c_crowd(id = 'person') {
    if (this.def.local && THINGS[id] && !this.def.local.includes(id)) { const c = this.def.local.filter((l) => THINGS[l].tier === THINGS[id].tier && THINGS[l].cat === THINGS[id].cat); if (c.length) id = c[0]; } // a crowd of the city's own people
    const T = THINGS[id] ? THINGS[id].tier : 2, L = Math.round(20 + 14 * TIER_R[T]), a = this.extend(L), W = this.curW, R = THINGS[id].r;
    const rows = Math.max(3, Math.floor(L / (R * 3.2))), cols = Math.max(2, Math.floor((W - 1) / (R * 3)));
    const own = this.def.planet || this.def.wild, mates = own ? [id] : this.menu(T).filter((x) => THINGS[x].tier === T || (T >= 1 && THINGS[x].tier === T - 1)), mix = [id]; while (!own && mix.length < 5 && mates.length > mix.length) { const m = this.least(mates); if (mix.includes(m)) break; mix.push(m); } // a mixed crowd, a different kind every few rows
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (this.rnd() < 0.62) this.thing(mix[(Math.floor(r / 3) + (c % 2)) % mix.length], a + 3 + r * (L - 6) / rows + (this.rnd() - 0.5) * R, -W / 2 + 0.5 + R + c * (W - 1 - 2 * R) / Math.max(1, cols - 1) + (this.rnd() - 0.5) * R * 0.6, 0, mix.length > 1 ? { rr: R * (0.8 + this.rnd() * 0.4) } : {});
    this.sign(`${THINGS[id].icon}`, a + 2, 0, 2.2 + R * 2.5);
  }
  // traffic:T  vehicles (or animals) that cross the street back and forth
  c_traffic(arg = '3') {
    const T = Math.max(1, Math.min(5, parseInt(arg, 10) || 3)), L = zoneLen(T), a = this.extend(L), W = this.curW;
    const pool = { 1: ['dog', 'cat'], 2: ['scooter', 'cow'], 3: ['car', 'taxi', 'foodtruck'], 4: ['bus', 'firetruck', 'tram'], 5: ['ship', 'ferris'] }[T];
    const n = 4 + Math.floor(this.rnd() * 3);
    for (let k = 0; k < n; k++) {
      const id = pool[k % pool.length], R = THINGS[id].r, amp = Math.max(0.5, W / 2 - R - 0.4);
      this.thing(id, a + 6 + k * (L - 10) / n, 0, 0, { mv: { amp, w: 0.5 + this.rnd() * 0.5, ph: this.rnd() * 6 }, face: Math.PI / 2 });
    }
    this.zoneScatter(a, L, Math.max(0, T - 1), null);
    this.drop(a, L, -L * 0.05);
  }
  // twoway:T  a two-way freeway: cars on the left come AT you (they knock a small Chad back), cars on the right roll the same way, slower
  c_twoway(arg = '3') {
    const T = Math.max(1, Math.min(5, parseInt(arg, 10) || 3)), L = zoneLen(T) + 30, a = this.extend(L), W = this.curW;
    { const m = new THREE.MeshBasicMaterial({ color: 0xffd23f }); for (const x of [-0.25, 0.25]) { const l = new THREE.Mesh(geo.box, m); l.scale.set(0.18, 0.04, L); this.add('decor', a + L / 2, x, { mesh: l, h: 0.04 }); } }
    const pool = (this.def.local || []).filter((id) => THINGS[id] && THINGS[id].cat === 'vehicle'), cars = pool.length ? pool : ['car', 'taxi', 'bus'], n = 7 + Math.floor(this.rnd() * 4);
    for (let k = 0; k < n; k++) {
      const id = k % 4 === 3 ? 'bus' : cars[Math.floor(this.rnd() * cars.length)], R = THINGS[id].r, on = k % 2 === 0, lane = (W / 2 - R - 0.6) * (0.3 + this.rnd() * 0.6);
      this.thing(id, a + 8 + k * (L - 12) / n, on ? -lane : lane, 0, { drv: on ? -(7 + this.rnd() * 5) : 3 + this.rnd() * 3, face: on ? Math.PI : 0 });
    }
    this.sign('⚠ ONCOMING TRAFFIC ⚠', a + 2, -W * 0.25, 3, '#ff6b4a');
    this.drop(a, L, -L * 0.04);
  }
  // fork:L|THE 110  a freeway change: grind the rail on the right side (L or R) or take the wrong exit and go back up the hill
  c_fork(arg = 'L|THE 110') {
    const [sd, name] = arg.split('|'), side = sd === 'R' ? 1 : -1, W = this.curW;
    this.sign(`${side < 0 ? '◂ ' : ''}${name} ✓${side > 0 ? ' ▸' : ''}`, this.s + 4, side * W * 0.25, 4.5, '#5ff07a');
    this.sign(`${side > 0 ? '◂ ' : ''}WRONG EXIT ✗${side < 0 ? ' ▸' : ''}`, this.s + 4, -side * W * 0.25, 4.5, '#ff5d5d');
    this.c_rail();
    const rl = this.items[this.items.length - 1].type === 'rail' ? this.items[this.items.length - 1] : this.items.filter((i) => i.type === 'rail').pop();
    rl.fork = { side, name, back: Math.max(S0 + 20, rl.s - 170) };
  }
  // hill: a steep downhill stretch with a boost at the top
  c_hill() {
    const T = this.tier || 0, L = Math.round(30 + 18 * TIER_R[T]), a = this.extend(L);
    this.drop(a + 3, L - 6, -L * 0.12); // a rolling dip, never a cliff
    this.boostPad(a + 2);
    this.zoneScatter(a + 6, L - 8, T, Math.max(0, T - 1));
  }
  // ramp: a kicker and a canal to jump. The gap grows with the street.
  // A loop-de-loop of light over a straight piece of road: hit the pad at the bottom and Chad rides right round it.
  c_loop() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), R = Math.round(8 + 5.5 * sc), a = this.extend(2 * R + 20), s0 = a + 10 + R, W = this.curW;
    const g = new THREE.Group(), N = 40, seg = TAU_ * R / N * 1.08, rail = Math.max(0.35, R * 0.045), hw = W / 4 + 0.4; // half the street wide: in on the left, out on the right
    // a real loop of road: an asphalt ribbon with a dashed centre line, striped curbs, a steel girder round the outside and two towers holding it up
    // each place builds its loop its own way: [road, frame, stripe A, stripe B, line]
    const LK = loopLook(this.def), glowy = !!this.def.planet, LM = (c) => glowy ? new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.45), flatShading: true }) : new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const road = new THREE.MeshLambertMaterial({ color: LK[0], flatShading: true }), line = new THREE.MeshBasicMaterial({ color: LK[4] }), steel = LM(LK[1]);
    const curb = [LM(LK[2]), LM(LK[3])], th0 = rail * 0.9;
    for (let i = 0; i < N; i++) {
      const th = (i + 0.5) / N * TAU_, cy = Math.cos(th), sy = Math.sin(th), xo = (th / TAU_ - 0.5) * W * 0.5, at = (m, rr) => { m.position.x = xo; m.position.y = R - rr * cy; m.position.z = -rr * sy; m.rotation.x = th; g.add(m); return m; };
      const slab = new THREE.Mesh(geo.box, road); slab.scale.set(hw * 2, th0, seg); at(slab, R + th0 / 2);
      if (i % 2 === 0) { const d = new THREE.Mesh(geo.box, line); d.scale.set(Math.max(0.18, W * 0.025), 0.04, seg * 0.6); at(d, R - 0.03); }
      for (const sd of [-1, 1]) { const b = new THREE.Mesh(geo.box, curb[i % 2]); b.scale.set(rail, rail * 1.6, seg); at(b, R - rail * 0.3).position.x += sd * hw;
        if (i % 2 === 0) { const gd = new THREE.Mesh(geo.box, steel); gd.scale.set(rail * 0.8, rail * 1.4, seg * 2.1); at(gd, R + th0 + rail * 0.9).position.x += sd * (hw - rail); } }
      if (i % 4 === 0) { const rib = new THREE.Mesh(geo.box, steel); rib.scale.set(hw * 2 + rail, rail * 0.9, rail * 0.9); at(rib, R + th0 + rail * 0.9); }
    }
    for (const sd of [-1, 1]) { const x = sd * (W / 2 + rail * 1.6), tw = new THREE.Mesh(geo.box, steel); tw.scale.set(rail * 1.6, R * 2 + rail * 3, rail * 1.6); tw.position.set(x, R + rail * 1.5, 0); g.add(tw);
      for (const zs of [-1, 1]) { const br = new THREE.Mesh(geo.box, steel), len = Math.hypot(R * 0.75, R); br.scale.set(rail, len, rail); br.position.set(x, R / 2, zs * R * 0.375); br.rotation.x = -zs * Math.atan2(R * 0.75, R); g.add(br); }
      const cap = new THREE.Mesh(geo.box, curb[0]); cap.scale.set(rail * 2.4, rail * 1.2, rail * 2.4); cap.position.set(x, R * 2 + rail * 3.4, 0); g.add(cap); }
    { const beam = new THREE.Mesh(geo.box, steel); beam.scale.set(W + rail * 5, rail * 1.2, rail * 1.2); beam.position.set(0, R * 2 + rail * 2.6, 0); g.add(beam); }
    this.add('decor', s0, 0, { mesh: g, h: 0.05 });
    { // the way in (left lane, glowing, with arrows) and the way out (right lane), split by a little barrier under the loop
      const inM = new THREE.MeshBasicMaterial({ color: 0x5ff6ff }), outM = new THREE.MeshBasicMaterial({ color: 0xffd23f }), lane = W / 2 - 0.8;
      for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(geo.box, inM); p.scale.set(lane, 0.05, 1.4); this.add('decor', s0 - 14 + k * 3.2, -W / 4, { mesh: p, h: 0.05 }); }
      for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(geo.box, outM); p.scale.set(lane, 0.05, 1.4); this.add('decor', s0 + R * 0.4 + 3 + k * 3.2, W / 4, { mesh: p, h: 0.05 }); }
      const bar = new THREE.Mesh(geo.box, new THREE.MeshLambertMaterial({ color: 0xff3e4e })); bar.scale.set(0.5, 0.7, R * 1.6); this.add('decor', s0, 0, { mesh: bar, h: 0.35 });
      this.sign('LOOP IN ➜', s0 - 16, -W / 4, 2.4 + W * 0.04, '#5ff6ff'); }
    this.add('loop', s0, 0, { R });
    // gems right round the inside of the loop, and a prize at the very top
    for (let i = 1; i < 10; i++) { const th = i / 10 * TAU_, in_ = R - sc * 1.1; this.gem(s0 + in_ * Math.sin(th), 0, R - in_ * Math.cos(th), i === 5); }
    const pool = MIX[Math.max(0, T - 1)]; this.thing(pool[Math.floor(this.rnd() * pool.length)], s0, 0, 2 * R - sc * 2.2, { air: true });
    this.sign('LOOP!', a + 3, 0, 3 + sc, '#5ff6ff');
    // a lost Gluglet waits at the very edge of the road just past the loop: steer out to it to rescue it
    if (save.gardenOpen) { const side = this.rnd() < 0.5 ? -1 : 1, m = makePet({ hue: Math.floor(this.rnd() * 6), zoom: 4, hop: 6, chomp: 2, heart: 8 }); m.scale.multiplyScalar(0.9 * sc);
      const beam = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: 0xff8fd0, transparent: true, opacity: 0.35 })); beam.scale.set(0.5, 30, 0.5); beam.position.y = 15; m.add(beam);
      this.add('lost', s0 + R + 6, side * Math.max(0, W / 2 - 0.5 - sc * 0.5), { mesh: m, h: 0, r: sc * 0.6 }); }
  }
  // A feast: one long weaving row of the same thing, for a growth spurt that pulls you along a line.
  c_feast() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), pool = MIX[Math.max(0, T - 1)], id = pool[Math.floor(this.rnd() * pool.length)], n = 16, gap = 3 + sc * 1.6, a = this.extend(n * gap + 14);
    for (let k = 0; k < n; k++) this.thing(id, a + 8 + k * gap, Math.sin(k * 0.55) * this.curW * 0.24, 0);
    this.sign('FEAST!', a + 1, 0, 3 + sc, '#8fe03a');
  }
  // Laser gates: three blinking beams, each across one side of the road. Go round them, or time the blink.
  c_lasers() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), W = this.curW, gap = 16 + sc * 5, a = this.extend(gap * 3 + 14), w = W * 0.5;
    for (let k = 0; k < 3; k++) { const side = k % 2 ? 1 : -1, g = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: 0xff2e4e, transparent: true, opacity: 0.85 }), dark = new THREE.MeshLambertMaterial({ color: 0x33334a, flatShading: true });
      const beam = new THREE.Mesh(geo.cyl, red); beam.rotation.z = Math.PI / 2; beam.scale.set(0.22 * sc, w, 0.22 * sc); beam.position.y = 0.8 * sc; g.add(beam);
      for (const e of [-1, 1]) { const post = new THREE.Mesh(geo.cyl, dark); post.scale.set(0.3 * sc, 1.6 * sc, 0.3 * sc); post.position.set(e * w / 2, 0.8 * sc, 0); g.add(post); }
      this.add('laser', a + 10 + k * gap, side * W * 0.25, { mesh: g, beam, w, h: 0, r: sc, period: 2.2, phase: k * 0.7 });
      this.gem(a + 10 + k * gap, -side * W * 0.25, 0.4, false); }
    this.sign('LASERS!', a + 1, 0, 3 + sc, '#ff2e4e');
  }
  // A choice: two capsules side by side, and taking one pops the other. Both are good; they are just different.
  c_choice() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T] * 0.8), a = this.extend(44), W = this.curW, pair = 'c' + Math.round(a), flip = this.rnd() < 0.5 ? 1 : -1, other = this.rnd() < 0.5;
    this.capsule('grow', '⬆️', 0x8fe03a, a + 30, flip * W * 0.25, sc).pair = pair;
    this.capsule(other ? 'x2' : 'magnet', other ? '✖️2' : '🧲', other ? 0xff6fc3 : 0xff3e3e, a + 30, -flip * W * 0.25, sc).pair = pair;
    this.sign('PICK ONE!', a + 4, 0, 3 + sc, '#ffd23f');
  }
  // A power capsule in the road with a line of gems leading to it: swallow it for a magnet or double gems.
  capsule(kind, icon, color, s, u, sc) {
    const g = new THREE.Group(), sp = textSprite(icon, { size: 96 }); sp.scale.multiplyScalar(1.2 * sc); sp.position.y = 0.2 * sc; g.add(sp);
    const ball = new THREE.Mesh(geo.sphere, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })); ball.scale.setScalar(0.95 * sc); g.add(ball);
    return this.add('pickup', s, u, { mesh: g, h: 1.1 * sc, r: 0.95 * sc, kind });
  }
  c_power() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T] * 0.8), a = this.extend(46), u = (Math.floor(this.rnd() * 3) - 1) * this.curW * 0.25, x2 = this.rnd() < 0.5;
    for (let k = 0; k < 5; k++) this.gem(a + 6 + k * 4, u, 0.8 * sc);
    this.capsule(x2 ? 'x2' : 'magnet', x2 ? '✖️2' : '🧲', x2 ? 0xff6fc3 : 0xff3e3e, a + 28, u, sc);
  }
  // A rocket capsule: swallow it and Chad blasts into the sky for a long flight through three weaving lines of gems.
  c_rocket() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), D = Math.round(260 + 90 * sc), H = 9 + 6 * sc, a = this.extend(D + 50), s0 = a + 16, W = this.curW;
    for (let k = 0; k < 4; k++) this.gem(a + 3 + k * 3, 0, 0.8 * sc);
    this.capsule('rocket', '🚀', 0x5ff6ff, s0, 0, sc).rocket = { D, H };
    for (let d = 24, k = 0; d < D - 16; d += 6, k++) { const u = d / D, lane = Math.round(Math.sin(k * 0.35) * 1.2) * W * 0.24; this.gem(s0 + d, lane, railH(u, H) + sc * 0.6, k % 10 === 9); }
    const pool = MIX[Math.max(0, T - 1)]; for (let d = 50; d < D - 30; d += 44) this.thing(pool[Math.floor(this.rnd() * pool.length)], s0 + d, (this.rnd() - 0.5) * W * 0.5, railH(d / D, H) + sc * 0.2, { air: true });
    this.sign('ROCKET!', a + 2, 0, 3 + sc, '#5ff6ff');
  }
  // A long open stretch where something enormous rolls after Chad: stay ahead of it to the end for a prize.
  c_chase() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), D = Math.round(230 + 60 * sc), a = this.extend(D + 20);
    this.add('chase', a + 8, 0, { D });
    for (let d = 20, k = 0; d < D; d += 9, k++) this.gem(a + d, Math.sin(k * 0.7) * this.curW * 0.28, 0.8 * sc, k % 9 === 8);
    this.sign('RUN!', a + 2, 0, 3 + sc, '#ff3e6e');
  }
  // A glowing grind rail high over the street: a pad pops Chad up onto it and he slides its whole length, sparks flying.
  c_rail(arg) {
    const kind = arg || ['wave', 'coaster', 'stairs', 'twister'][(this.index + (this.railN = (this.railN || 0) + 1)) % 4], WW = this.curW, rh = (u) => railP(kind, u, H), rx = (u) => railX(kind, u, WW);
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), D = Math.round((90 + 46 * sc) * (kind === 'wave' ? 1 : 1.35)), H = 4 + 3.4 * sc, a = this.extend(D + 28), s0 = a + 10;
    { const pad = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xffd23f })); pad.scale.set(this.curW - 1, 0.05, 1.6); this.add('decor', s0 - 2, 0, { mesh: pad, h: 0.05 }); }
    // two smooth round grind rails: a shiny tube on each side with bright end caps, held up by slim posts on round feet
    const off = this.curW * 0.2, step = 2.2, w = Math.max(0.5, sc * 0.3), mA = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x6a4a00 }), mB = new THREE.MeshLambertMaterial({ color: 0xff6fc3, emissive: 0x5a1040 }),
      post = new THREE.MeshLambertMaterial({ color: 0xc8d0e0, emissive: 0x202630 }), foot = new THREE.MeshLambertMaterial({ color: 0x6a7080 });
    for (let d = 0, i = 0; d < D; d += step, i++) { const h0 = rh(d / D), h1 = rh(Math.min(D, d + step) / D), dh = h1 - h0, x0 = rx(d / D), x1 = rx(Math.min(D, d + step) / D), len = Math.hypot(step, dh, x1 - x0), ang = Math.atan2(dh, step), yaw = Math.atan2(x1 - x0, step);
      for (const sd of [-1, 1]) {
        const g = new THREE.Group(); g.rotation.y = yaw; const t = new THREE.Mesh(geo.cyl, sd > 0 ? mA : mB); t.scale.set(w * 0.5, len * 1.02, w * 0.5); t.rotation.x = ang - Math.PI / 2; g.add(t); const j = new THREE.Mesh(CLOUD_GEO, sd > 0 ? mA : mB); j.scale.setScalar(w * 0.5); j.position.set(0, -dh / 2, step / 2); g.add(j);
        if (i % 3 === 0) { const ring = new THREE.Mesh(geo.cyl, post); ring.scale.set(w * 0.56, w * 0.35, w * 0.56); ring.rotation.x = ang - Math.PI / 2; g.add(ring); }
        this.add('decor', s0 + d + step / 2, sd * off + (x0 + x1) / 2, { mesh: g, h: Math.max(0.1, (h0 + h1) / 2 - w * 0.5) });
        if (i % 5 === 2 && h0 > 0.8) { const c = new THREE.Mesh(geo.cyl, post); c.scale.set(w * 0.18, h0, w * 0.18); this.add('decor', s0 + d, sd * off + x0, { mesh: c, h: h0 / 2 - w * 0.6 });
          const f = new THREE.Mesh(geo.cyl, foot); f.scale.set(w * 0.55, 0.12, w * 0.55); this.add('decor', s0 + d, sd * off + x0, { mesh: f, h: 0.06 }); }
      } }
    this.add('rail', s0, 0, { D, H, off, kind, W: WW });
    if (kind === 'stairs') { /* the flight of steps the rail runs down */ const sm = new THREE.MeshLambertMaterial({ color: 0xcfd6e4 }), n = 7; for (let k = 0; k < n; k++) { const u0 = 0.14 + 0.86 * k / n, hh = H * 1.8 * (1 - (k + 1) / n) ; if (hh < 0.3) continue; const st = new THREE.Mesh(geo.box, sm); st.scale.set(off * 1.5, hh, D * 0.86 / n); this.add('decor', s0 + D * (u0 + 0.43 / n), 0, { mesh: st, h: hh / 2 - 0.6 }); } }
    const pool = MIX[Math.max(0, T - 1)];
    for (let d = 10, k = 0; d < D - 8; d += 7, k++) { const u = d / D, h = rh(u);
      const side = (Math.floor(k / 4) % 2 ? 1 : -1) * off; // the goodies swap rails every few metres, so you hop across to follow them
      if (k % 4 === 3) this.thing(pool[Math.floor(this.rnd() * pool.length)], s0 + d, -side + rx(u), h + sc * 0.5, { air: true }); else this.gem(s0 + d, side + rx(u), h + sc * 0.9, k % 8 === 5); }
    this.sign({ wave: 'GRIND! ◂ HOP ▸', coaster: '🎢 COASTER RAIL! 🎢', stairs: '🪜 STAIR RAIL! 🪜', twister: '🌀 TWISTER RAIL! 🌀' }[kind], a + 2, 0, 3 + sc, '#ffd23f');
  }
  // A launch ramp that throws Chad high over the street in one long arc, with a trail of things to grab in the air.
  c_skyjump() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), D = Math.round(80 + 46 * sc), H = 10 + 8 * sc, a = this.extend(D + 34), top = a + 14, RH = 2.4 * sc;
    this.range(a + 4, top, (k, s) => { this.y[k] = RH * Math.pow(Math.max(0, Math.min(1, (s - a - 4) / 10)), 1.5); this.rail[k] = true; });
    { const pad = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xff3e6e })); pad.scale.set(this.curW - 1, 0.05, 1.6); this.add('decor', a + 5, 0, { mesh: pad, h: 0.05 }); }
    this.add('skyjump', top - 0.4, 0, { D, H, RH, T: 2.7 });
    const pool = MIX[Math.max(0, T - 1)], n = 9;
    for (let k = 0; k < n; k++) { const u = (k + 1) / (n + 1), s = top + u * D, h = RH * (1 - u) + H * 4 * u * (1 - u) + sc * 0.6;
      if (k % 2) this.thing(pool[Math.floor(this.rnd() * pool.length)], s, (this.rnd() - 0.5) * this.curW * 0.3, h, { air: true }); else this.gem(s, 0, h + sc * 0.4, k === 4); }
    this.sign('SKY JUMP! TAP IN THE AIR = TRICKS', a + 1, 0, 3 + sc, '#ff3e6e');
  }
  // ------------------------------------------------------------------ SPACE GIMMICKS: every planet has its own
  // a thing from this planet's own crowd, sized to glug at this point of the street
  spaceThing(s, u, h, k = 0.45) { const loc = (this.def.local || ['spacerock']).filter((x) => THINGS[x]); const id = loc[Math.floor(this.rnd() * loc.length)] || 'spacerock';
    return this.thing(id, s, u, h, { air: h > 0.5, rr: TIER_R[this.tier || 0] * k * (0.8 + this.rnd() * 0.4) }); }
  // launch pads in a chain, lane to lane: hit one and it flings you through the air to the next.
  // geyser (Venus: only while it erupts), devil (Mars: a dust tornado), crater (the Moon), mushroom (Uranus), flare (Mercury), cloud (Jupiter)
  c_pads(style = 'crater') {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), n = 4, gap = Math.round(56 + 26 * sc), a = this.extend(n * gap + 30), W = Math.max(0, this.curW / 2 - 2.6 * sc) * 0.7;
    const lane = [-1, 1, 0, -1, 1], NAME = { geyser: 'LAVA GEYSERS! HIT ONE WHILE IT BLOWS', devil: 'DUST DEVILS! RIDE THE TWISTERS', crater: 'MOON BOUNCE!', mushroom: 'SPACE SHROOMS! BOUNCE!', flare: 'SOLAR FLARES! LAUNCH!', cloud: 'STORM CLOUDS! BOUNCE!' };
    const COL = { geyser: 0xff5a1f, devil: 0xd9a066, crater: 0xcfd3dc, mushroom: 0xa06bff, flare: 0xffd23f, cloud: 0xffffff }[style] || 0xff3e6e;
    for (let i = 0; i < n; i++) {
      const s0 = a + 14 + i * gap, u0 = lane[i] * W, u1 = lane[i + 1] * W, H = 9 + 6 * sc, D = gap - 6;
      const g = new THREE.Group(), w = 3.2 * sc;
      if (style === 'devil') { for (let j = 0; j < 7; j++) { const tor = new THREE.Mesh(new THREE.TorusGeometry(w * (0.35 + j * 0.16), w * 0.09, 6, 18), new THREE.MeshLambertMaterial({ color: j % 2 ? 0xe8b878 : 0xc8925a, transparent: true, opacity: 0.75 })); tor.rotation.x = Math.PI / 2; tor.position.y = j * w * 0.55 + 0.3; tor.position.x = Math.sin(j) * 0.3; g.add(tor); } }
      else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.55, w * 0.7, w * 0.45, 18), new THREE.MeshLambertMaterial({ color: style === 'geyser' ? 0x3a2a26 : style === 'mushroom' ? 0xf2e6d0 : 0x6a6c76 })); base.position.y = w * 0.22; g.add(base);
        const top = new THREE.Mesh(style === 'mushroom' ? new THREE.SphereGeometry(w * 0.75, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.CylinderGeometry(w * 0.5, w * 0.5, w * 0.12, 18), new THREE.MeshBasicMaterial({ color: COL })); top.position.y = w * 0.46; g.add(top);
        if (style === 'mushroom') for (let j = 0; j < 5; j++) { const dot = new THREE.Mesh(new THREE.SphereGeometry(w * 0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); const an = j / 5 * 6.28; dot.position.set(Math.cos(an) * w * 0.45, w * 0.82, Math.sin(an) * w * 0.45); g.add(dot); }
        if (style === 'geyser' || style === 'flare') { const col = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.45, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color: style === 'geyser' ? 0xff7a2a : 0xfff1a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); col.position.y = w * 0.5; g.add(col); g.userData.col = col; g.userData.colH = H * 0.9; }
      }
      this.add('pad', s0, u0, { mesh: g, h: 0, w, style, D, H, T: 1.5 + 0.2 * sc, per: style === 'geyser' ? 2.6 : 0, ph: i * 0.9 });
      // the arc to the next pad is lined with stuff to grab in mid-air
      for (let k = 1; k < 8; k++) { const f = k / 8, ss = s0 + f * D, uu = u0 + (u1 - u0) * f, hh = H * 4 * f * (1 - f) + sc * 0.8; if (k % 2) this.gem(ss, uu, hh, k === 3 || k === 5); else this.spaceThing(ss, uu, hh); }
    }
    this.sign(NAME[style] || 'BOUNCE!', a + 2, 0, 3 + sc, '#' + COL.toString(16).padStart(6, '0'));
  }
  // rings standing on the road, lane to lane: roll through each one for a boost; get them all for a big bonus
  c_rings(style = 'sun') {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), R = Math.max(2.2, TIER_R[Math.min(6, T + 1)] * 1.25), n = 7, gap = Math.round(20 + 10 * sc), a = this.extend(n * gap + 20), W = Math.max(0, this.curW / 2 - R) * 0.8;
    const set = { n, got: 0 }, COL = style === 'star' ? 0xff5ce0 : 0xffb020;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), tor = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.12, 8, 32), new THREE.MeshBasicMaterial({ color: COL })); tor.position.y = R; g.add(tor);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(R * 1.08, R * 0.05, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); glow.position.y = R; g.add(glow);
      this.add('hoop', a + 12 + i * gap, Math.sin(i * 1.3) * W, { mesh: g, h: 0, R, set });
      this.gem(a + 12 + i * gap + gap * 0.5, Math.sin(i * 1.3 + 0.65) * W, 0.3);
    }
    this.sign(style === 'star' ? 'STAR RINGS! ROLL THROUGH THEM ALL' : 'SUN RINGS! ROLL THROUGH THEM ALL', a + 2, 0, 3 + sc, style === 'star' ? '#ff5ce0' : '#ffb020');
  }
  // a giant storm (Jupiter), dark spot (Neptune) or black hole (the Universe) beside the road: it drags you in and things orbit round it
  c_vortex(style = 'storm') {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(110 + 40 * sc), a = this.extend(L), side = this.rnd() < 0.5 ? -1 : 1, u0 = side * this.curW * 0.22, Rr = Math.min(this.curW * 0.42, 9 * sc);
    const g = new THREE.Group(), C = style === 'hole' ? [0x000000, 0xff8a3c, 0xffd23f] : style === 'dark' ? [0x0b1a5a, 0x3a68c8, 0x9ad0ff] : [0x8a2a1a, 0xd0603a, 0xffc08a];
    for (let j = 0; j < 6; j++) { const tor = new THREE.Mesh(new THREE.TorusGeometry(Rr * (1 - j * 0.14), Rr * 0.07, 6, 40), new THREE.MeshBasicMaterial({ color: j % 2 ? C[1] : C[2], transparent: true, opacity: 0.85 })); tor.rotation.x = Math.PI / 2; tor.position.y = 0.4 + j * Rr * 0.12; g.add(tor); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(Rr * 0.28, 20, 14), new THREE.MeshBasicMaterial({ color: C[0] })); core.position.y = Rr * 0.75; g.add(core);
    const v = this.add('vortex', a + L / 2, u0, { mesh: g, h: 0, R: Rr, pull: style === 'hole' ? 1.1 : 0.7, style });
    for (let i = 0; i < 18; i++) { const it = this.spaceThing(a + L / 2, u0, 0.4 + (i % 3) * sc * 0.8, 0.3 + (i % 4) * 0.08); if (it) it.orb = { c: v, a: i / 18 * 6.28 * 2, rr: Rr * (0.55 + (i % 6) * 0.11), w: 0.9 + (i % 3) * 0.25 }; }
    this.sign(style === 'hole' ? 'BLACK HOLE! DON\u2019T GET SUCKED IN' : style === 'dark' ? 'THE DARK SPOT! STUFF IS SPINNING' : 'THE GREAT STORM! STUFF IS SPINNING', a + 2, 0, 3 + sc, '#' + C[2].toString(16).padStart(6, '0'));
  }
  // an asteroid belt: rocks and ice drifting back and forth across the road. Catch them!
  c_drift() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(100 + 30 * sc), a = this.extend(L), W = Math.max(0, this.curW / 2 - sc * 1.2);
    for (let i = 0; i < 22; i++) { const it = this.spaceThing(a + 8 + i * (L - 16) / 22, 0, 0.3 + (i % 3) * sc * 0.4, 0.25 + (i % 4) * 0.1); if (it) { it.mv = { w: 0.6 + (i % 5) * 0.18, ph: i * 1.7, amp: W * 0.85 }; it.spin = true; } }
    this.sign('ASTEROID BELT! CATCH THE DRIFTERS', a + 2, 0, 3 + sc, '#9ad0ff');
  }
  // diamonds raining down out of the sky: they keep falling, you catch them on the way down
  c_rain() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(90 + 30 * sc), a = this.extend(L), W = Math.max(0, this.curW / 2 - 1);
    for (let i = 0; i < 26; i++) { const it = this.gem(a + 6 + i * (L - 12) / 26, (this.rnd() * 2 - 1) * W, 0.3, i % 5 === 0); it.fall = { h0: 12 + 6 * sc, sp: 5 + this.rnd() * 4, ph: this.rnd() * 20 }; }
    this.sign('DIAMOND RAIN! CATCH THEM', a + 2, 0, 3 + sc, '#9ad0ff');
  }
  // a wormhole: roll into the swirl and come out far up the road
  c_portal() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), R = Math.max(2.6, TIER_R[Math.min(6, T + 1)] * 1.4), a = this.extend(150);
    const mk = (col) => { const g = new THREE.Group(); for (let j = 0; j < 4; j++) { const tor = new THREE.Mesh(new THREE.TorusGeometry(R * (1 - j * 0.2), R * 0.1, 8, 36), new THREE.MeshBasicMaterial({ color: j % 2 ? 0xffffff : col })); tor.position.y = R; g.add(tor); } return g; };
    this.add('portal', a + 14, 0, { mesh: mk(0xb46bff), h: 0, R, to: a + 120 });
    this.add('decor', a + 120, 0, { mesh: mk(0x5ff6ff), h: 0 });
    for (let i = 0; i < 6; i++) this.gem(a + 124 + i * 3, 0, 0.4, i === 5);
    this.sign('WORMHOLE! ROLL IN', a + 4, 0, 3 + sc, '#b46bff');
  }
  // a tunnel: the road dives underground into a glowing tube, a line of goodies down the middle, then pops back up into daylight
  c_tunnel() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(90 + 30 * sc), D = 11 + 5 * sc, a = this.extend(L + 50), s0 = a + 20, R = Math.max(this.curW * 0.62, 4 + sc * 2.6);
    this.drop(a + 2, 18, -D); this.drop(s0 + L, 20, D);
    const step = 3, shell = new THREE.MeshLambertMaterial({ color: 0x2a3150, emissive: 0x141a30, side: THREE.DoubleSide }), lite = new THREE.MeshBasicMaterial({ color: 0x5ff6ff }), lite2 = new THREE.MeshBasicMaterial({ color: 0xff6fc3 });
    const grass = new THREE.MeshLambertMaterial({ color: this.def.planet ? 0x8a6a5a : 0x6cc24a, flatShading: true }), hillG = new THREE.CylinderGeometry(R + D * 0.9, R + D * 0.9 + 4, step * 1.04, 14, 1, true, -Math.PI / 2, Math.PI);
    const tube = new THREE.CylinderGeometry(R, R, step * 1.04, 20, 1, true, -Math.PI / 2, Math.PI), ring = new THREE.TorusGeometry(R * 0.98, 0.12 + sc * 0.04, 6, 24, Math.PI);
    for (let d = 0, i = 0; d < L; d += step, i++) {
      const m = new THREE.Mesh(tube, shell); m.rotation.x = -Math.PI / 2; this.add('decor', s0 + d, 0, { mesh: m, h: 0, archHide: true });
      const hill = new THREE.Mesh(hillG, grass); hill.rotation.x = -Math.PI / 2; this.add('decor', s0 + d, 0, { mesh: hill, h: -0.2, archHide: true }); // the ground over the top: you're under the hill
      if (i % 3 === 0) { const g = new THREE.Mesh(ring, (i / 3) % 2 ? lite : lite2); this.add('decor', s0 + d, 0, { mesh: g, h: 0, archHide: true }); }
    }
    for (const e of [s0, s0 + L]) { const mouth = new THREE.Mesh(new THREE.TorusGeometry(R * 1.06, 0.9 + sc * 0.2, 8, 28, Math.PI), new THREE.MeshLambertMaterial({ color: 0x9a948a, flatShading: true })); this.add('decor', e, 0, { mesh: mouth, h: 0, archHide: true });
      const lamp = new THREE.Mesh(new THREE.TorusGeometry(R * 0.96, 0.18 + sc * 0.04, 6, 28, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffd23f })); this.add('decor', e + 0.6, 0, { mesh: lamp, h: 0, archHide: true }); }
    const pool = MIX[Math.max(0, T - 1)], W = Math.max(0, this.curW / 2 - 1.2);
    for (let d = 8, k = 0; d < L - 6; d += 4.5, k++) { const u = Math.sin(k * 0.45) * W; if (k % 3 === 2) this.thing(pool[Math.floor(this.rnd() * pool.length)], s0 + d, u, 0); else this.gem(s0 + d, u, 0.3, k % 9 === 4); }
    this.sign('🚇 TUNNEL! FOLLOW THE LIGHTS', a + 1, 0, 3 + sc, '#5ff6ff');
  }
  // the mega drop: a long climb with boost pads, then the road falls away nearly straight down
  c_megadrop() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), up = 18 + 10 * sc, Lu = Math.round(80 + 30 * sc), Ld = Math.round(26 + 8 * sc), a = this.extend(Lu + Ld + 30);
    this.boostPad(a + 2); this.boostPad(a + Lu * 0.5);
    this.drop(a + 4, Lu, up); this.drop(a + 4 + Lu + 4, Ld, -up);
    const W = Math.max(0, this.curW / 2 - 1.2);
    for (let d = 6, k = 0; d < Lu; d += 5, k++) this.gem(a + 4 + d, Math.sin(k * 0.6) * W * 0.7, 0.3, false);
    for (let d = 0, k = 0; d < Ld + 20; d += 3.5, k++) this.gem(a + 8 + Lu + d, 0, 0.3, k % 5 === 4);
    this.sign('⚠️ MEGA DROP AHEAD ⚠️', a + 1, 0, 3 + sc, '#ff3e4e'); this.sign('HOLD ON!!', a + 4 + Lu - 6, 0, 3 + sc + up, '#ffd23f');
  }
  // stacked freeway decks: climb onto the top deck on its pillars, traffic racing along the deck underneath, then the top deck ends and you drop down onto the lower one
  c_decks() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), H = 9 + 4 * sc, L1 = Math.round(120 + 40 * sc), a = this.extend(L1 + 60), up0 = a + 6, top0 = up0 + 22, top1 = top0 + L1, W = this.curW;
    this.boostPad(a + 2);
    this.drop(up0, 22, H); this.drop(top1, 5, -H); // up the ramp... and off the end
    this.range(top0, top1, (k) => { this.gnd[k] = -H; this.rail[k] = true; });
    (this.sky || (this.sky = [])).push([top0, L1, H]); // the ground stays down under the top deck
    const slab = new THREE.MeshLambertMaterial({ color: 0x5a5e6a }), line = new THREE.MeshBasicMaterial({ color: 0xffd23f }), pil = new THREE.MeshLambertMaterial({ color: 0xc8ccd6 });
    for (let d = 0; d < L1; d += 6) { // the lower deck, down under the top one, with its own yellow lines
      const m = new THREE.Mesh(geo.box, slab); m.scale.set(W + 2, 0.5, 6.1); this.add('decor', top0 + d, 0, { mesh: m, h: -H - 0.25 });
      if ((d / 6) % 2 === 0) { const l = new THREE.Mesh(geo.box, line); l.scale.set(0.25, 0.05, 3); this.add('decor', top0 + d, 0, { mesh: l, h: -H + 0.02 }); }
      if ((d / 6) % 3 === 0) for (const sd of [-1, 1]) { const c = new THREE.Mesh(geo.cyl, pil); c.scale.set(0.5 + sc * 0.1, H, 0.5 + sc * 0.1); this.add('decor', top0 + d, sd * (W / 2 - 0.4), { mesh: c, h: -H / 2 - 0.3 }); }
    }
    { const ids = ['car', 'taxi', 'bus', 'policecar'].filter((x) => THINGS[x]), n = 5, sp = L1 / n;
      for (let q = 0; q < n; q++) { const g = new THREE.Group(), show = { mesh: g, h: -H, kind: 'traffic', ph: q * 1.7, kids: [] };
        for (let k = 0; k < 2; k++) { const id = ids[(q + k) % ids.length], m = makeThing(id); m.scale.setScalar(THINGS[id].r * 1.2); m.position.x = (k ? 1 : -1) * W * 0.22; m.userData.run = { off: k * sp * 0.5, sp: 9 + k * 4, car: true, span: sp }; g.add(m); show.kids.push(m); }
        this.add('show', top0 + sp * (q + 0.5), 0, show); } }
    const pool = MIX[Math.max(0, T - 1)], hw = Math.max(0, W / 2 - 1.2);
    for (let d = 8, k = 0; d < L1 - 6; d += 5, k++) { const u = Math.sin(k * 0.5) * hw; if (k % 4 === 3) this.thing(pool[Math.floor(this.rnd() * pool.length)], top0 + d, u, 0); else this.gem(top0 + d, u, 0.3, k % 10 === 5); }
    for (let k = 0; k < 6; k++) this.gem(top1 + 8 + k * 3, 0, 0.3 + Math.sin(k / 5 * Math.PI) * H * 0.4, k === 5); // a line of gems down the drop
    this.sign('🛣️ UPPER DECK!', a + 1, 0, 3 + sc, '#ffd23f'); this.sign('⬇️ DROP TO THE LOWER DECK! ⬇️', top1 - 10, 0, 3 + sc, '#ff3e4e');
  }
  // floating sky islands: no road, just chunks of ground hanging in space. A launcher at the end of each one flings you over the void to the next
  c_islands() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), n = 5, isl = Math.round(44 + 14 * sc), gap = Math.round(26 + 10 * sc), H = 70 + 20 * sc, total = n * isl + (n - 1) * gap + 30, a = this.extend(total), sm = (t) => t * t * (3 - 2 * t);
    this.range(a, a + total, (k, s) => { const t = s - a; this.gnd[k] = -H * (t < 12 ? sm(t / 12) : t > total - 12 ? sm(Math.max(0, total - t) / 12) : 1); this.rail[k] = false; });
    (this.sky || (this.sky = [])).push([a, total, H]);
    const COLS = [0x7a5cff, 0xff6fc3, 0x5ff6ff, 0xffb020, 0x8aff6a], rock = new THREE.MeshLambertMaterial({ color: 0x6a5a6e, flatShading: true });
    for (let i = 0; i < n; i++) {
      const s0 = a + 15 + i * (isl + gap), s1 = s0 + isl, wv = this.curW;
      // the island's rocky underside, hanging down into space, with crystals growing out of it
      for (let d = 4; d < isl - 2; d += 10) { const c = new THREE.Mesh(new THREE.ConeGeometry(wv * 0.72, 18 + this.rnd() * 16, 7), rock); c.rotation.x = Math.PI; this.add('decor', s0 + d, 0, { mesh: c, h: -2 - (18 + 8) / 2 });
        const cr = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 5), new THREE.MeshBasicMaterial({ color: COLS[(i + d) % COLS.length] })); cr.rotation.z = (this.rnd() < 0.5 ? -1 : 1) * 2.4; this.add('decor', s0 + d, (this.rnd() - 0.5) * wv, { mesh: cr, h: -6 - this.rnd() * 8 }); }
      // goodies on the island in a weaving line, and an arc of gems over the gap
      const hw = Math.max(0, wv / 2 - 1.2);
      for (let d = 6, k = 0; d < isl - 8; d += 5, k++) { const u = Math.sin(k * 0.7 + i) * hw; if (k % 3 === 1) this.spaceThing(s0 + d, u, 0, 0.4); else this.gem(s0 + d, u, 0.3, false); }
      if (i < n - 1) {
        this.range(s1 + 0.5, s1 + gap - 0.5, (k) => { this.solid[k] = false; });
        this.add('skyjump', s1 - 3, 0, { D: gap + 10, H: 7 + 3 * sc, RH: 0, T: 1.0 + gap / 60 });
        const pad = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: COLS[i % COLS.length] })); pad.scale.set(wv - 1, 0.06, 2.4); this.add('decor', s1 - 4, 0, { mesh: pad, h: 0.05 });
        for (let k = 0; k < 7; k++) { const t = (k + 1) / 8; this.gem(s1 + t * (gap + 6), 0, 2 + Math.sin(t * Math.PI) * (7 + 3 * sc), k === 3); }
      }
    }
    this.sign('🏝️ SKY ISLANDS! THE LAUNCHERS FLING YOU ACROSS', a + 2, 0, 3 + sc, '#5ff6ff');
  }
  // a train rolling down the street ahead of you: catch it up and glug it car by car, the engine last
  c_train() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(110 + 30 * sc), a = this.extend(L), ids = ['tram', 'subwaycar', 'bullettrain'].filter((x) => THINGS[x]);
    if (!ids.length) return; const id = ids[Math.min(ids.length - 1, T >= 4 ? 2 : T >= 2 ? 1 : 0)], rr = TIER_R[Math.max(0, T - 1)] * 0.9, side = this.rnd() < 0.5 ? -1 : 1, u = side * Math.max(0, this.curW / 2 - rr * 1.2) * 0.5;
    for (let i = 0; i < 6; i++) { const it = this.thing(id, a + 20 + i * rr * 3.2, u, 0, { rr: rr * (i === 5 ? 1.15 : 1) }); it.drv = 7 + sc * 2.5; }
    for (let d = 10; d < L - 6; d += 5) this.gem(a + d, -u, 0.3, false);
    this.sign('🚆 CATCH THE TRAIN!', a + 1, 0, 3 + sc, '#ffd23f');
  }
  // Saturn: ride ON the rings. The ground falls away, the road becomes a striped ring band curving round a giant Saturn, ice and rock drifting across it
  c_ringride() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(zoneLen(T) * 1.5), H = Math.round(Math.max(40, this.curW * 4)), a = this.extend(L + 24), sm = (t) => t * t * (3 - 2 * t), dir = this.rnd() < 0.5 ? -1 : 1;
    this.range(a, a + L + 24, (k, s) => { const t = s - a; this.gnd[k] = -H * (t < 12 ? sm(t / 12) : t > L + 12 ? sm(Math.max(0, L + 24 - t) / 12) : 1); this.rail[k] = true; });
    this.turn(a + 10, L, dir * 1.9); // one long sweep round the planet
    const C = [0xe8d3a0, 0xc9a66b, 0xf2e6c8, 0xa8845a, 0xdcc08c];
    for (let d = 0, i = 0; d < L + 20; d += 4, i++) for (const sd of [-1, 1]) { // the ring itself, spreading out either side of the road in bands
      const band = new THREE.Mesh(geo.box, new THREE.MeshLambertMaterial({ color: C[(i + (sd > 0 ? 2 : 0)) % C.length], emissive: 0x1a1408 })); band.scale.set(14 + sc * 6, 0.6, 4.1); this.add('decor', a + 2 + d, sd * (this.curW / 2 + 7 + sc * 3), { mesh: band, h: -0.6 }); }
    { const g = new THREE.Group(), R = 60 + sc * 10, planet = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshLambertMaterial({ color: 0xe8c98a, emissive: 0x3a2a10 }));
      for (let j = 0; j < 5; j++) { const st = new THREE.Mesh(new THREE.TorusGeometry(R * (0.98 - j * 0.04), R * 0.035, 6, 48), new THREE.MeshLambertMaterial({ color: j % 2 ? 0xc9955a : 0xf0dcae })); st.rotation.x = Math.PI / 2; st.position.y = (j - 2) * R * 0.28; st.scale.setScalar(Math.cos(((j - 2) * 0.28)) ); g.add(st); }
      g.add(planet); this.add('decor', a + L * 0.5, -dir * (R + this.curW * 3 + 40), { mesh: g, h: -H * 0.5, scenery: false }); }
    const W = Math.max(0, this.curW / 2 - sc * 1.2), loc = ['ringrock', 'icecrystal', 'spacerock'].filter((x) => THINGS[x]);
    for (let i = 0; i < 26; i++) { const it = this.thing(loc[i % loc.length], a + 14 + i * (L - 20) / 26, 0, 0.2 + (i % 3) * sc * 0.3, { rr: TIER_R[T] * (0.3 + (i % 4) * 0.08), air: true }); if (it) { it.mv = { w: 0.5 + (i % 5) * 0.15, ph: i * 1.3, amp: W * 0.9 }; it.spin = true; } }
    { const hw = this.curW / 2 - 0.5 - this.gemSize(); this.gemTrail(a + 16, L - 10, 18, (t) => [Math.sin(t * Math.PI * 4) * hw, 0]); }
    this.sign('🪐 RIDE THE RINGS OF SATURN 🪐', a + 2, 0, 3 + sc, '#f0dcae');
    (this.sky || (this.sky = [])).push([a, L + 24, H]);
  }
  // ------------------------------------------------------------------ SIDE SHOWS: things going on beside the road as you roll by,
  // each picked from this town's own theme: whales leaping out at sea, a herd running alongside, a parade of locals, fireworks, spotlights, a volcano, balloons
  sideShows() {
    const d = this.def, loc = (d.local || []).filter((x) => THINGS[x]), cat = (x) => THINGS[x].cat, place = d.place || '';
    const people = loc.filter((x) => cat(x) === 'person'), beasts = loc.filter((x) => cat(x) === 'critter' && THINGS[x].r >= 0.6 && !['whale', 'dolphin', 'turtle', 'fish', 'shark', 'manta'].includes(x));
    const sea = !!(d.beach ?? (this.world && this.world.beach)) || loc.some((x) => ['surfer', 'turtle', 'sealion', 'surfboard'].includes(x));
    const kinds = [];
    if (d.planet) kinds.push('ufo', 'comet', 'ufo');
    else {
      if (sea) kinds.push('whales', 'whales');
      if (beasts.length) kinds.push('herd', 'herd');
      if (people.length) kinds.push('parade');
      if (/Vegas|New York|Sydney|Rio|Paris|Tokyo|Dubai|Moscow|Mexico|Miami|Beijing|Seoul/.test(place)) kinds.push('fireworks', 'fireworks');
      if (/Los Angeles|Vegas|New York/.test(place)) kinds.push('spotlights');
      if (/Hawaii|Honolulu/.test(place)) kinds.push('volcano');
      if (loc.includes('lantern')) kinds.push('lanterns');
      kinds.push('balloons');
    }
    const W = (s) => this.at(s).w || this.curW;
    for (let s = 70, i = 0; s < this.s - 60; s += 110 + this.rnd() * 70, i++) {
      if ((this.sky || []).some(([a, L]) => s > a - 20 && s < a + L + 20)) continue; // not beside a sky road: nothing to see down there
      const kind = kinds[i % kinds.length], w = W(s); let side = i % 2 ? 1 : -1;
      if (kind === 'whales' && sea) side = 1; else if (sea && side > 0 && kind !== 'fireworks' && kind !== 'balloons') side = -1;
      const g = new THREE.Group(), u = side * (kind === 'whales' ? w / 2 + 34 + w * 1.4 : w / 2 + 14 + this.rnd() * 10);
      const show = { mesh: g, h: 0, kind, ph: this.rnd() * 10, kids: [] }, add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); show.kids.push(m); return m; };
      const thing = (id, r) => { const m = makeThing(id); m.scale.setScalar(r); return m; };
      if (kind === 'whales') { const ids = ['whale', 'dolphin', 'dolphin'].filter((x) => THINGS[x]); for (let k = 0; k < 3; k++) { const id = ids[k % ids.length], m = add(thing(id, id === 'whale' ? 6 : 2.6), (k - 1) * 9, -4, (k - 1) * 6); m.userData.jump = { ph: k * 1.7, H: id === 'whale' ? 14 : 9 }; } }
      else if (kind === 'herd') { const id = beasts[i % beasts.length]; for (let k = 0; k < 7; k++) add(thing(id, THINGS[id].r * 1.1), (k % 3 - 1) * 3, 0, 0).userData.run = { off: k * 7, sp: 9 + (k % 3) }; }
      else if (kind === 'parade') { for (let k = 0; k < 10; k++) { const id = people[(k + i) % people.length]; add(thing(id, THINGS[id].r * 1.05), (k % 2) * 2 - 1, 0, 0).userData.run = { off: k * 3.2, sp: 3.2, march: true }; } }
      else if (kind === 'spotlights') { for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: [0xfff1a0, 0x9ad0ff, 0xff9ad0][k], transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); c.geometry.translate(0, -20, 0); c.rotation.x = Math.PI; const pivot = new THREE.Group(); pivot.add(c); add(pivot, (k - 1) * 7, 0.5, 0).userData.sweep = k * 1.3; } }
      else if (kind === 'volcano') { const v = new THREE.Mesh(new THREE.ConeGeometry(26, 34, 10), new THREE.MeshLambertMaterial({ color: 0x5a4038, flatShading: true })); add(v, 0, 17, 0); const lava = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 3, 10), new THREE.MeshBasicMaterial({ color: 0xff5a1f })); add(lava, 0, 33, 0); show.top = 36; show.fire = [0xff5a1f, 0xffb020, 0xffd23f]; }
      else if (kind === 'balloons' || kind === 'lanterns') { const ids = kind === 'lanterns' ? ['lantern'] : ['balloon']; for (let k = 0; k < (kind === 'lanterns' ? 9 : 3); k++) { const m = add(thing(ids[0], kind === 'lanterns' ? 1.4 : 2.4), (k % 3 - 1) * 8, 6 + k * 4, (k - 1) * 5); m.userData.rise = { y0: m.position.y, ph: k * 2.1, sp: kind === 'lanterns' ? 2.2 : 0.9 }; } }
      else if (kind === 'fireworks') { show.top = 26; show.fire = [0xff3e6e, 0xffd23f, 0x5ff6ff, 0x8aff6a, 0xc58aff]; const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 2, 8), new THREE.MeshLambertMaterial({ color: 0x3a3a4a })); add(tube, 0, 1, 0); }
      else if (kind === 'ufo' || kind === 'comet') { if (kind === 'ufo' && THINGS.ufo) { for (let k = 0; k < 2; k++) add(thing('ufo', 3 + k), 0, 14 + k * 8, 0).userData.orbit = { R: 10 + k * 6, ph: k * 3, sp: 1.2 - k * 0.4 }; }
        else { const c = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfe8ff })); const tail = new THREE.Mesh(new THREE.ConeGeometry(2, 22, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x9ad0ff, transparent: true, opacity: 0.45, depthWrite: false })); tail.rotation.z = Math.PI / 2; tail.position.x = 12; c.add(tail); add(c, 0, 40, 0).userData.comet = { ph: i * 1.3 }; } }
      this.add('show', s, u, show);
    }
  }
  // space is never empty: giant planets, moons with rings, and floating rock islands with crystals hang in the sky all along a planet level
  spaceBackdrop() {
    const COLS = [0x7a5cff, 0xff6fc3, 0x5ff6ff, 0xffb020, 0x8aff6a, 0xff5a3c, 0x9ad0ff];
    for (let s = 60, i = 0; s < this.s - 40; s += 90 + this.rnd() * 70, i++) {
      const sd = i % 2 ? 1 : -1, far = this.curW / 2 + 60 + this.rnd() * 90, col = COLS[Math.floor(this.rnd() * COLS.length)];
      if (i % 3 === 2) { // a floating rock island with crystals and a little waterfall of light
        const g = new THREE.Group(), R = 10 + this.rnd() * 12, rock = new THREE.Mesh(new THREE.ConeGeometry(R, R * 1.6, 7), new THREE.MeshLambertMaterial({ color: 0x6a5a6e, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -R * 0.8; g.add(rock);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.95, 1.6, 7), new THREE.MeshLambertMaterial({ color: col, flatShading: true })); g.add(top);
        for (let j = 0; j < 4; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(R * 0.12, R * (0.6 + this.rnd() * 0.6), 5), new THREE.MeshBasicMaterial({ color: COLS[(j + i) % COLS.length] })); c.position.set((this.rnd() - 0.5) * R, R * 0.4, (this.rnd() - 0.5) * R); g.add(c); }
        this.add('decor', s, sd * far, { mesh: g, h: 18 + this.rnd() * 40, spin: true });
      } else { // a planet or moon, some with rings
        const g = new THREE.Group(), R = 14 + this.rnd() * 30, p = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18), new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.25) })); g.add(p);
        if (this.rnd() < 0.55) { const r = new THREE.Mesh(new THREE.TorusGeometry(R * 1.6, R * 0.1, 6, 48), new THREE.MeshBasicMaterial({ color: COLS[(i + 3) % COLS.length] })); r.rotation.x = Math.PI / 2 - 0.4; g.add(r); }
        this.add('decor', s, sd * (far + R), { mesh: g, h: 25 + this.rnd() * 60 });
      }
    }
  }
  // the sky tower ramp: a road on stilts that climbs higher than the skyscrapers, a lookout deck in the clouds, then one giant slide back to the street
  c_skytower() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), up = Math.round(46 + 22 * sc), Lu = Math.round(up / 0.3), Lt = Math.round(44 + 10 * sc), Ld = Math.round(up * 0.55), tot = Lu + Lt + Ld, a = this.extend(tot + 40), sm = (t) => t * t * (3 - 2 * t);
    this.boostPad(a + 2); this.boostPad(a + 4 + Lu * 0.3); this.boostPad(a + 4 + Lu * 0.62);
    this.drop(a + 4, Lu, up); this.drop(a + 4 + Lu + Lt, Ld, -up);
    const hAt = (s) => { const t = s - a - 4; return t <= 0 ? 0 : t < Lu ? up * sm(t / Lu) : t < Lu + Lt ? up : up * (1 - sm(Math.min(1, (t - Lu - Lt) / Ld))); };
    this.range(a, a + tot + 12, (k, s) => { const H = hAt(s); if (H > 1.5) { this.gnd[k] = -H; this.rail[k] = true; } });
    (this.sky || (this.sky = [])).push([a + 10, tot - 6, up]);
    const hw = Math.max(0, this.curW / 2 - 1.2), top0 = a + 4 + Lu, pool = MIX[Math.max(0, T - 1)];
    for (let d = 8, k = 0; d < Lu - 4; d += 6, k++) this.gem(a + 4 + d, Math.sin(k * 0.55) * hw * 0.7, 0.3, k % 8 === 7);
    for (let d = 4, k = 0; d < Lt - 4; d += 4.5, k++) { const u = Math.sin(k * 0.8) * hw; if (k % 3 === 2) this.thing(pool[Math.floor(this.rnd() * pool.length)], top0 + d, -u, 0); else this.gem(top0 + d, u, 0.3, k % 6 === 3); }
    for (let d = 0, k = 0; d < Ld + 24; d += 4, k++) this.gem(top0 + Lt + 4 + d, 0, 0.3, k % 5 === 4);
    /* two striped beacon masts and a banner arch on the lookout deck, so you can see the top from the street */
    { const red = new THREE.MeshLambertMaterial({ color: 0xff3e4e }), wht = new THREE.MeshLambertMaterial({ color: 0xffffff }), glow = new THREE.MeshBasicMaterial({ color: 0xffd23f }), mh = 7 + 3 * sc;
      for (const s of [top0 + 3, top0 + Lt - 3]) { for (const sd of [-1, 1]) { for (let q = 0; q < 5; q++) { const m = new THREE.Mesh(geo.box, q % 2 ? wht : red); m.scale.set(0.5 + sc * 0.1, mh / 5, 0.5 + sc * 0.1); this.add('decor', s, sd * (this.curW / 2 + 0.2), { mesh: m, h: mh / 5 * (q + 0.5) }); }
          const l = new THREE.Mesh(geo.box, glow); l.scale.setScalar(0.7 + sc * 0.15); this.add('decor', s, sd * (this.curW / 2 + 0.2), { mesh: l, h: mh + 0.4 }); }
        const bar = new THREE.Mesh(geo.box, red); bar.scale.set(this.curW + 1.4, 0.7 + sc * 0.1, 0.5); this.add('decor', s, 0, { mesh: bar, h: mh - 0.6 }); } }
    this.sign('🏙️ SKY TOWER RAMP 🏙️', a + 1, 0, 3 + sc, '#ffd23f'); this.sign('☁️ ABOVE THE SKYSCRAPERS! ☁️', top0 + 6, 0, 3 + sc, '#ffffff'); this.sign('⚠️ GIANT SLIDE! HOLD ON! ⚠️', top0 + Lt - 8, 0, 3 + sc, '#ff3e4e');
  }
  // the long bridge: a dead-straight suspension bridge way up over the water, twice as long as a district, with red towers and stepped cables
  /* space only: a glowing rainbow runway high above the planet, with star gates, mega pads and a long gem trail */
  c_rainbow() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), W = this.curW, H = Math.round(Math.max(30, W * 1.6 + 18)), L = Math.round(zoneLen(T) * 2.1), a = this.extend(L + 24), sm = (t) => t * t * (3 - 2 * t);
    this.range(a, a + L + 24, (k, s) => { const t = s - a; this.gnd[k] = -H * (t < 12 ? sm(t / 12) : t > L + 12 ? sm(Math.max(0, L + 24 - t) / 12) : 1); this.rail[k] = true; });
    this.drop(a, L + 24, -(L + 24) * 0.04);
    const COLS = [0xff3e5e, 0xff9a3c, 0xffe45c, 0x4fe36a, 0x3cc8ff, 0x5a6cff, 0xb45cff];
    if (!CityLevel.rainbowMat) { const c = document.createElement('canvas'); c.width = 224; c.height = 32; const x = c.getContext('2d'); COLS.forEach((col, i) => { x.fillStyle = '#' + col.toString(16).padStart(6, '0'); x.fillRect(i * 32, 0, 32, 32); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(i * 32, 0, 32, 3); }); const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace; CityLevel.rainbowMat = new THREE.MeshBasicMaterial({ map: tx }); }
    for (let s = a + 2; s < a + L + 22; s += 4) { const m = new THREE.Mesh(geo.box, CityLevel.rainbowMat); m.scale.set(W - 0.3, 0.06, 4.04); this.add('decor', s + 2, 0, { mesh: m, h: 0.03 }); }
    /* square star gates in rainbow order, and blocky stars floating off both sides */
    const box = (col, sx, sy, sz, s, u, h) => { const o = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: col })); o.scale.set(sx, sy, sz); this.add('decor', s, u, { mesh: o, h }); return o; };
    for (let s = a + 20, i = 0; s < a + L + 6; s += Math.max(26, L / 9), i++) { const col = COLS[i % 7], gh = 7 + sc * 2.5, t = 0.5 + sc * 0.12; for (const sd of [-1, 1]) box(col, t, gh, t, s, sd * (W / 2 + t), gh / 2); box(col, W + t * 4, t, t, s, 0, gh); box(0xffffff, t * 2.2, t * 2.2, t * 0.6, s, 0, gh + t * 1.6).rotation.z = Math.PI / 4; }
    for (let i = 0; i < 46; i++) { const s = a + 6 + this.rnd() * (L + 10), sd = this.rnd() < 0.5 ? -1 : 1, k = 0.5 + this.rnd() * 1.4 * sc; box(i % 3 ? 0xfff6c0 : COLS[i % 7], k, k, k * 0.4, s, sd * (W / 2 + 4 + this.rnd() * 26), -6 + this.rnd() * 26).rotation.z = Math.PI / 4; }
    this.megaPad(a + 8); this.boostPad(a + 14 + L * 0.33); this.megaPad(a + 14 + L * 0.66);
    { const hw = W / 2 - 0.5 - this.gemSize(), n = Math.min(34, Math.max(12, Math.floor(L / Math.max(3, this.gemSize() * 5)))); this.gemTrail(a + 16, L - 8, n, (t) => [Math.sin(t * Math.PI * 6) * hw, 0]); this.gem(a + 16 + (L - 8) / 2, 0, 0, true); }
    this.zoneScatter(a + 10, L, T);
    this.sign('🌈 THE RAINBOW RUNWAY 🌈', a + 2, 0, 2.8 + W * 0.08, '#ffffff');
    (this.sky || (this.sky = [])).push([a, L + 24, H]);
  }
  c_longbridge() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), H = Math.round(Math.max(24, this.curW * 1.4 + 14)), L = Math.round(zoneLen(T) * 1.9), a = this.extend(L + 24), sm = (t) => t * t * (3 - 2 * t), W = this.curW;
    this.range(a, a + L + 24, (k, s) => { const t = s - a; this.gnd[k] = -H * (t < 12 ? sm(t / 12) : t > L + 12 ? sm(Math.max(0, L + 24 - t) / 12) : 1); this.rail[k] = true; });
    this.drop(a, L + 24, -(L + 24) * 0.03);
    this.boostPad(a + 6); this.boostPad(a + 12 + L * 0.5);
    this.zoneScatter(a + 4, L + 16, T);
    { const hw = W / 2 - 0.5 - this.gemSize(), n = Math.min(26, Math.max(10, Math.floor(L / Math.max(3, this.gemSize() * 6)))); this.gemTrail(a + 16, L - 8, n, (t) => [Math.sin(t * Math.PI * 4) * hw, 0]); this.gem(a + 16 + (L - 8) / 2, 0, 0, true); }
    const red = new THREE.MeshLambertMaterial({ color: 0xd9412f }), dark = new THREE.MeshLambertMaterial({ color: 0xb23324 }), cab = new THREE.MeshLambertMaterial({ color: 0xf2e9d8 });
    const TH = 16 + 7 * sc, tw = 1.1 + sc * 0.25, towers = [0.2, 0.5, 0.8].map((f) => a + 12 + L * f), box = (m, sx, sy, sz, s, u, h) => { const o = new THREE.Mesh(geo.box, m); o.scale.set(sx, sy, sz); this.add('decor', s, u, { mesh: o, h }); };
    for (const s of towers) { for (const sd of [-1, 1]) { box(red, tw, TH + 3, tw, s, sd * (W / 2 + tw * 0.7), (TH - 3) / 2); box(dark, tw * 1.3, 0.8, tw * 1.3, s, sd * (W / 2 + tw * 0.7), TH + 0.4); }
      for (const f of [0.45, 0.72, 0.97]) box(red, W + tw * 2.4, 1.0 + sc * 0.15, tw * 0.8, s, 0, TH * f); }
    /* the main cables hang between the towers as stepped blocks, with a thin hanger under every step */
    { const pts = [a + 2, ...towers, a + L + 22], step = Math.max(2.4, 1.6 + sc * 0.5);
      for (let i = 0; i < pts.length - 1; i++) { const s0 = pts[i], s1 = pts[i + 1], endL = i === 0, endR = i === pts.length - 2;
        for (let s = s0 + step / 2; s < s1; s += step) { const t = (s - s0) / (s1 - s0), sag = endL ? t * t : endR ? (1 - t) * (1 - t) : 1 - 4 * t * (1 - t), h = 1.4 + (TH - 1.6) * sag;
          for (const sd of [-1, 1]) { box(cab, 0.45 + sc * 0.08, 0.45 + sc * 0.08, step * 1.02, s, sd * (W / 2 + tw * 0.7), h); if (Math.round((s - s0) / step) % 2 === 0 && h > 2) box(cab, 0.14, h - 0.4, 0.14, s, sd * (W / 2 + tw * 0.7), h / 2); } } } }
    this.sign('🌉 THE LONG BRIDGE 🌉', a + 2, 0, 2.8 + W * 0.08, '#ffffff');
    (this.sky || (this.sky = [])).push([a, L + 24, H]);
  }
  c_ramp() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T] * 0.9), gap = Math.round(6 + 3 * sc), a0 = this.extend(14 + 12 + gap + 6), a = a0 + 12; // 12 m of extra run-up so the ramp can be long and shallow
    this.range(a0 + 2, a + 2, (k, s) => { const u = (s - a0 - 2) / 12; this.y[k] = 0.35 * sc * u * u; this.rail[k] = true; });
    this.range(a + 2, a + 9, (k, s) => { const u = Math.max(0, (s - a - 2) / 7); this.y[k] = 0.35 * sc + 1.0 * sc * u; this.rail[k] = true; }); // a long, low kicker: never a wall
    this.range(a + 9.5, a + 9 + gap, (k) => { this.solid[k] = false; this.y[k] = 0; this.rail[k] = false; });
    this.add('jump', a + 8.6, 0, { boost: sc });
    const pad = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xffd23f })); pad.scale.set(this.curW - 1, 0.04, 1.2);
    this.add('decor', a + 3, 0, { mesh: pad, h: 0.05 });
    // things in the air over the canal, worth the jump
    const T0 = Math.max(0, T - 1), pool = MIX[T0];
    for (let k = 0; k < 4; k++) this.thing(pool[Math.floor(this.rnd() * pool.length)], a + 10 + k * gap / 4, (k - 1.5) * this.curW * 0.12, 2.2 * sc - k * 0.25 * sc, { air: true });
    { const n = 7; for (let k = 0; k < n; k++) { const t = k / (n - 1); this.gem(a + 6 + t * (gap + 6), 0, Math.sin(t * Math.PI) * 3.4 * sc, k === (n >> 1)); } }
    this.water(a + 9.5, gap);
  }
  // skyway: the land falls away and the street becomes a bridge high over the city, winding left and right
  // a giant out-of-this-world hill: a long climb way up into the sky, then a long roll back down
  c_bighill() {
    const T = this.tier || 0, sc = Math.max(1, TIER_R[T]), L = Math.round(70 + 34 * sc), up = L * 0.32, a = this.extend(L * 2 + 10);
    this.boostPad(a + 2);
    this.drop(a + 4, L, up);
    this.drop(a + 4 + L, L, -up);
    this.zoneScatter(a + 8, L * 2 - 10, T);
    this.sign('⛰️ HUGE HILL ⛰️', a + 1, 0, 3 + sc, '#ffd23f');
  }
  c_skyway(arg = '') {
    const T = this.tier || 0, H = Math.round(Math.max(18, this.curW * 1.2 + 10) * (arg === 'high' ? 3.2 : 1)), L = zoneLen(T), a = this.extend(L + 24), sm = (t) => t * t * (3 - 2 * t);
    this.range(a, a + L + 24, (k, s) => { const t = s - a; this.gnd[k] = -H * (t < 12 ? sm(t / 12) : t > L + 12 ? sm(Math.max(0, L + 24 - t) / 12) : 1); this.rail[k] = true; });
    this.drop(a, L + 24, -(L + 24) * 0.05);
    const dir = this.rnd() < 0.5 ? -1 : 1;
    this.turn(a + 14, L * 0.35, dir * 0.75);
    this.turn(a + 14 + L * 0.45, L * 0.35, -dir * 0.75);
    this.zoneScatter(a + 4, L + 16, T);
    { const d = this.rnd() < 0.5 ? -1 : 1, hw = this.curW / 2 - 0.5 - this.gemSize(), n = Math.min(16, Math.max(6, Math.floor(L / Math.max(3, this.gemSize() * 6)))); this.gemTrail(a + 16, L - 8, n, (t) => [d * hw * (t < 0.5 ? 1 : -1), 0]); this.gem(a + 16 + (L - 8) / 2, 0, 0, true); }
    this.sign(arg === 'high' ? '🚀 SPACE ROAD 🚀' : '☁️ SKY ROAD ☁️', a + 2, 0, 2.6 + this.curW * 0.08, '#ffffff');
    (this.sky || (this.sky = [])).push([a, L + 24, H]);
  }
  // spiral: the street runs off a cliff edge and corkscrews all the way down to the ground (small districts only)
  c_spiral(arg = 'L') {
    const T = this.tier || 0;
    if (T > 3) { this.c_turn((arg[0] || 'L') + '180'); return; }
    const dir = arg[0] === 'R' ? -1 : 1, len = Math.round(Math.max(80, Math.PI * 2 * (this.curW / 2 + 9)));
    const H = Math.round(Math.max(18, this.curW * 1.6 + TIER_R[T] * 4 + 10)), a = this.extend(12 + len + 10), sm = (t) => t * t * (3 - 2 * t);
    // ground world height stays put while the road spirals down to it
    this.range(a, a + len + 22, (k, s) => { const t = s - a; this.gnd[k] = t < 12 ? -H * sm(t / 12) : t < 12 + len ? -H * (1 - sm((t - 12) / len)) : 0; this.rail[k] = true; });
    this.turn(a + 12, len, dir * Math.PI * 2);
    this.drop(a + 12, len, -H);
    this.zoneScatter(a + 14, len - 4, T, Math.max(0, T - 1));
    { const hw = this.curW / 2 - 0.8 - this.gemSize(); this.gemTrail(a + 16, len - 8, Math.min(18, Math.floor(len / 6)), () => [dir * hw, 0]); }
    this.sign('🌀 CORKSCREW! 🌀', a + 2, 0, 2.6 + this.curW * 0.08, '#ffffff');
    (this.sky || (this.sky = [])).push([a, len + 22, H]);
  }
  // ------------------------------------------------------------ size gates: a striped barrier across the street with "2 m+" on it.
  // Big enough and the orb smashes straight through with a boost; too small and it still breaks, but it hurts.
  sizeGate(need) {
    const a = this.extend(6), W = this.curW, h = Math.max(1, need * 0.55), g = new THREE.Group();
    const red = new THREE.MeshLambertMaterial({ color: 0xff4f5e }), white = new THREE.MeshLambertMaterial({ color: 0xffffff }), post = new THREE.MeshLambertMaterial({ color: 0xffd23f });
    const n = Math.max(4, Math.round(W / Math.max(0.6, h * 0.5)));
    for (let k = 0; k < n; k++) { const b = new THREE.Mesh(geo.box, k % 2 ? white : red); b.scale.set(W / n, h * 0.32, h * 0.12); b.position.set(-W / 2 + (k + 0.5) * W / n, h * 0.8, 0); g.add(b); }
    for (const x of [-W / 2, W / 2]) { const p = new THREE.Mesh(geo.box, post); p.scale.set(h * 0.16, h * 1.1, h * 0.16); p.position.set(x, h * 0.55, 0); g.add(p); }
    const label = need < 10 ? `${need.toFixed(1)} m+` : `${Math.round(need)} m+`;
    this.add('sizegate', a + 3, 0, { mesh: g, h: 0, r: h, need, alive: true });
    this.sign(`🚧 ${label}`, a + 2.5, 0, h * 1.6 + 1.2, '#ffffff');
  }
  // ------------------------------------------------------------ gems
  gemSize() { return Math.max(0.16, TIER_R[this.tier || 0] * 0.42); }
  gem(s, u, h, big = false) {
    const r = this.gemSize() * (big ? 1.7 : 1), m = new THREE.Mesh(GEM_GEO, big ? GEM_MAT[1] : GEM_COLS[Math.floor(s / 45) % GEM_COLS.length]);
    m.scale.set(r * 0.75, r, r * 0.75);
    this.gemTotal = (this.gemTotal || 0) + (big ? 10 : 1);
    return this.add('gem', s, u, { mesh: m, h: h + r * 1.2, r, big, spin: true });
  }
  // a trail of gems from s0 over len metres; f(t) gives [u, h] for t in 0..1
  gemTrail(s0, len, n, f) { for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) : 0, [u, h] = f(t); this.gem(s0 + t * len, u, h); } }
  // a random pattern for a stretch of street
  gemPattern(a, L) {
    const hw = Math.max(0.6, this.curW / 2 - 1 - this.gemSize()), pick = this.rnd(), sp = Math.max(2.2, this.gemSize() * 5), n = Math.max(4, Math.min(12, Math.floor(L * 0.5 / sp)));
    const s0 = a + L * (0.15 + this.rnd() * 0.25), len = n * sp;
    if (pick < 0.3) { const u = (this.rnd() * 2 - 1) * hw; this.gemTrail(s0, len, n, () => [u, 0]); }
    else if (pick < 0.6) { const ph = this.rnd() * 6; this.gemTrail(s0, len, n, (t) => [Math.sin(ph + t * Math.PI * 2) * hw * 0.85, 0]); }
    else if (pick < 0.8) { const d = this.rnd() < 0.5 ? -1 : 1; this.gemTrail(s0, len, n, (t) => [d * hw * (t * 2 - 1) * 0.9, 0]); }
    else { const d = this.rnd() < 0.5 ? -1 : 1; this.gemTrail(s0, len, n, () => [d * hw, 0]); this.gem(s0 + len + sp, d * hw, 0, true); } // along the curb, with a prize at the end
  }
  water(a, len) { this.waterBits = (this.waterBits || []); this.waterBits.push([a, len]); }
  // landmark:id  the end of the level: a plaza with one giant thing to gulp, if the orb has grown enough
  c_landmark(arg = 'house') {
    this.flatNow = true; // the finish plaza and mega jump sit on the level
    const [id, rr] = arg.split('@'), d = rr ? { ...THINGS[id], r: +rr } : THINGS[id], need = d.r / EAT_RATIO; // id@r: a famous sight built to this street's size
    const W = Math.max(this.curW, d.r * 3 + 6);
    if (W !== this.curW) { const from = this.curW, a0 = this.s; this.extend(12); this.range(a0, a0 + 12, (k, s) => { const t = (s - a0) / 12; this.w[k] = from + (W - from) * t * t * (3 - 2 * t); }); this.curW = W; }
    // the landmark stands right on the street: glug it, roll through the finish, and a ramp past the line jumps you into the next world
    const a = this.extend(8 + d.r * 3 + 12 + 34), sL = a + 6 + d.r * 1.5;
    this.finish = sL + d.r * 1.5 + 8;
    if (this.def.rollIn) this.sign(this.def.rollIn.replace('ROLLING ', '').replace('!', ' ➜'), this.finish + 4, 0, 3 + need, '#ffd23f');
    else { this.extend(110); this.sign('🏁 STAGE CLEAR 🏁', this.finish + 34, 0, 3 + need, '#ffd23f'); } // a long flat plaza past the line: Chad rolls to a stop there and celebrates
    const it = this.thing(id, sL, 0, 0, { landmark: true, need, face: 0, rr: rr ? d.r : 0 });
    it.mesh.rotation.y = 0;
    { // the city's own painted landmark, when there is one: same size and spot, so nothing else changes
      const pm = makeLandmark(this.def.lmCity);
      if (pm) { pm.scale.copy(it.mesh.scale); pm.rotation.y = LM_YAW[this.def.lmCity] || 0; it.mesh = pm; it.painted = true; }
    }
    this.landmark = it;
    { // a crowd of onlookers and local things stands round the landmark: the mega jump bowls them all over
      const pool = (this.def.local || []).filter((x) => THINGS[x] && !THINGS[x].sky && THINGS[x].r < need * 0.8), base = MIX[Math.max(0, (this.tier || 0) - 1)], n = 16;
      for (let k = 0; k < n; k++) {
        const a = (k / (n - 1) - 0.5) * Math.PI * 1.5, d = it.r * 1.05 + need * (0.35 + (k % 3) * 0.3), id = pool.length && k % 2 ? pool[k % pool.length] : base[Math.floor(this.rnd() * base.length)];
        if (THINGS[id].cat !== 'building') this.thing(id, sL - Math.cos(a) * d * 0.55, Math.sin(a) * d, 0, { pin: true });
      }
    }
    { // a ribbon across the street at the finish line, snapped as the orb rolls through
      const g = new THREE.Group(), H = Math.max(1.2, need * 1.1), post = new THREE.MeshLambertMaterial({ color: 0xffffff });
      for (const x of [-W / 2 - 0.3, W / 2 + 0.3]) { const p = new THREE.Mesh(geo.box, post); p.scale.set(0.25 + H * 0.06, H * 1.6, 0.25 + H * 0.06); p.position.set(x, H * 0.8, 0); g.add(p); }
      const tape = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xff3e6e })); tape.scale.set(W + 0.6, 0.12 + H * 0.05, 0.05); tape.position.y = H; g.add(tape);
      g.userData.tape = tape;
      this.ribbon = this.add('decor', this.finish, 0, { mesh: g, h: 0, tapeH: H });
    }
    const label = `GLUG IT!  ${need * 2 < 10 ? (need * 2).toFixed(1) : Math.round(need * 2)} m`;
    this.sign(label, a + 2, 0, 2 + d.r * 0.6, '#ffffff');
    const ring = new THREE.Mesh(geo.torus, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55, depthWrite: false }));
    ring.scale.set(d.r * 1.25, d.r * 1.25, 0.12); ring.rotation.x = Math.PI / 2;
    this.add('decor', sL, 0, { mesh: ring, h: 0.1, spin: false, ringOf: it });
  }
  // level: the steep downhill is over, the road runs flat from here (the 10 freeway)
  c_level() { this.levelOut = true; }
  c_key() { const a = this.extend(10), m = makeKey(); const sc = Math.max(1.3, (TIER_R[this.tier || 0]) * 0.9); m.scale.setScalar(sc); this.add('key', a + 5, this.lanes()[Math.floor(this.rnd() * 3)] * 0.7, { mesh: m, h: sc * 0.8, spin: true, r: sc * 0.7 }); }
  // Turns widen their radius to fit the street.
  c_turn(arg = 'L') {
    const dir = arg[0] === 'R' ? -1 : 1, deg = parseInt(arg.slice(1), 10) || 90, ang = deg * Math.PI / 180;
    const len = Math.round(Math.max(15, deg * 0.27, ang * (this.curW / 2 + 6))), a = this.extend(len + 4);
    this.turn(a + 2, len, dir * ang);
    this.drop(a + 2, len, -Math.max(deg / 30, len * 0.08));
    this.sign(dir > 0 ? '◀◀◀' : '▶▶▶', a + 3, dir * (this.curW / 2 + 1.4), 2.2 + this.curW * 0.05);
    this.zoneScatter(a + 3, len - 2, this.tier || 0, Math.max(0, (this.tier || 0) - 1));
    { const hw = this.curW / 2 - 1 - this.gemSize(); this.gemTrail(a + 2, len, Math.max(4, Math.min(10, Math.floor(len / 4))), (t) => [dir * hw * Math.sin(t * Math.PI) * 0.9, 0]); }
    return a;
  }
  c_sbend(arg) { const d = (arg || (this.rnd() < 0.5 ? 'L' : 'R'))[0]; this.c_turn(d + '55'); this.c_turn((d === 'L' ? 'R' : 'L') + '55'); }
  // ------------------------------------------------------------ curb-side dressing
  curbs(a, L) {
    // lamp posts / trees standing just beyond the curb, every so often (scenery, not edible)
    this.dress = this.dress || []; this.dress.push([a, L, this.tier || 0]);
  }
  // ------------------------------------------------------------ meshes
  buildTrackMesh() {
    const pos = [], col = [], idx = [];
    const w = this.world, rc = this.def.road || w.track, road0 = new THREE.Color(rc[0]), road1 = new THREE.Color(rc[1]), curb = new THREE.Color(w.edge), side = new THREE.Color(w.walk || 0xd9d4cc);
    const deck = new THREE.Color(0xcfd4de), grass = new THREE.Color(w.ground2 || 0x7ccf5a), under = new THREE.Color(w.ground2 || 0x7ccf5a).multiplyScalar(0.55), line = new THREE.Color(w.line || 0xffffff);
    if (new THREE.Color(w.fog).getHSL({}).l < 0.3) { grass.multiplyScalar(0.5); under.multiplyScalar(0.6); } /* night: the land is dim, not glowing lime */
    const PL = this.def.planet, NIGHT = !PL && !this.def.wave && new THREE.Color(w.sky ? w.sky[0] : 0xffffff).getHSL({}).l < 0.3, asphalt = PL ? road0.clone() : NIGHT ? new THREE.Color(0x565b8c) : road0.clone().multiplyScalar(0.92), plRock = PL ? new THREE.Color(PL.rock) : null, plGround = PL ? new THREE.Color(PL.ground) : null, paint = new THREE.Color(NIGHT ? 0xa9b4e8 : 0xf4f4f0), kerb = new THREE.Color(0xc9ccd2), kerbHi = curb.clone().lerp(new THREE.Color(0xffffff), 0.15), slabA = side.clone(), slabB = side.clone().multiplyScalar(0.9);
    const fw = !!this.def.highway, conc = new THREE.Color(0xc4c7cc), concHi = new THREE.Color(0xd8dade), shoulder = road0.clone().multiplyScalar(0.72), yel = new THREE.Color(0xffd23f);
    const gpos = [], gcol = [], gidx = []; // the land (grass) goes in its own mesh with a real grass picture; the street keeps a real asphalt picture
    const npos = [], ncol = [], nidx = []; // after dark the paint and the kerbs light up by themselves
    const wpos = [], wcol = [], widx = []; // the sea gets its own moving, sparkling water
    const quad = (a, b, c, d, color) => { const T = color === grass && !PL ? [gpos, gcol, gidx] : (color === SEA || color === SEA2) && !PL ? [wpos, wcol, widx] : NIGHT && (color === line || color === paint || color === kerbHi || color === yel) ? [npos, ncol, nidx] : [pos, col, idx]; const n = T[0].length / 3; for (const p of [a, b, c, d]) { T[0].push(p[0], p[1], p[2]); T[1].push(color.r, color.g, color.b); } T[2].push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const V = (k, x, y) => { const c = Math.cos(this.th[k]), sn = Math.sin(this.th[k]); return [this.px[k] + c * x, y, this.pz[k] - sn * x]; };
    const n = this.i(this.end);
    for (let k = 0; k < n; k++) {
      const solid = this.solid[k] && this.solid[k + 1];
      const y0 = this.y[k] + this.base[k], y1 = this.y[k + 1] + this.base[k + 1];
      const g0 = this.base[k], g1 = this.base[k + 1]; // ground beside the road ignores ramps
      const A = (x, y) => V(k, x, y), B = (x, y) => V(k + 1, x, y);
      const L0 = this.cx[k] - this.w[k] / 2, R0 = this.cx[k] + this.w[k] / 2, L1 = this.cx[k + 1] - this.w[k + 1] / 2, R1 = this.cx[k + 1] + this.w[k + 1] / 2;
      const wk = 2 + this.w[k] * 0.12, wk1 = 2 + this.w[k + 1] * 0.12, far = 26 + this.w[k] * 1.4, far1 = 26 + this.w[k + 1] * 1.4;
      if (solid) {
        // smooth asphalt (one tone, no banding), painted like a real street: solid edge lines, a dashed centre line,
        // extra lane dashes once the street is wide, and a zebra crossing every so often
        if (this.def.wave) { const NS = 10; for (let j = 0; j < NS; j++) { const f0 = j / NS, f1 = (j + 1) / NS, xa = L0 + (R0 - L0) * f0, xb = L0 + (R0 - L0) * f1, xc = L1 + (R1 - L1) * f1, xd = L1 + (R1 - L1) * f0;
          quad(A(xa, y0 + this.bank(k, xa)), A(xb, y0 + this.bank(k, xb)), B(xc, y1 + this.bank(k + 1, xc)), B(xd, y1 + this.bank(k + 1, xd)), j >= NS - 3 ? asphalt.clone().lerp(new THREE.Color(0x7fe0ff), 0.25 * (j - NS + 4)) : asphalt); } }
        else quad(A(L0, y0), A(R0, y0), B(R1, y1), B(L1, y1), asphalt);
        const sK = k * DS, W0 = this.w[k], W1 = this.w[k + 1], lw = 0.1 + W0 * 0.009, lw1 = 0.1 + W1 * 0.009, yl = 0.025;
        const stripe = (x0, x1, h0, h1, c) => quad(A(x0 - h0, y0 + yl), A(x0 + h0, y0 + yl), B(x1 + h1, y1 + yl), B(x1 - h1, y1 + yl), c);
        const m0 = 0.5 + W0 * 0.03, m1 = 0.5 + W1 * 0.03;
        if (PL) { /* a planet: bare ground, no paint */ } else if (this.def.wave) { const fo = Math.floor(sK / 5) % 2 ? FOAM : paint; stripe(L0 + m0, L1 + m1, lw * 3, lw1 * 3, fo); stripe(R0 - m0, R1 - m1, lw * 3, lw1 * 3, fo); } else {
        stripe(L0 + m0, L1 + m1, lw, lw1, paint); stripe(R0 - m0, R1 - m1, lw, lw1, paint);
        const dashLen = 3 + W0 * 0.12, on = Math.floor(sK / dashLen) % 2 === 0;
        if (fw) { // a real freeway: four to six lanes split by white dashes, a solid yellow line by the median
          const n = Math.max(4, Math.min(6, Math.round(W0 / 4.2)));
          stripe(L0 + m0, L1 + m1, lw * 1.3, lw1 * 1.3, yel);
          if (on) for (let j = 1; j < n; j++) stripe(L0 + W0 * j / n, L1 + W1 * j / n, lw, lw1, paint);
        } else if (on) { stripe(this.cx[k], this.cx[k + 1], lw * 1.2, lw1 * 1.2, line);
          if (W0 > 16) for (const f of [-0.25, 0.25]) stripe(this.cx[k] + W0 * f, this.cx[k + 1] + W1 * f, lw, lw1, paint); }
        const zp = 70 + W0 * 2, zs = sK % zp, zl = 2.4 + W0 * 0.08;
        if (!fw && sK > 30 && zs < zl && this.y[k] === 0) { const nb = Math.max(4, Math.round(W0 / (1.1 + W0 * 0.03))), bw = W0 / nb, bw1 = W1 / nb;
          for (let j = 0; j < nb; j += 2) quad(A(L0 + j * bw + bw * 0.15, y0 + yl), A(L0 + (j + 1) * bw - bw * 0.15, y0 + yl), B(L1 + (j + 1) * bw1 - bw1 * 0.15, y1 + yl), B(L1 + j * bw1 + bw1 * 0.15, y1 + yl), paint); }
        } // end of painted lines (a wave has only foam)
        // curbs: a raised lip both sides
        const air = Math.min(this.gnd[k], this.gnd[k + 1]) < -1.5, ch = PL ? 0.2 + Math.abs(Math.sin(k * 0.9)) * 0.35 : this.def.wave ? 0.5 + Math.sin(k * 0.35) * 0.3 : air || fw ? 0.9 + this.w[k] * 0.02 : 0.3 + this.w[k] * 0.01; // freeway: concrete barriers
        if (Math.min(this.gnd[k], this.gnd[k + 1]) < -0.5) { // the bridge deck: an underside and two side faces
          const dt = 1.2 + this.w[k] * 0.03;
          quad(B(L1 - 0.35, y1 - dt), B(R1 + 0.35, y1 - dt), A(R0 + 0.35, y0 - dt), A(L0 - 0.35, y0 - dt), deck);
          quad(A(L0 - 0.35, y0 + ch), A(L0 - 0.35, y0 - dt), B(L1 - 0.35, y1 - dt), B(L1 - 0.35, y1 + ch), deck);
          quad(B(R1 + 0.35, y1 + ch), B(R1 + 0.35, y1 - dt), A(R0 + 0.35, y0 - dt), A(R0 + 0.35, y0 + ch), deck);
        }
        const kc = PL ? plRock : this.def.wave ? FOAM : fw ? (Math.floor((k * DS) / 6) % 2 ? conc : concHi) : Math.floor((k * DS) / 4) % 2 ? kerbHi : kerb; // painted kerb stones: the city's colour, then plain concrete
        quad(A(L0 - 0.35, y0 + ch), A(L0, y0 + ch), B(L1, y1 + ch), B(L1 - 0.35, y1 + ch), kc);
        quad(A(L0, y0), A(L0, y0 + ch), B(L1, y1 + ch), B(L1, y1), kc);
        quad(A(R0, y0 + ch), A(R0 + 0.35, y0 + ch), B(R1 + 0.35, y1 + ch), B(R1, y1 + ch), kc);
        quad(B(R1, y1), B(R1, y1 + ch), A(R0, y0 + ch), A(R0, y0), kc);
      } else {
        // canal water under a gap
        quad(A(L0, g0 - 2.2), A(R0, g0 - 2.2), B(R1, g1 - 2.2), B(L1, g1 - 2.2), new THREE.Color(0x3fa9f5));
      }
      // sidewalks and ground beside the street (scenery: Gob cannot roll there)
      const yy0 = Math.min(y0, g0) + this.gnd[k] + (solid ? 0.3 : 0), yy1 = Math.min(y1, g1) + this.gnd[k + 1] + (solid ? 0.3 : 0);
      if (Math.min(this.gnd[k], this.gnd[k + 1]) > -1.5) {
        const slab = PL ? plGround : this.def.wave ? ((k >> 1) % 2 ? SEA : SEA2) : fw ? shoulder : Math.floor((k * DS) / 2) % 2 ? slabA : slabB; // paving slabs (a freeway gets a plain shoulder)
        quad(A(L0 - 0.35 - wk, yy0), A(L0 - 0.35, yy0), B(L1 - 0.35, yy1), B(L1 - 0.35 - wk1, yy1), slab);
        quad(A(R0 + 0.35, yy0), A(R0 + 0.35 + wk, yy0), B(R1 + 0.35 + wk1, yy1), B(R1 + 0.35, yy1), slab);
      } else { // far below the bridge, the ground runs right in under it
        quad(A(L0 - 0.35 - wk, yy0 - 0.05), A(R0 + 0.35 + wk, yy0 - 0.05), B(R1 + 0.35 + wk1, yy1 - 0.05), B(L1 - 0.35 - wk1, yy1 - 0.05), grass);
      }
      quad(A(L0 - 0.35 - wk - far, yy0 - 0.05), A(L0 - 0.35 - wk, yy0 - 0.05), B(L1 - 0.35 - wk1, yy1 - 0.05), B(L1 - 0.35 - wk1 - far1, yy1 - 0.05), grass);
      if (this.def.beach ?? w.beach) { // the beach side: warm sand, a line of foam, then the sea
        const sb = far * 0.42, sb1 = far1 * 0.42;
        quad(A(R0 + 0.35 + wk, yy0 - 0.05), A(R0 + 0.35 + wk + sb, yy0 - 0.25), B(R1 + 0.35 + wk1 + sb1, yy1 - 0.25), B(R1 + 0.35 + wk1, yy1 - 0.05), SAND);
        quad(A(R0 + 0.35 + wk + sb, yy0 - 0.25), A(R0 + 0.35 + wk + sb + 1.2, yy0 - 0.3), B(R1 + 0.35 + wk1 + sb1 + 1.2, yy1 - 0.3), B(R1 + 0.35 + wk1 + sb1, yy1 - 0.25), FOAM);
        quad(A(R0 + 0.35 + wk + sb + 1.2, yy0 - 0.3), A(R0 + 0.35 + wk + far, yy0 - 0.3), B(R1 + 0.35 + wk1 + far1, yy1 - 0.3), B(R1 + 0.35 + wk1 + sb1 + 1.2, yy1 - 0.3), (k >> 2) % 2 ? SEA : SEA2);
      } else quad(A(R0 + 0.35 + wk, yy0 - 0.05), A(R0 + 0.35 + wk + far, yy0 - 0.05), B(R1 + 0.35 + wk1 + far1, yy1 - 0.05), B(R1 + 0.35 + wk1, yy1 - 0.05), grass);
      // the cliff face at the outer edge, so the world reads as a floating hillside
      quad(B(L1 - 0.35 - wk1 - far1, yy1 - 0.05), B(L1 - 0.35 - wk1 - far1, yy1 - 14), A(L0 - 0.35 - wk - far, yy0 - 14), A(L0 - 0.35 - wk - far, yy0 - 0.05), under);
      quad(A(R0 + 0.35 + wk + far, yy0 - 0.05), A(R0 + 0.35 + wk + far, yy0 - 14), B(R1 + 0.35 + wk1 + far1, yy1 - 14), B(R1 + 0.35 + wk1 + far1, yy1 - 0.05), under);
    }
    const mk = (pos, col, idx, k, map, water, glow) => {
      if (!idx.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const uv = new Float32Array(pos.length / 3 * 2); for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = pos[i] * k; uv[j + 1] = pos[i + 2] * k + pos[i + 1] * k; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, glow ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial(water ? { vertexColors: true, side: THREE.DoubleSide, map: water.map, emissive: 0xffffff, emissiveMap: water.glint } : { vertexColors: true, side: THREE.DoubleSide, map }));
      if (water) m.onBeforeRender = () => { const t = performance.now() / 1000; water.map.offset.set(t * 0.012, t * 0.02); water.glint.offset.set(-t * 0.018, t * 0.031); };
      this.group.add(m);
    };
    mk(pos, col, idx, 0.09, PL && PL.tex ? planetTex(PL.tex) : grainTex());
    mk(gpos, gcol, gidx, 0.22, planetTex('grass004'));
    mk(wpos, wcol, widx, 0.06, null, waterTex());
    mk(npos, ncol, nidx, 0.09, null, null, true);
    for (const [r, c] of [[2.6, 0xff3e6e], [1.8, 0xffffff], [1.0, 0xff3e6e]]) { const ring = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: c })); ring.scale.set(r, 0.02, r); this.put(ring, this.launchRing, 0, 0.03 + (2.6 - r) * 0.01); }
    // finish strip in front of the landmark plaza
    const strip = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xffd23f })); strip.scale.set(this.at(this.finish).w - 0.6, 0.03, 1.4); this.put(strip, this.finish, 0, 0.03);
  }
  buildFinish() {}
  // The launcher: a big slingshot. Two candy-striped posts, a rubber band and a pouch the orb sits in;
  // pulling back stretches the band (the arm is an invisible lever the game already turns).
  buildSpoon() {
    const g = new THREE.Group(), red = mat(0xff3e6e), white = mat(0xffffff), gold = mat(0xffd23f), dark = mat(0x2b1f45), rubber = mat(0xffb000);
    const base = new THREE.Mesh(geo.box, dark); base.scale.set(6.4, 0.4, 2.2); base.position.set(0, 0.2, -1.2); g.add(base);
    const tops = [];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(geo.box, i % 2 ? white : red); seg.scale.set(0.62, 0.7, 0.62); /* square posts: boxes, like everything else */ seg.position.set(sx * (2.5 + i * 0.07), 0.75 + i * 0.7, -1.2); g.add(seg); }
      const knob = new THREE.Mesh(geo.box, gold); knob.scale.setScalar(0.92); knob.position.set(sx * 2.9, 4.85, -1.2); knob.rotation.y = Math.PI / 4; g.add(knob);
      tops.push(new THREE.Vector3(sx * 2.9, 4.45, -1.2));
    }
    const arm = new THREE.Group(); arm.position.set(0, 1.7, 0); g.add(arm);
    const bowlLocal = new THREE.Vector3(0, 0.55, 3.9);
    const pouch = new THREE.Mesh(geo.box, dark); pouch.scale.set(1.7, 0.3, 1.7); pouch.position.set(0, 0.35, 3.9); arm.add(pouch);
    const bands = tops.map(() => { const b = new THREE.Mesh(geo.box, rubber); g.add(b); return b; });
    const v = new THREE.Vector3(), d = new THREE.Vector3(), fw = new THREE.Vector3(0, 0, 1);
    const update = () => {
      v.copy(pouch.position).applyEuler(arm.rotation).add(arm.position);
      bands.forEach((b, i) => { d.copy(v).sub(tops[i]); const len = d.length(); b.position.copy(tops[i]).addScaledVector(d, 0.5); b.quaternion.setFromUnitVectors(fw, d.divideScalar(len || 1)); const th = Math.max(0.1, 0.26 - len * 0.012); b.scale.set(th, th, len); });
    };
    update();
    this.put(g, -18.5, 0, 0);
    this.spoon = { group: g, arm, bowlLocal, update };
  }
  // the daily letter hunt: one big glowing letter in the middle district, a little off the centre line
  addLetter(ch) {
    const zones = this.marks.filter((m) => m.name === 'zone'); if (!zones.length) return;
    const z = zones[Math.floor(zones.length / 2)], s = z.s + 14, p = this.at(s), T = this.tierAt(s), size = Math.max(1.1, TIER_R[T] * 1.5);
    const g = new THREE.Group(), sp = textSprite(ch, { size: 128, color: '#ffd23f' }); sp.scale.multiplyScalar(size * 1.6); g.add(sp);
    const ring = new THREE.Mesh(geo.torus, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75 })); ring.scale.set(size * 0.95, size * 0.95, size * 0.2); g.add(ring);
    const u = (this.index % 2 ? 1 : -1) * p.w * 0.22, it = this.add('letter', s, u, { mesh: g, h: size * 1.3, r: size, ch, spin: true });
    it.x = p.cx + u; it.y = p.y + it.h; g.position.set(it.x, it.y, 0); this.anchor(s).add(g);
  }
  // mystery boxes: a "?" crate in the first and last district, on the other side of the street from the letter
  addBoxes() {
    const zones = this.marks.filter((m) => m.name === 'zone'); if (zones.length < 2) return;
    for (const z of [zones[0], zones[zones.length - 1]]) {
      const s = z.s + 24, p = this.at(s), T = this.tierAt(s), size = Math.max(0.7, TIER_R[T] * 1.0);
      const g = new THREE.Group(), box = new THREE.Mesh(geo.box, new THREE.MeshLambertMaterial({ color: 0x8a5cf0, emissive: 0x3a1c90 })); box.scale.setScalar(size * 1.3); g.add(box);
      const sp = textSprite('?', { size: 128, color: '#ffd23f' }); sp.scale.multiplyScalar(size * 1.1); sp.position.y = size * 1.5; g.add(sp);
      const u = (this.index % 2 ? -1 : 1) * p.w * 0.25, it = this.add('box', s, u, { mesh: g, h: size * 0.9, r: size, spin: true });
      it.x = p.cx + u; it.y = p.y + it.h; g.position.set(it.x, it.y, 0); this.anchor(s).add(g);
    }
  }
  // clear of the street everywhere, measured against the road's own width at each point (it widens and curves back)
  // Hawaii's giant surf: the water curls up into a wave face on one side of the road; Chad can ride up it and back down
  bank(k, x) { if (!this.def.wave) return 0; const u = Math.max(0, (x - this.cx[k]) / (this.w[k] / 2) - 0.1) / 0.9; return u * u * this.w[k] * 0.45; }
  bankAt(s, x) { if (!this.def.wave) return 0; const k = Math.max(0, Math.min(this.cx.length - 1, Math.round((s - S0) / DS))); return this.bank(k, x); }
  clearOfRoad(x, z, pad) { for (let k = 0; k < this.px.length; k += 3) if (Math.hypot(this.px[k] - x, this.pz[k] - z) < this.w[k] / 2 + pad) return false; return true; }
  // thick grass, flowers, ferns and bushes along both verges, like a real painted world: batched copies in 60 m chunks so off-screen chunks are skipped
  groundCover() {
    const d = this.def, w = this.world || {};
    if (d.planet || d.feel === 'desert' || d.feel === 'snow' || w.snow) return;
    const kinds = [['q_grass', 1.0, 1.7, 8], ['q_flowers', 0.9, 1.4, 4], ['q_clover', 0.6, 0.9, 1.5], ['q_fern', 1.3, 2.0, 2], ['q_bush', 1.6, 2.6, 1.2], ['q_shroom', 0.6, 0.9, 0.3]];
    const pool = []; for (const [id, h0, h1, wt] of kinds) { const n = glbCount(id); for (let v = 0; v < n; v++) pool.push({ id, v, h0, h1, wt: wt / n }); }
    if (!pool.length) return;
    const tot = pool.reduce((a, b) => a + b.wt, 0), pick = (r) => { let x = r * tot; for (const q of pool) { x -= q.wt; if (x <= 0) return q; } return pool[0]; };
    const rnd = this.rnd, beach = d.beach ?? w.beach, CH = 60, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), SC = new THREE.Vector3();
    for (let c0 = S0 + 8; c0 < this.end + 20; c0 += CH) {
      const bins = new Map();
      for (let s = c0; s < c0 + CH; s += 1.25) {
        const p = this.at(s); if (p.gnd < -1 || !p.w) continue;
        for (const side of [-1, 1]) {
          if (beach && side > 0) continue; // the sand side stays sand
          const n = 1 + (rnd() < 0.5 ? 1 : 0);
          for (let k = 0; k < n; k++) {
            const q = pick(rnd()), e = glbEntry(q.id, q.v); if (!e) continue;
            const off = p.w / 2 + 2.3 + p.w * 0.12 + Math.pow(rnd(), 1.6) * 11; // thickest right at the verge, thinning out
            this.toWorld(p.cx + side * off, Math.min(p.y, p.b) + p.gnd, s + (rnd() - 0.5) * 0.8, P);
            const h = q.h0 + rnd() * (q.h1 - q.h0), k2 = h / (e.box.max.y || 1);
            Q.setFromAxisAngle(Y, rnd() * Math.PI * 2); SC.set(k2, k2, k2); M.compose(P, Q, SC);
            const key = q.id + ':' + q.v; if (!bins.has(key)) bins.set(key, { e, ms: [] }); bins.get(key).ms.push(M.clone());
          }
        }
      }
      for (const { e, ms } of bins.values()) {
        const im = new THREE.InstancedMesh(e.geo, e.mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere(); im.receiveShadow = true; im.castShadow = false; im.userData.cover = true; this.group.add(im);
      }
    }
  }
  // the sand side: towels, parasols, loungers, sandcastles... all boxes, drawn in a handful of batches
  beachCover() {
    const d = this.def, w = this.world || {}; if (!(d.beach ?? w.beach) || d.planet || d.wave) return;
    const rnd = this.rnd, kit = beachKit(), CH = 120, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
    const tint = [0xff5a6e, 0xffc52e, 0x2fb8ff, 0x4fd18b, 0xff8a3c, 0xb06bff, 0xffffff], tot = kit.reduce((a, b) => a + b.wt, 0);
    for (let c0 = S0 + 6; c0 < this.end + 10; c0 += CH) {
      const bins = kit.map(() => []);
      for (let s = c0; s < c0 + CH;) {
        const p = this.at(s), sc = Math.min(5, 0.9 * Math.pow(sideScale(this.tierAt(s)), 0.75)); s += (1.5 + rnd() * 1.6) * sc;
        if (p.gnd < -1 || !p.w) continue;
        const near = p.w / 2 + 2.6 + p.w * 0.12, off = near + sc + rnd() * Math.max(2, (26 + p.w * 1.4) * 0.36 - sc * 2);
        this.toWorld(p.cx + off, Math.min(p.y, p.b) + p.gnd + 0.1, s, P); if (!this.clearOfRoad(P.x, P.z, 1 + sc)) continue;
        let x = rnd() * tot, k = 0; while (k < kit.length - 1 && (x -= kit[k].wt) > 0) k++;
        Q.setFromAxisAngle(Y, p.th + Math.round(rnd() * 3) * Math.PI / 2 + (rnd() - 0.5) * 0.7); const z = sc * (0.85 + rnd() * 0.35); SC.set(z, z, z);
        bins[k].push([M.compose(P, Q, SC).clone(), tint[Math.floor(rnd() * tint.length)]]);
      }
      bins.forEach((ms, k) => { if (!ms.length) return; const im = new THREE.InstancedMesh(kit[k].geo, kit[k].mat, ms.length); ms.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, C.set(kit[k].plain ? 0xffffff : c)); }); im.computeBoundingSphere(); im.receiveShadow = true; im.userData.cover = true; this.group.add(im); });
    }
  }
  buildDecor() {
    const w = this.world, rnd = this.rnd, base = w.decor || ['block', 'block', 'sakura', 'pine'], kinds = this.def.decor ? (this.def.feel === 'jungle' || this.def.feel === 'desert' ? this.def.decor.concat(base[0]) : base.concat(this.def.decor)) : base;
    // buildings and trees beyond the sidewalks, scaled up with the district so the city keeps looking like a city
    for (let s = S0 + 6; s < this.end + 30; ) {
      const p = this.at(s), T = this.tierAt(s), sc = sideScale(T);
      for (const [side, row] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { // two rows a side: the street is a busy corridor, not a road through empty sand
        if (rnd() < 0.04) continue;
        const beachSide = (this.def.beach ?? w.beach) && side > 0;
        if (row && (beachSide || this.def.planet || rnd() < 0.25)) continue;
        const kk = beachSide ? BEACH_DECOR : this.def.planet ? this.def.planet.decor : this.def.town ? TOWN[Math.min(6, T)] : kinds, kind = kk[Math.floor(rnd() * kk.length)], m = makeDecor(kind, rnd);
        m.scale.multiplyScalar(sc);
        if (kind === 'skyscraper' || kind === 'block' || kind === 'neon' || kind === 'cottage') { // never a building so tall it looks impossible: cap the height for this district
          const hTop = new THREE.Box3().setFromObject(m).max.y, cap = 35 * sc;
          if (hTop > cap) m.scale.multiplyScalar(cap / hTop);
        }
        const far = kind === 'signhill' || kind === 'pyramid'; // big backdrop pieces stand well back from the street
        const fb = new THREE.Box3().setFromObject(m), half = Math.max(fb.max.x - fb.min.x, fb.max.z - fb.min.z) / 2; // its own half-width: wide hills never spill onto the street
        let off = p.w / 2 + 2.6 + p.w * 0.12 + half + (0.8 + rnd() * 4) * sc + (far ? 34 * sc : 0) + row * (14 + rnd() * 8) * sc;
        if (beachSide) off = Math.min(off, p.w / 2 + 2.35 + p.w * 0.12 + (26 + p.w * 1.4) * 0.38); // stay on the sand
        this.toWorld(p.cx + side * off, Math.min(p.y, p.b) + p.gnd + 0.25, s, m.position);
        if (!this.clearOfRoad(m.position.x, m.position.z, 1.5 + half)) continue;
        // a gulpable piece of scenery once the orb can leave the road: sized by its real footprint and height
        m.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
        const r = Math.max(size.x, size.z) * 0.5 * 0.85 + size.y * 0.12;
        m.position.set(0, 0, 0); m.rotation.y = kind === 'signhill' ? side * -0.45 : (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.3; // the sign faces the player rolling in
        this.add('thing', s, side * off, { id: SCENERY_ID[kind] || 'apartment', mesh: m, h: Math.min(0, p.b - p.y) + p.gnd + 0.25, r, alive: true, scenery: true });
      }
      s += (5 + rnd() * 4) * sideScale(this.tierAt(s));
    }
    // a second row further back: a fuller skyline, so the street feels like it runs through a real city
    for (let s = S0 + 12; s < this.end + 30; ) {
      const p = this.at(s), sc = sideScale(this.tierAt(s));
      for (const side of [-1, 1]) {
        if (rnd() < 0.3 || ((this.def.beach ?? w.beach) && side > 0)) continue;
        const kk2 = this.def.planet ? this.def.planet.decor : kinds, kind = kk2[Math.floor(rnd() * kk2.length)]; if (kind === 'signhill' || kind === 'pyramid') continue;
        const m = makeDecor(kind, rnd); m.scale.multiplyScalar(sc * (1.1 + rnd() * 0.5));
        const fb = new THREE.Box3().setFromObject(m), half = Math.max(fb.max.x - fb.min.x, fb.max.z - fb.min.z) / 2, off = p.w / 2 + 2.6 + p.w * 0.12 + half + (18 + rnd() * 14) * sc;
        this.toWorld(p.cx + side * off, Math.min(p.y, p.b) + p.gnd + 0.2, s, m.position);
        if (!this.clearOfRoad(m.position.x, m.position.z, 6 + half)) continue;
        m.position.set(0, 0, 0); m.rotation.y = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.5;
        this.add('decor', s, side * off, { mesh: m, h: Math.min(0, p.b - p.y) + p.gnd + 0.2 });
      }
      s += (5.5 + rnd() * 4.5) * sc;
    }
    if (this.def.highway) this.buildFreeway();
    // sky roads and corkscrews: pillars down to the ground, clouds drifting past at road height
    const pillarMat = mat(0xcfd4de);
    for (const [a, len, H] of this.sky || []) {
      for (let s = a + 8; s < a + len - 4; s += 14 + this.curW * 0.3) {
        const p = this.at(s); if (p.gnd > -6) continue;
        const dt = 1.2 + p.w * 0.03, hh = p.y - dt - (p.b + p.gnd), pw = 1.2 + p.w * 0.05;
        for (const side of [-1, 1]) { const m = new THREE.Mesh(geo.box, pillarMat); m.scale.set(pw, hh, pw); this.add('decor', s, side * (p.w / 2 - pw), { mesh: m, h: -dt - hh / 2 }); }
      }
      for (let j = 0; j < 5; j++) {
        const s = a + rnd() * len, p = this.at(s), g = new THREE.Group(), sc = 1 + p.w / 14, side = rnd() < 0.5 ? -1 : 1;
        g.add(cloudSprite(sc * 14, w.cloud || 0xffffff, rnd() < 0.5));
        this.toWorld(p.cx + side * (p.w * 0.8 + 14 + rnd() * 20) * sc * 0.7, p.y - H * (0.4 + rnd() * 0.45), s, g.position); // below the deck, so they never block the view
        this.group.add(g);
      }
    }
    // a few soft clouds far out
    for (let k = 0; k < 18; k++) {
      const s = S0 + rnd() * (this.end + 60), side = rnd() < 0.5 ? -1 : 1, g = new THREE.Group(), p = this.at(s), sc = Math.max(1, TIER_R[this.tierAt(s)] / 3);
      g.add(cloudSprite(sc * (16 + rnd() * 12), w.cloud || 0xffffff, rnd() < 0.5));
      this.toWorld(p.cx + side * (p.w * 1.5 + 30 + rnd() * 40) * sc, p.b + (14 + rnd() * 20) * sc, s, g.position);
      this.group.add(g);
    }
  }
  // freeway dressing: tall lamp posts on the barriers and big green signs on gantries over every lane
  buildFreeway() {
    const route = (/\b(\d{1,3})\b/.exec(this.def.street || '') || [])[1];
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#0f7a3c'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, 488, 232);
    const arrow = (x) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 34, 120); g.lineTo(x + 14, 120); g.lineTo(x + 14, 200); g.lineTo(x - 14, 200); g.lineTo(x - 14, 120); g.lineTo(x - 34, 120); g.closePath(); g.fill(); };
    if (route) { // a white route shield with the road's number
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(186, 44); g.quadraticCurveTo(256, 30, 326, 44); g.lineTo(334, 150); g.quadraticCurveTo(256, 236, 178, 150); g.closePath(); g.fill();
      g.strokeStyle = '#111'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#111'; g.font = '92px "Lilita One", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(route, 256, 122);
      arrow(90); arrow(422);
    } else { arrow(150); arrow(256); arrow(362); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshBasicMaterial({ map: tex }), steel = mat(0x9aa1ab), lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), plane = new THREE.PlaneGeometry(1, 1);
    let nextSign = S0 + 60;
    for (let s = S0 + 10; s < this.end - 20; ) {
      const p = this.at(s); if (p.gnd < -1 || p.y > 0.5) { s += 8; continue; } // not on flyovers and ramps
      const sc = sideScale(this.tierAt(s)), W = p.w, H = 4 + W * 0.42;
      for (const side of [-1, 1]) { // lamp post with an arm reaching over the road
        const post = new THREE.Group(), pole = new THREE.Mesh(geo.cyl, steel); pole.scale.set(0.12 * sc + W * 0.006, H, 0.12 * sc + W * 0.006); pole.position.y = H / 2; post.add(pole);
        const arm = new THREE.Mesh(geo.box, steel), al = 1.5 + W * 0.08; arm.scale.set(al, 0.1 + W * 0.004, 0.1 + W * 0.004); arm.position.set(-side * al / 2, H, 0); post.add(arm);
        const lamp = new THREE.Mesh(geo.box, lampMat); lamp.scale.set(0.6 + W * 0.02, 0.18 + W * 0.005, 0.32 + W * 0.01); lamp.position.set(-side * al, H - 0.12, 0); post.add(lamp);
        this.add('decor', s, side * (W / 2 + 0.2), { mesh: post, h: 0 });
      }
      if (s >= nextSign) { // a gantry spanning the whole road, signs over the lanes
        const gy = 5 + W * 0.55, gt = new THREE.Group(), th = 0.25 + W * 0.012;
        for (const side of [-1, 1]) { const leg = new THREE.Mesh(geo.box, steel); leg.scale.set(th, gy, th); leg.position.set(side * (W / 2 + 0.6), gy / 2, 0); gt.add(leg); }
        const beam = new THREE.Mesh(geo.box, steel); beam.scale.set(W + 1.6, th, th); beam.position.y = gy; gt.add(beam);
        const sw = Math.min(W * 0.4, 5 + W * 0.25), sh = sw / 2;
        for (const f of W > 14 ? [-0.25, 0.25] : [0]) { const sg = new THREE.Mesh(plane, signMat); sg.scale.set(sw, sh, 1); sg.position.set(W * f, gy + sh * 0.35, th * 0.6 + 0.08); gt.add(sg);
          const back = new THREE.Mesh(geo.box, steel); back.scale.set(sw, sh, 0.05); back.position.set(W * f, gy + sh * 0.35, th * 0.6); gt.add(back); }
        this.add('decor', s, 0, { mesh: gt, h: 0 });
        nextSign = s + 110 + W * 3;
      }
      s += 26 + W * 0.9;
    }
  }
  tierAt(s) { let T = 0; for (const [a, t] of this.tierLog) { if (a > s) break; T = t; } return T; }
  dispose() {
    this.group.traverse((o) => { if (o.userData && o.userData.id) return; if (o.geometry && o.geometry.userData && o.geometry.userData.shared) return; if (o.geometry && !Object.values(geo).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
    this.group.removeFromParent();
  }
}
