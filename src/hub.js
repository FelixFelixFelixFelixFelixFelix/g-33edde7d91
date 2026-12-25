// The home screen is a node map. One layer is the worlds, strung along a path; step into a world and its levels
// are stops along a winding trail. Tap a stop (or swipe up and down) and Chad hops along the path to it; tap it again to go in.
import * as THREE from '../vendor/three.module.min.js';
import { makeHero, setHeroSize, animateHero, addSwallowed, makeThing } from './city-models.js';
import { textSprite } from './models.js';
import { save } from './save.js';
import { sfx, haptic } from './audio.js';
import { makeGlobe, llToVec, CITY_LL } from './globe.js';
const PIN_LL = { 'Mexico City': [-10, -58], 'San Francisco': [45, -128], 'Los Angeles': [29, -121], 'Las Vegas': [39, -108], Toronto: [49, -84], 'New York': [37, -70] }; // the Latin America pin sits in the middle of South America

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// id, name, size, distance from the Sun, angle, colours (body, band), extras
export const PLANETS = [
  { id: 'mercury', name: 'Mercury', R: 2.0, d: 17, a: 2.5, col: 0xa89888, band: 0x8a7a6a },
  { id: 'venus', name: 'Venus', R: 2.8, d: 24, a: 0.9, col: 0xe8c070, band: 0xd8a040 },
  { id: 'earth', name: 'Earth', R: 3.2, d: 32, a: -0.35, col: 0x3a8fe8, band: 0x3fbf6a, land: true },
  { id: 'moon', name: 'The Moon', R: 1.4, d: 37.5, a: -0.2, col: 0xd8d8dc, band: 0xb0b0b8 },
  { id: 'mars', name: 'Mars', R: 2.4, d: 42, a: -1.3, col: 0xd8643a, band: 0xb84a2a },
  { id: 'jupiter', name: 'Jupiter', R: 5.6, d: 55, a: 0.35, col: 0xe8c090, band: 0xc8845a, bands: 4 },
  { id: 'saturn', name: 'Saturn', R: 4.6, d: 68, a: -0.85, col: 0xf0d898, band: 0xd8b060, ring: true, bands: 3 },
  { id: 'uranus', name: 'Uranus', R: 3.6, d: 80, a: 0.05, col: 0x9ff0e6, band: 0x70d0d0, tilt: true },
  { id: 'neptune', name: 'Neptune', R: 3.6, d: 91, a: -0.5, col: 0x3a5cff, band: 0x2a40c0 },
  { id: 'galaxy', name: 'The Galaxy', R: 4.4, d: 105, a: 0.3, col: 0xb05cff, band: 0xff5ce0, spiral: true },
  { id: 'universe', name: 'The Universe', R: 5.0, d: 120, a: -0.2, col: 0x1a0a3a, band: 0xffd23f, sparkle: true },
];

const scopeOf = (w) => (!w ? 'solar' : w.p.id === 'galaxy' ? 'galaxy' : w.p.id === 'universe' ? 'universe' : 'solar');
const SOLAR_P = { id: 'solar', name: 'The Solar System', R: 3.6, col: 0xffc83a, band: 0xff8a3c, sparkle: true };
function planetMesh(p, locked) {
  const g = new THREE.Group(), flat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const dim = (c) => (locked ? new THREE.Color(c).lerp(new THREE.Color(0x20203a), 0.72).getHex() : c);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(p.R, 1), flat(dim(p.col))); g.add(ball);
  const n = p.bands || (p.land ? 0 : 2);
  for (let i = 0; i < n; i++) { const y = (i / Math.max(1, n - 1) - 0.5) * p.R * 1.2, r = Math.sqrt(Math.max(0.01, p.R * p.R - y * y)) * 1.012; const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p.R * 0.16, 12, 1, true), flat(dim(p.band))); b.position.y = y; g.add(b); }
  if (p.land) for (let i = 0; i < 9; i++) { const v = new THREE.Vector3(Math.sin(i * 2.4) * Math.cos(i * 1.7), Math.sin(i * 1.3 + 1), Math.cos(i * 2.4) * Math.cos(i * 1.7)).normalize().multiplyScalar(p.R * 0.83); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(p.R * (0.3 + (i % 3) * 0.08), 0), flat(dim(i > 6 ? 0xffffff : p.band))); c.position.copy(v); g.add(c); }
  if (p.ring) { const r = new THREE.Mesh(new THREE.RingGeometry(p.R * 1.35, p.R * 2.1, 28), new THREE.MeshBasicMaterial({ color: dim(0xffe8a0), side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); r.rotation.x = -Math.PI / 2 + 0.35; g.add(r); }
  if (p.spiral) for (let i = 0; i < 40; i++) { const a = i * 0.42, d = p.R * (0.9 + i * 0.045); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(p.R * 0.11, 0), new THREE.MeshBasicMaterial({ color: dim(i % 2 ? p.band : 0xffffff) })); s.position.set(Math.cos(a) * d, Math.sin(i) * 0.3, Math.sin(a) * d); g.add(s); }
  if (p.sparkle) for (let i = 0; i < 46; i++) { const v = new THREE.Vector3(Math.sin(i * 12.9) * 43758.5 % 1, Math.sin(i * 78.2) * 43758.5 % 1, Math.sin(i * 37.7) * 43758.5 % 1).normalize().multiplyScalar(p.R * 1.03); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(p.R * 0.05, 0), new THREE.MeshBasicMaterial({ color: dim([0xffd23f, 0xffffff, 0x5ff6ff, 0xff6fc3][i % 4]) })); s.position.copy(v); g.add(s); }
  if (p.tilt) g.rotation.z = 1.2;
  return g;
}


const SH = { pad: new THREE.CylinderGeometry(1, 1.15, 0.5, 14), dot: new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), star: new THREE.OctahedronGeometry(0.7, 0), ring: new THREE.TorusGeometry(1.5, 0.12, 6, 20) };
for (const k in SH) SH[k].userData.shared = true;
const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }), B = (c) => new THREE.MeshBasicMaterial({ color: c });

const slerpV = (a, b, t) => { const ang = a.angleTo(b); if (ang < 1e-4) return a.clone(); const s = Math.sin(ang); return a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(b.clone().multiplyScalar(Math.sin(t * ang) / s)).normalize(); };
// the rotation that brings a point on the globe round to face the camera (a little above centre)
// (spin round the poles first, then tip, so north always stays up and the continents are never sideways)
const RGOF = (n) => n.p.length() * 1.5;
const faceQ = (p) => { const v = p.clone().normalize(), lat = Math.asin(Math.max(-1, Math.min(1, v.y))), lon = Math.atan2(v.x, v.z), tgt = Math.atan2(0.38, 1);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -lon), qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lat - tgt); return qx.multiply(qy); };

export class Hub {
  // info(p) -> { locked, label, ix }   lvl(i) -> { open, stars, name, city, hunt, medals }
  // onNode(node | null): Chad is standing on this stop (null while he travels)   onPick(node): the stop he stands on was tapped
  // onLayer(layer, world): 'worlds' or 'levels'
  constructor({ info, lvl, onNode, onPick, onLayer, onLocked, at, level, cities, cityAt }) { Object.assign(this, { info, lvl, onNode, onPick, onLayer, onLocked, at, level, cities }); if (cityAt) this.cityAt = cityAt; }
  start(g) {
    this.g = g; this.t = 0; const grp = this.group = new THREE.Group(); g.scene.add(grp);
    this.old = { bg: g.scene.background, fogN: g.scene.fog && g.scene.fog.near, fogF: g.scene.fog && g.scene.fog.far, fogC: g.scene.fog && g.scene.fog.color.getHex(), far: g.camera.far };
    g.scene.background = new THREE.Color(0x070722); if (g.scene.fog) { g.scene.fog.color.set(0x070722); g.scene.fog.near = 70; g.scene.fog.far = 210; }
    g.camera.far = 1200; g.camera.updateProjectionMatrix();
    if (g.shadow) g.shadow.visible = false;
    { const n = 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(260 + Math.random() * 260); pos.set([v.x, v.y, v.z], i * 3); }
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.stars = new THREE.Points(gs, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })); grp.add(this.stars); }
    grp.add(new THREE.HemisphereLight(0xffffff, 0x404070, 0.9));
    const h = this.gob = makeHero(save.hat); setHeroSize(h, 1); grp.add(h);
    // the ball stays clear on the map, so you can see Chad and where he is
    this.worlds = PLANETS.map((p) => ({ p, inf: this.info(p) })).filter((w) => w.inf.ix && w.inf.ix.length).sort((a, b) => a.inf.ix[0] - b.inf.ix[0]);
    const w0 = this.worlds.find((w) => w.p.id === this.at) || this.worlds[0];
    if (w0.p.id === 'earth' && this.cities) this.show('globe', w0, true); else this.show('levels', w0, true);
  }
  clearLayer() {
    if (!this.layerG) return; this.layerG.removeFromParent();
    this.layerG.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.isSprite) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
    this.layerG = null;
  }
  show(layer, w, snap) {
    this.clearLayer(); const G = this.layerG = new THREE.Group(); this.group.add(G); this.layer = layer; this.world = w || this.world; const nodes = this.nodes = []; let idx = 0;
    const label = (text, x, y, z, k, color) => { const sp = textSprite(text, { size: 44, color: color || '#ffffff' }); sp.scale.multiplyScalar(k); sp.position.set(x, y, z); G.add(sp); return sp; };
    if (this.gob && layer !== 'globe') { this.gob.rotation.set(0, Math.PI, 0); this.gob.scale.setScalar(1); }
    if (layer === 'globe') {
      // Earth as a little spinning globe: a pin for each city, Chad hops from city to city along the arcs
      this.stars.visible = true; this.g.scene.background = new THREE.Color(0x070722); if (this.g.scene.fog) { this.g.scene.fog.color.set(0x070722); this.g.scene.fog.near = 70; this.g.scene.fog.far = 210; }
      const RG = 13, gl = this.globe = makeGlobe(RG); G.add(gl); this.spinG = gl;
      const cs = this.cities(); this.cityList = cs;
      cs.forEach((c, i) => { const ll = PIN_LL[c.city] || CITY_LL[c.city] || [0, i * 25], p = llToVec(ll[0], ll[1], RG * 1.03), lock = c.locked;
        const pad = new THREE.Mesh(SH.pad, M(lock ? 0x4a4a6e : c.cur ? 0xff6fc3 : c.done ? 0xffd23f : 0xffffff)); pad.scale.set(0.55, 0.5, 0.55); pad.position.copy(p); pad.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize()); gl.add(pad);
        const lab = textSprite(`${lock ? '🔒 ' : ''}${c.name}`, { size: 44, color: c.done ? '#ffd23f' : '#ffffff' }); lab.scale.multiplyScalar(1.05); lab.position.copy(p.clone().multiplyScalar(1.12)); gl.add(lab);
        nodes.push({ p, pad, lab, lock, cur: c.cur, data: { kind: 'city', name: c.name, city: c.city, ix: c.ix, locked: lock, label: c.label, canPick: c.canPick, later: c.later } }); if (c.cur || c.city === this.cityAt) idx = i; });
      if (false) for (let i = 0; i + 1 < nodes.length; i++) { const a = nodes[i].p.clone().normalize(), b = nodes[i + 1].p.clone().normalize(), ang = a.angleTo(b), k = Math.max(3, Math.round(ang * RG / 0.9)), mt = B(nodes[i + 1].lock ? 0x3a3a5e : 0xffe08a);
        for (let j = 1; j < k; j++) { const d = new THREE.Mesh(SH.dot, mt), q = slerpV(a, b, j / k).multiplyScalar(RG * (1.03 + Math.sin(j / k * Math.PI) * 0.06)); d.scale.setScalar(0.45); d.position.copy(q); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().normalize()); gl.add(d); } }
      if (this.cityAt) { const k = nodes.findIndex((n) => n.data.city === this.cityAt); if (k >= 0) idx = k; }
    } else if (layer === 'worlds') { this.stars.visible = true; this.g.scene.background = new THREE.Color(0x070722);
      // zoom levels, like a picture inside a picture: the solar system (Earth, the Moon, the planets) sits inside the galaxy, the galaxy inside the universe
      const sc = this.scope || (this.scope = scopeOf(this.world)), find = (id) => this.worlds.find((w) => w.p.id === id);
      const portal = (to, p) => ({ p, inf: { locked: false, label: '🔍 ZOOM IN' }, portal: to });
      const list = sc === 'solar' ? this.worlds.filter((w) => scopeOf(w) === 'solar')
        : sc === 'galaxy' ? [portal('solar', SOLAR_P), find('galaxy')].filter(Boolean)
        : [portal('galaxy', { ...PLANETS.find((p) => p.id === 'galaxy'), id: 'milkyway', name: 'Our Galaxy' }), find('universe')].filter(Boolean);
      list.forEach((W, i) => { const x = Math.sin(i * 1.15) * 5.5, z = -i * 24, R = 2.3 + W.p.R * 0.3, lock = W.inf.locked, m = planetMesh(W.p, lock);
        m.scale.setScalar(R / W.p.R); m.position.set(x, R + 1.4, z - R - 2.4); G.add(m);
        const pad = new THREE.Mesh(SH.pad, M(lock ? 0x4a4a6e : 0xffd23f)); pad.scale.set(1.7, 1, 1.7); pad.position.set(x, 0.25, z); G.add(pad);
        label(`${lock ? '🔒 ' : ''}${W.p.name}`, x, R * 2 + 3.6, z - R - 2.4, 2.1); if (W.inf.label) label(W.inf.label, x, R * 2 + 2.2, z - R - 2.4, 1.4, '#ffd23f');
        nodes.push({ x, z, y: 0.5, pad, spin: m, lock, data: { kind: 'world', w: W, locked: lock } }); if (W === this.world || (W.portal && W.portal === scopeOf(this.world)) || (W.portal === 'galaxy' && scopeOf(this.world) === 'solar')) idx = i; });
    } else {
      const ix = this.world.inf.ix; let city = null;
      if (this.world.city) { // a city seen from above: a sunny island with the streets on it
        const isl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28), M(0x7ed957)); isl.scale.set(26, 2, ix.length * 6.5 + 26); isl.position.set(0, -1, -ix.length * 3.25); G.add(isl);
        const sand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28), M(0xf4dca0)); sand.scale.set(29, 1.6, ix.length * 6.5 + 29); sand.position.set(0, -1.3, -ix.length * 3.25); G.add(sand);
        const sea = new THREE.Mesh(new THREE.CylinderGeometry(260, 260, 0.2, 30), M(0x3fb6f0)); sea.position.y = -1.6; G.add(sea);
        this.stars.visible = false; this.g.scene.background = new THREE.Color(0x8fd8ff); if (this.g.scene.fog) { this.g.scene.fog.color.set(0x8fd8ff); this.g.scene.fog.near = 60; this.g.scene.fog.far = 180; }
      } else { this.stars.visible = true; this.g.scene.background = new THREE.Color(0x070722); if (this.g.scene.fog) { this.g.scene.fog.color.set(0x070722); this.g.scene.fog.near = 70; this.g.scene.fog.far = 210; } }
      ix.forEach((li, k) => { const L = this.lvl(li), x = Math.sin(k * 0.75) * 6, z = -k * 6.5, lock = !L.open, cur = li === this.level, side = x >= 0 ? -1 : 1;
        const pad = new THREE.Mesh(SH.pad, M(lock ? 0x4a4a6e : cur ? 0xff6fc3 : L.stars >= 3 ? 0xffd23f : L.stars ? 0x5ff6ff : 0xffffff)), s = L.hunt ? 1.9 : 1.3; pad.scale.set(s, 1, s); pad.position.set(x, 0.25, z); G.add(pad);
        if (this.world.city && L.lm) { try { const m = makeThing(L.lm), bb = new THREE.Box3().setFromObject(m), h = Math.max(0.1, bb.max.y - bb.min.y), sc = (L.hunt ? 5.5 : 3.6) / Math.max(h, (bb.max.x - bb.min.x) * 0.7); m.scale.multiplyScalar(sc); m.position.set(x - side * (L.hunt ? 5 : 3.6), 0, z - 1); m.rotation.y = side * 0.4; if (lock) m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.lerp(new THREE.Color(0x30304a), 0.55); } }); G.add(m); } catch (e) { /* no model */ } }
        let spin = null; if (L.hunt && !this.world.city) { spin = new THREE.Mesh(SH.star, B(lock ? 0x6a6a8e : 0xff3e6e)); spin.position.set(x - side * 2.6, 2.2, z); G.add(spin); }
        label(lock ? '🔒' : `${li + 1}${L.stars ? ' ' + '★'.repeat(L.stars) : ''}`, x + side * (L.hunt ? 3.9 : 3.1), 1.3, z, 1.25, L.stars ? '#ffd23f' : '#ffffff');
        if (L.city !== city) { city = L.city; label(city, x + side * 5, 2.6, z - 3.2, 1.6, '#5ff6ff'); }
        nodes.push({ x, z, y: 0.5, pad, spin, lock, cur, data: { kind: 'level', i: li, locked: lock, ...L } }); });
      /* a place always opens on the stage you are up to: the one you are on if it is in here, otherwise the first one you have not beaten yet (never the last one just because you are further along elsewhere) */
      const here = ix.indexOf(this.level); let first = ix.findIndex((li) => { const L = this.lvl(li); return L.open && !(L.stars > 0); }); if (first < 0) first = 0;
      idx = here >= 0 ? here : first;
    }
    // the path: dots from stop to stop, gold where it is open
    if (layer !== 'globe') for (let i = 0; i + 1 < nodes.length; i++) { const a = nodes[i], b = nodes[i + 1], open = !b.lock, n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 1.7)), mt = B(open ? 0xffe08a : 0x3a3a5e);
      for (let k = 1; k < n; k++) { const d = new THREE.Mesh(SH.dot, mt); d.position.set(lerp(a.x, b.x, k / n), 0.08, lerp(a.z, b.z, k / n)); G.add(d); } }
    this.ring = new THREE.Mesh(SH.ring, B(0xffffff)); this.ring.rotation.x = Math.PI / 2; (layer === 'globe' ? this.globe : G).add(this.ring);
    this.maxOpen = 0; nodes.forEach((n, i) => { if (!n.lock) this.maxOpen = i; }); if (layer !== 'levels') this.maxOpen = nodes.length - 1; // places and planets are picked freely
    idx = clamp(idx, 0, this.maxOpen); this.u = idx; this.target = idx; this.moving = false; this.h = Math.PI;
    const n = nodes[idx]; if (layer === 'globe') { this.globe.quaternion.copy(faceQ(n.p)); this.g.camPos.set(0, 2, 54); this.g.camLook.set(0, -4.5, 0); } else if (snap) { this.g.camPos.set(n.x * 0.5, 19, n.z + 21); this.g.camLook.set(n.x * 0.5, 1, n.z + 2.5); }
    this.onLayer && this.onLayer(layer, this.world); this.onNode && this.onNode(n.data);
  }
  enterWorld(w) { if (w.portal) { sfx.boost && sfx.boost(); this.scope = w.portal; this.show('worlds', this.world); return; } if (w.inf.locked) return; this.at = w.p.id; sfx.boost && sfx.boost(); if (w.p.id === 'earth' && this.cities) this.show('globe', w); else this.show('levels', w); }
  enterCity(c) { if (c.locked) return; this.cityAt = c.city; sfx.boost && sfx.boost(); this.show('levels', { p: { id: 'earth', name: c.name }, inf: { ix: c.ix }, city: true }); }
  showGlobe() { sfx.tick && sfx.tick(); this.show('globe', this.worlds.find((w) => w.p.id === 'earth')); }
  showWorlds() { sfx.tick && sfx.tick(); this.scope = scopeOf(this.world); this.show('worlds', this.world); }
  // zoom out one step: solar system > galaxy > universe; returns false at the very top
  zoomOut() { const nx = { solar: 'galaxy', galaxy: 'universe' }[this.scope || 'solar']; if (!nx) return false; sfx.boost && sfx.boost(); this.scope = nx; this.show('worlds', this.world); return true; }
  // the arrow buttons: hop to the next place you can actually go to (open, or one you can unlock), wrapping round
  step(d) {
    const N = this.nodes, n = N.length; if (!n) return;
    const ok = (i) => !N[i].lock || (N[i].data && N[i].data.canPick) || this.layer !== 'globe';
    let k = this.target; for (let t = 0; t < n; t++) { k = (k + d + n) % n; if (ok(k)) break; }
    if (this.layer !== 'globe') k = Math.max(0, Math.min(this.maxOpen, k));
    this.goTo(k);
  }
  // up / down / left / right on the globe: hop to the nearest place that lies that way on screen (not round the list)
  stepDir(dx, dy) {
    if (this.layer !== 'globe') return this.step(dx || -dy);
    const N = this.nodes, cur = N[this.target]; if (!cur) return;
    const q = faceQ(cur.p), c = cur.p.clone().applyQuaternion(q);
    const ok = (n) => !n.lock || (n.data && n.data.canPick);
    let best = -1, bestS = Infinity;
    N.forEach((n, i) => {
      if (i === this.target || !ok(n)) return;
      const v = n.p.clone().applyQuaternion(q), sx = v.x - c.x, sy = v.y - c.y, d = Math.hypot(sx, sy) + 1e-6;
      const cos = (sx * dx + sy * dy) / d; if (cos < 0.35) return;            // must lie roughly that way
      const score = (d + (v.z < 0 ? RGOF(n) : 0)) / (cos * cos);              // nearer and straighter wins; places round the back count as further
      if (score < bestS) { bestS = score; best = i; }
    });
    if (best >= 0) this.goTo(best); else sfx.deny && sfx.deny();
  }
  goTo(k) {
    k = clamp(k, 0, this.nodes.length - 1);
    if (k > this.maxOpen) { k = this.maxOpen; sfx.deny && sfx.deny(); haptic(15); this.g.fx.pop(this.layer === 'worlds' ? '🔒 Finish the world before it first!' : '🔒 Beat the level before it first!', this.gob.position, 'hurt'); }
    if (this.layer === 'globe' && this.nodes[k] && this.nodes[k].lock && !this.nodes[k].data.canPick) { sfx.deny && sfx.deny(); haptic(15); if (this.onLocked) { this.onLocked(this.nodes[k].data); return; } /* the big card at the top says it; the little pop over Chad only shows when there is no card */ this.g.fx.pop(this.nodes[k].data.later ? '🔒 ' + this.nodes[k].data.name + ' opens after the planets!' : '🔒 Beat a place to unlock ' + this.nodes[k].data.name + '!', this.gob.position, 'hurt'); return; }
    if (k === this.target) return; this.target = k; if (!this.moving) this.moving = true; this.onNode && this.onNode(this.nodes[k].data); // the card shows where Chad is going, so tapping it opens that place
    if (this.layer === 'globe') { this.gA = (this.gUp || this.nodes[clamp(Math.round(this.u), 0, this.nodes.length - 1)].p.clone().normalize()).clone(); this.gF = 0; } // on the globe: one big hop straight to the city tapped
  }
  pointer(kind, e) {
    if (kind === 'down') this.dn = { x: e.clientX, y: e.clientY };
    else if (kind === 'up' && this.dn) { const dx = e.clientX - this.dn.x, dy = e.clientY - this.dn.y; this.dn = null;
      if (Math.hypot(dx, dy) < 14) this.tap(e.clientX, e.clientY);
      else if (Math.abs(dx) > 30 && Math.abs(dx) >= Math.abs(dy)) this.stepDir(dx < 0 ? 1 : -1, 0); /* swipe sideways: hop to the next place that way */
      else if (this.layer === 'globe' && Math.abs(dy) > 30) this.stepDir(0, dy < 0 ? -1 : 1);
      else if (Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx)) this.goTo(this.target + (dy < 0 ? 1 : -1) * (Math.abs(dy) > 260 ? 5 : Math.abs(dy) > 140 ? 2 : 1)); }
  }
  tap(cx, cy) {
    const g = this.g, el = g.renderer && g.renderer.domElement, rc = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }, v = g.tmp; let best = -1, bd = 80;
    this.nodes.forEach((n, i) => { if (n.p) { n.pad.getWorldPosition(v); if (v.z < 0) return; v.project(g.camera); } else v.set(n.x, 1, n.z).project(g.camera); if (v.z > 1) return; const d = Math.hypot(rc.left + (v.x + 1) / 2 * rc.width - cx, rc.top + (1 - v.y) / 2 * rc.height - cy); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    if (best === this.target) { this.onPick && this.onPick(this.nodes[best].data); return; } // tap the place Chad is heading to (even mid-hop) and it opens
    sfx.tick && sfx.tick(); this.goTo(best);
  }
  update(dt, t) {
    const g = this.g, N = this.nodes; this.t += dt;
    if (this.layer === 'globe') return this.updateGlobe(dt, t);
    const K = g.keys || {}; if (!this.kT || this.t > this.kT) { const d = (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0); if (d) { this.kT = this.t + 0.22; this.goTo(this.target + d); } }
    let sp = 0;
    if (this.moving) { const dir = Math.sign(this.target - this.u), i0 = dir > 0 ? Math.floor(this.u + 1e-6) : Math.ceil(this.u - 1e-6) - 1, a = N[clamp(i0, 0, N.length - 1)], b = N[clamp(i0 + 1, 0, N.length - 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      sp = 20 + Math.abs(this.target - this.u) * 9; this.u += dir * Math.max(sp / len, 2.6 + Math.abs(this.target - this.u) * 1.5) * dt; // never a long walk: any hop is done in well under a second
      if ((this.target - this.u) * dir <= 0) { this.u = this.target; this.moving = false; sfx.land ? sfx.land() : sfx.tick && sfx.tick(); haptic(10); this.onNode && this.onNode(N[this.target].data); }
      else if (Math.floor(this.u) !== this.lastHop) { this.lastHop = Math.floor(this.u); sfx.jump && sfx.jump(); }
      this.h += Math.atan2(Math.sin(Math.atan2(-(b.x - a.x) * dir, -(b.z - a.z) * dir) - this.h), Math.cos(Math.atan2(-(b.x - a.x) * dir, -(b.z - a.z) * dir) - this.h)) * Math.min(1, dt * 12);
    } else this.h += Math.atan2(Math.sin(Math.PI - this.h), Math.cos(Math.PI - this.h)) * Math.min(1, dt * 5);
    const i0 = clamp(Math.floor(this.u), 0, N.length - 1), i1 = Math.min(N.length - 1, i0 + 1), f = this.u - i0, a = N[i0], b = N[i1], x = lerp(a.x, b.x, f), z = lerp(a.z, b.z, f);
    this.roll = (this.roll || 0) + sp * dt;
    const hgt = this.gob; hgt.position.set(x, 1.5 + Math.sin(f * Math.PI) * 1.8, z); hgt.rotation.y = this.h;
    animateHero(hgt, dt, t, { speed: sp, roll: this.roll, air: this.moving, cheer: !this.moving });
    for (const n of N) { if (n.spin) n.spin.rotation.y += dt * (this.layer === 'worlds' ? 0.3 : 2); if (n.cur) n.pad.position.y = 0.25 + Math.abs(Math.sin(this.t * 4)) * 0.25; }
    const tn = N[this.target]; this.ring.position.set(tn.x, 0.6, tn.z); this.ring.scale.setScalar((this.layer === 'worlds' ? 1.5 : tn.data.hunt ? 1.6 : 1.15) * (1 + Math.sin(this.t * 5) * 0.06));
    this.stars.position.set(x, 0, z);
    const W = this.layer === 'worlds';
    g.tmp.set(x * 0.5, W ? 22 : 19, z + (W ? 20 : 21)); g.camPos.lerp(g.tmp, 1 - Math.exp(-dt * 4));
    g.tmp.set(x * 0.5, 1, z + (W ? 1 : 2.5)); g.camLook.lerp(g.tmp, 1 - Math.exp(-dt * 5));
  }
  updateGlobe(dt, t) {
    const g = this.g, N = this.nodes, K = g.keys || {};
    if (!this.kT || this.t > this.kT) { const d = (K.ArrowRight || K.ArrowUp || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.ArrowDown || K.KeyA ? 1 : 0); if (d) { this.kT = this.t + 0.25; this.goTo(this.target + d); } }
    let air = 0;
    const B = N[this.target].p.clone().normalize(); let f = 0, up;
    if (this.moving && this.gA) { if (this.gF === 0) sfx.jump && sfx.jump(); const span = Math.max(0.3, this.gA.angleTo(B)); this.gF = Math.min(1, this.gF + dt * Math.max(0.7, 2.2 / (1 + span))); air = 1; f = this.gF; up = slerpV(this.gA, B, f);
      if (this.gF >= 1) { this.u = this.target; this.moving = false; sfx.land ? sfx.land() : sfx.tick && sfx.tick(); haptic(10); this.onNode && this.onNode(N[this.target].data); } }
    else { this.moving = false; up = B; }
    this.gUp = up.clone(); const RG = N[this.target].p.length() / 1.03;
    const gp = up.clone().multiplyScalar(RG * 1.03 + 0.9 + Math.sin(f * Math.PI) * (air ? 3 + (this.gA ? this.gA.angleTo(B) * 4 : 0) : 0));
    this.globe.quaternion.slerp(faceQ(up), 1 - Math.exp(-dt * 4));
    for (const n of this.nodes) if (n.lab) { const q = n.p.clone().normalize().applyQuaternion(this.globe.quaternion), front = q.y * 0.355 + q.z * 0.935 > 0.72, v = n.lab.getWorldPosition(new THREE.Vector3()).project(g.camera); n.lab.visible = front && Math.abs(v.x) < 0.72 && v.y < 0.55 && !(v.x < -0.3 && v.y < -0.1); } // names only on the side that faces you, never cut off behind the buttons
    const h = this.gob; h.scale.setScalar(1); h.position.copy(gp).applyQuaternion(this.globe.quaternion);
    h.quaternion.copy(this.globe.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up));
    animateHero(h, dt, t, { speed: air ? 20 : 0, roll: (this.roll = (this.roll || 0) + (air ? 20 : 0) * dt), air: !!air, cheer: !air });
    const tn = N[this.target]; this.ring.position.copy(tn.p.clone().multiplyScalar(1.005)); this.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tn.p.clone().normalize()); this.ring.scale.setScalar(0.6 * (1 + Math.sin(this.t * 5) * 0.06));
    for (const n of N) if (n.cur) n.pad.scale.y = 0.5 + Math.abs(Math.sin(this.t * 4)) * 0.4;
    this.stars.position.set(0, 0, 0);
    // zoom in close on the place Chad stands on, so small places (LA, San Francisco, New York) are easy to see; pull back while he hops
    { const RGc = N[this.target].p.length(), hop = this.moving ? Math.sin(f * Math.PI) : 0, D = RGc * (0.95 + hop * 1.3);
      const d = new THREE.Vector3(0, Math.sin(Math.atan2(0.38, 1)), Math.cos(Math.atan2(0.38, 1)));
      g.tmp.copy(d).multiplyScalar(RGc + D); g.tmp.y += D * 0.18; g.camPos.lerp(g.tmp, 1 - Math.exp(-dt * 3));
      g.tmp.copy(d).multiplyScalar(RGc * 0.92); g.tmp.y -= D * 0.12; g.camLook.lerp(g.tmp, 1 - Math.exp(-dt * 4)); }
  }
  dispose(g) {
    this.clearLayer(); this.group.removeFromParent(); this.stars.geometry.dispose();
    g.scene.background = this.old.bg; if (g.scene.fog && this.old.fogN != null) { g.scene.fog.near = this.old.fogN; g.scene.fog.far = this.old.fogF; g.scene.fog.color.setHex(this.old.fogC); }
    g.camera.far = this.old.far; g.camera.updateProjectionMatrix();
  }
}
