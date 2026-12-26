// The bonus stage: a round island up in the sky. There is no road here: roll anywhere you like, glug the small
// things, grow, then come back for the bigger ones. Sizes run in a smooth ladder from crumbs to giants.
import * as THREE from '../vendor/three.module.min.js';
import { makeThing, setHeroSize, animateHero, animateThing } from './city-models.js';
import { cloudSprite, lawnTexture } from './pretty.js';
import { THINGS, THING_IDS, canEat, sizeLabel } from './things.js';
import { sfx, haptic } from './audio.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const TURN = 0.5; // radians of turn per unit of steer

export class Roam {
  constructor(game, { U, local = [], ground = 0x7ccf5a, force = [], seed = 1, hunt = null, free = false, last = false }) {
    this.g = game; this.U = U; this.hunt = hunt; this.endless = free; this.last = last; this.used = {}; this.t = 0; this.endT = -1;
    let sd = (seed * 9301 + 49297) % 233280; this.rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    this.group = new THREE.Group(); game.scene.add(this.group);
    const R = this.R = free ? Math.max(U * 28, this.speed(U) * 2.6) : hunt ? Math.max(U * 46, this.speed(U) * 5) : Math.max(U * 21, this.speed(U) * 3.5);
    this.x = 0; this.h = 0; this.camH = 0;
    this.z = hunt && hunt.center !== false ? R * 0.72 : 0; // the big sight stands in the middle: start at the edge, looking at it
    this.items = [];
    if (free) { this.buildLand(R); this.populateLand(); }
    else { this.buildIsland(R, ground); this.populate(local, force); }
    // no guardian monster in the circle levels: just glug the city
  }
  // The Guardian: a spiky giant that patrols the main landmark. Pop its three glowing weak spots and it shrinks, dizzy, small enough to glug.
  makeBoss() {
    const U = this.U, R = this.R, br = U * 2.4, g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x4a2d6b, flatShading: true })); g.add(ball);
    const sm = new THREE.MeshLambertMaterial({ color: 0xff3e6e, flatShading: true }), cg = new THREE.ConeGeometry(0.2, 0.55, 5);
    for (let i = 0; i < 22; i++) { const v = new THREE.Vector3().randomDirection(); if (v.z > 0.55 && Math.abs(v.y) < 0.5) continue; const sp = new THREE.Mesh(cg, sm); sp.position.copy(v).multiplyScalar(1.12); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(sp); }
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(sx * 0.36, 0.25, 0.9); g.add(e); const pu = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0x22202a })); pu.position.set(sx * 0.36, 0.25, 1.07); g.add(pu); }
    g.scale.setScalar(br); this.group.add(g);
    const hx = 0, hz = -0.6 * R, orbit = this.mainR * 1.25 + br * 2;
    const orbs = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe34d })); m.scale.setScalar(U * 0.5); this.group.add(m); return { m, a: i / 3 * TAU, alive: true }; });
    this.boss = { m: g, r: br, x: hx + orbit, z: hz, hx, hz, orbit, a: 0, orbs, left: 3, cool: 0, dizzy: false, done: false };
  }
  updateBoss(dt, rad) {
    const B = this.boss, g = this.g, r = g.run, U = this.U; if (!B || B.done) return;
    const dx = this.x - B.x, dz = this.z - B.z, d = Math.hypot(dx, dz) || 1, edible = B.dizzy || r.r * 0.85 >= B.r;
    B.cool = Math.max(0, B.cool - dt);
    if (B.dizzy) { B.m.rotation.y += dt * 7; B.r += (U * 0.55 - B.r) * Math.min(1, dt * 3); B.m.scale.setScalar(B.r); }
    else {
      const chase = d < this.R * 0.3 && !edible, sp = this.speed(U) * (chase ? 0.55 : 0.35);
      let tx, tz; if (chase) { tx = this.x; tz = this.z; } else { B.a += dt * sp / B.orbit; tx = B.hx + Math.cos(B.a) * B.orbit; tz = B.hz + Math.sin(B.a) * B.orbit; }
      const ex = tx - B.x, ez = tz - B.z, ed = Math.hypot(ex, ez) || 1, st = Math.min(ed, sp * dt); B.x += ex / ed * st; B.z += ez / ed * st; B.m.rotation.y = Math.atan2(ex, ez);
      if (!this.bossSaid && d < this.R * 0.34) { this.bossSaid = true; g.fx.banner('THE GUARDIAN! POP ITS 3 GLOWING SPOTS!', 'combo'); g.fx.shake(0.6); haptic(50); }
    }
    B.m.position.set(B.x, B.r + Math.abs(Math.sin(this.t * 3)) * B.r * 0.12, B.z);
    for (const o of B.orbs) { if (!o.alive) continue; o.a += dt * 1.6; const ox = B.x + Math.cos(o.a) * B.r * 1.75, oz = B.z + Math.sin(o.a) * B.r * 1.75; o.m.position.set(ox, U * 0.9, oz); o.m.scale.setScalar(U * (0.5 + 0.08 * Math.sin(this.t * 9 + o.a)));
      if (Math.hypot(ox - this.x, oz - this.z) < rad + U * 0.6) { o.alive = false; o.m.visible = false; B.left--; r.gems += 5; g.fx.burst(o.m.position, [0xffe34d, 0xffffff], 18, { speed: 5 + rad, size: 0.2 + rad * 0.05, up: 0.6, life: 0.7 }); sfx.secret(); haptic(30);
        if (B.left <= 0) { B.dizzy = true; g.fx.banner('IT IS DIZZY! GLUG IT!', 'combo'); } else g.fx.pop(`WEAK SPOT! ${B.left} LEFT`, o.m.position, 'trick'); } }
    if (d < rad + B.r * 0.9) {
      if (edible) { B.done = true; B.m.visible = false; for (const o of B.orbs) o.m.visible = false; r.gems += 50; r.bossBeat = true; g.grow(r.vol * 0.35); if (r.bonus) r.bonus.T += 15;
        g.flash('#ffffff'); g.fx.shake(1.2); g.fx.banner('GUARDIAN GLUGGED! +50💎 +15s', 'combo'); g.fx.burst(g.gob.position, [0xff3e6e, 0x4a2d6b, 0xffd23f, 0xffffff], 60, { speed: 9 + rad, size: 0.3 + rad * 0.08, up: 0.7, life: 1.2 }); sfx.win(); haptic(90); }
      else if (B.cool <= 0) { B.cool = 1.6; const nx = dx / d, nz = dz / d; this.x = B.x + nx * (rad + B.r * 1.6); this.z = B.z + nz * (rad + B.r * 1.6); r.v *= 0.3; r.squash = 0.7; r.combo = 0; r.vol *= 0.97; r.r = Math.cbrt(r.vol);
        g.fx.shake(0.9); g.fx.pop('SQUISHED!', g.gob.position, 'hurt'); sfx.bonk(); haptic(50); }
    }
  }
  speed(rad) { return Math.min(this.g.speedFor(rad) * 0.8, rad * 14 + 3) * (this.endless && rad > 1 ? 1.25 : 1); }
  finish() { if (this.endT < 0) { this.endT = 0; sfx.win(); } }

  // ---- Free Roam: one square of land, four districts with wide avenues between them, repeated for ever in every direction
  buildLand(R) {
    const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), rnd = this.rnd, H = N / 2, px = N / (2 * R);
    const zones = [[0, 0, '#a9b3bd'], [H, 0, '#7ccf5a'], [0, H, '#f3dc9c'], [H, H, '#dba25c']];
    for (const [a, b, col] of zones) { x.fillStyle = col; x.fillRect(a, b, H, H); const base = new THREE.Color(col);
      for (let i = 0; i < 9000; i++) { x.fillStyle = base.clone().multiplyScalar(0.86 + rnd() * 0.26).getStyle(); const s = 2 + rnd() * 5; x.fillRect(a + rnd() * H, b + rnd() * H, s, s); } }
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 3; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(i * H / 12, 0); x.lineTo(i * H / 12, H); x.moveTo(0, i * H / 12); x.lineTo(H, i * H / 12); x.stroke(); } // paving in the town
    const w = this.lane * 2 * px, road = (p, up) => { const bar = (col, k) => { x.fillStyle = col; up ? x.fillRect(p - w * k / 2, 0, w * k, N) : x.fillRect(0, p - w * k / 2, N, w * k); }; bar('#f4efe2', 1.14); bar('#4a5160', 1); x.fillStyle = '#ffe27a'; for (let i = 0; i < 32; i++) up ? x.fillRect(p - 4, i * N / 32 + 12, 8, N / 64) : x.fillRect(i * N / 32 + 12, p - 4, N / 64, 8); };
    for (const p of [0, H, N]) { road(p, true); road(p, false); }
    x.fillStyle = '#4a5160'; for (const a of [0, H, N]) for (const b of [0, H, N]) x.fillRect(a - w / 2, b - w / 2, w, w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
    const m = this.land = new THREE.Mesh(new THREE.PlaneGeometry(R * 6, R * 6), new THREE.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; this.group.add(m); this.landTex = t;
  }
  get lane() { return this.U * 2.2 + 0.7; }
  populateLand() {
    const U = this.U, R = this.R, rnd = this.rnd, L = this.lane; this.big = []; this.lmN = 0; this.mainR = 0;
    const all = THING_IDS.filter((id) => id !== 'world' && !THINGS[id].sky && id !== 'chadsign'), of = (...cats) => all.filter((id) => cats.includes(THINGS[id].cat) && !THINGS[id].lm);
    const beach = ['beachball', 'surfer', 'flamingo', 'ship', 'whale', 'lighthouse', 'alligator', 'toucan', 'parrot', 'icecream', 'kiosk', 'foodtruck', 'bench', 'shop', 'scooter'].filter((id) => THINGS[id]);
    const pools = [of('street', 'vehicle', 'person', 'building'), of('nature', 'critter', 'toy', 'snack'), beach.concat(of('snack', 'toy')), of('critter', 'nature', 'person').concat(all.filter((id) => THINGS[id].lm))];
    const zone = (x, z) => (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0);
    const free = (x, z, r) => { if (Math.hypot(x, z) < U * 3 + r) return false; if (r > U * 0.6) for (const v of [Math.abs(x), Math.abs(z)]) if (v < L + r || R - v < L + r) return false; /* the avenues stay clear */ for (const b of this.big) if (Math.hypot(x - b.x, z - b.z) < (r + b.r) * 0.9 + (r > U ? U * 2.2 : 0)) return false; return true; };
    const spot = (r) => { for (let k = 0; k < 14; k++) { const x = (rnd() * 2 - 1) * R, z = (rnd() * 2 - 1) * R; if (free(x, z, r)) return [x, z]; } return null; };
    if (this.last) { const r = U * 4.5, p = R * 0.5, it = this.put('world', r, p, p, 0, { world: true }); it.mesh.position.y = 0; this.big.push({ x: p, z: p, r }); }
    for (const [c, k] of [[3.4, 8], [2.3, 14], [1.6, 22], [1.05, 34], [0.75, 44]]) for (let j = 0; j < k; j++) { const r = U * c * (0.85 + rnd() * 0.35), p = spot(r); if (!p) continue; this.big.push({ x: p[0], z: p[1], r }); this.put(this.pick(r, pools[zone(p[0], p[1])]), r, p[0], p[1]); }
    for (const [ax, az] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) for (let k = 0; k < 14; k++) { const d = U * (5 + k * 1.7), w = Math.sin(k * 0.7) * L * 0.55, r = U * (0.2 + (k % 4) * 0.09), x = ax * d + az * w, z = az * d + ax * w; if (d < R) this.put(this.pick(r, pools[k % 4]), r, x, z); } // a winding trail of small things down every avenue, so there is something to chase from the first second
    let guard = 0; while (this.items.length < 520 && guard++ < 900) { // little rows, rings and crowds of small things
      const r = U * (0.12 + rnd() * 0.5), p = spot(r * 3); if (!p) continue; const id = this.pick(r, pools[zone(p[0], p[1])]), k = r < U * 0.35 ? 3 + Math.floor(rnd() * 5) : 1 + Math.floor(rnd() * 3), a0 = rnd() * TAU, row = rnd() < 0.5, gap = r * 2.4 + U * 0.3;
      for (let i = 0; i < k; i++) { const a = a0 + i / k * TAU, d = gap * k / TAU + r, x = p[0] + (row ? Math.cos(a0) * i * gap : Math.cos(a) * d), z = p[1] + (row ? Math.sin(a0) * i * gap : Math.sin(a) * d), j = r * (0.85 + rnd() * 0.3); if (Math.abs(x) < R && Math.abs(z) < R && free(x, z, j)) this.put(id, j, x, z); } }
    for (let f = 0; f < 3; f++) { const cx = (rnd() - 0.5) * R, cz = (rnd() - 0.5) * R, rad = U * (4 + rnd() * 4), w = f % 2 ? 0.6 : -0.6; for (let j = 0; j < 5; j++) this.put('seagull', U * (0.3 + rnd() * 0.25), cx, cz, U * (2.3 + f * 0.9), { orbit: { cx, cz, rad, a: j / 5 * TAU, w } }); }
    this.total = this.items.length;
  }
  // the land has no edge: whatever falls a whole world behind comes round again in front, out in the haze where nobody sees it
  wrapLand() {
    const W = this.R * 2; this.land.position.set(Math.round(this.x / W) * W, 0, Math.round(this.z / W) * W);
    for (const it of this.items) { if (!it.alive || it.eatT > 0) continue; const o = it.orbit || it, kx = it.orbit ? 'cx' : 'x', kz = it.orbit ? 'cz' : 'z', mx = Math.round((this.x - o[kx]) / W) * W, mz = Math.round((this.z - o[kz]) / W) * W; if (mx || mz) { o[kx] += mx; o[kz] += mz; if (!it.orbit) { it.mesh.position.x = it.x; it.mesh.position.z = it.z; } } }
  }

  buildIsland(R, ground) {
    const g = this.group, toon = (c) => new THREE.MeshLambertMaterial({ color: c });
    const col = new THREE.Color(ground), lawn = new THREE.MeshLambertMaterial({ map: lawnTexture(ground, Math.floor(this.rnd() * 999) + 1) }), top = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.97, R * 0.05, 96), [toon(col.clone().multiplyScalar(0.85)), lawn, toon(col)]);
    top.position.y = -R * 0.025; g.add(top);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 0.9, R * 0.05, 48), toon(col.clone().multiplyScalar(0.8))); lip.position.y = -R * 0.07; g.add(lip);
    const under = new THREE.Mesh(new THREE.ConeGeometry(R * 0.9, R * 0.8, 14), toon(0x9a6a3a)); under.rotation.x = Math.PI; under.position.y = -R * 0.49; g.add(under);
    // the paths, stripes and flower beds are painted into the lawn texture
    // a rim of puffy clouds, and more drifting far off: this island floats
    const puff = (x, y, z, s) => { const c = cloudSprite(s * 3.2, 0xffffff, this.rnd() < 0.5); c.position.set(x, y + s * 0.5, z); g.add(c); (this.puffs || (this.puffs = [])).push([c, s]); };
    for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; puff(Math.cos(a) * R * 1.04, -R * 0.03, Math.sin(a) * R * 1.04, R * (0.07 + this.rnd() * 0.05)); }
    for (let k = 0; k < 16; k++) { const a = this.rnd() * TAU, d = R * (1.5 + this.rnd() * 2.2); puff(Math.cos(a) * d, -R * (0.2 + this.rnd() * 0.5), Math.sin(a) * d, R * (0.12 + this.rnd() * 0.16)); }
  }

  // the nearest thing by natural size, scaled to exactly the size wanted
  pick(want, pool) {
    let best = null, bd = 1e9;
    for (const id of pool) { const d = Math.abs(Math.log(THINGS[id].r / want)) + this.rnd() * 0.5 + (this.used[id] || 0) * (want > this.U ? 0.4 : 0.16); if (d < bd) { bd = d; best = id; } } /* each time a thing is used it gets less likely: never a field of the same Ferris wheel */
    this.used[best] = (this.used[best] || 0) + 1; return best;
  }
  put(id, r, x, z, y = 0, extra = {}) {
    const m = makeThing(id); m.scale.setScalar(r); m.rotation.y = this.rnd() * TAU; m.position.set(x, y, z); this.group.add(m);
    const it = { roam: true, type: 'thing', id, mesh: m, r, x, z, y, alive: true, live: !!THINGS[id].alive, eatT: 0, ...extra };
    this.items.push(it); return it;
  }
  populate(local, force) {
    const U = this.U, R = this.R, rnd = this.rnd;
    const loc = local.filter((id) => THINGS[id] && !THINGS[id].sky), PL = this.g.level && this.g.level.def.planet;
    // only what belongs here: everyday things plus this place's own (no black cabs on Mars, no shamrocks in Hollywood)
    const ground = PL ? [...new Set([...PL.local, 'spacerock', 'alien', 'ufo', 'astronaut', 'robot', 'rover', 'martian', 'martianship', 'icecrystal'])].filter((id) => THINGS[id])
      : THING_IDS.filter((id) => id !== 'world' && !THINGS[id].sky && !THINGS[id].lm && THINGS[id].tier < 7 && (!THINGS[id].local || loc.includes(id)));
    const free = (x, z, r) => { if (Math.hypot(x, z - this.z) < U * 2.6 + r || (r > U && Math.abs(x) < r + U * 3 && z > this.z && z < this.z + U * 9 + 14 + r) /* nothing big on the spot where Chad lands, or between him and the camera */ || Math.hypot(x, z) > R * 0.93 - r) return false; for (const b of this.big) if (Math.hypot(x - b.x, z - b.z) < (r + b.r) * 0.9) return false; return true; };
    this.big = [];
    const spot = (r) => { for (let k = 0; k < 12; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.93, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, r)) return [x, z]; } return null; };
    // the giants and the big ones first (so the crumbs fill in around them), then a smooth ladder down to crumbs
    const ladder = [];
    this.lmN = 0; this.mainR = 0;
    if (this.hunt) {
      // the famous sights: the main one straight ahead and far off, the others out to the sides. All far too big at first.
      const H = this.hunt, ids = [...H.extras.slice(0, 2), H.main].filter((id) => THINGS[id]), n = ids.length;
      const size = (n === 3 ? [3.3, 4.5, 6.4] : n === 2 ? [4.1, 6.4] : [6.4]).map((v) => (H.easy ? v * 0.5 : v)), at = (H.center !== false ? [[0.55, -0.45], [-0.55, -0.45], [0, 0]] : [[0.62, 0.22], [-0.62, 0.22], [0, -0.6]]).slice(3 - n);
      ids.forEach((id, i) => {
        const r = U * size[i], x = at[i][0] * R, z = at[i][1] * R, main = i === n - 1, it = this.put(id, r, x, z, 0, { lm: true, main });
        it.mesh.rotation.y = H.center !== false && main ? 0 : Math.atan2(-x, -z); const big = id === 'chadsign' ? (H.center !== false ? 5.5 : 2.6) : main ? 2.1 : 1.7; it.mesh.scale.multiplyScalar(big); it.r *= 1.25; /* a wide flat sign looks tiny at its true radius */ this.big.push({ x, z, r: r * big }); this.lmN++; if (main) this.mainR = it.r;
        // a beam of light over each one, so they can be found from anywhere
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, r * 30, 10, 1, true), new THREE.MeshBasicMaterial({ color: main ? 0xffd23f : 0x9ff3ff, transparent: true, opacity: main ? 0.3 : 0.2, depthWrite: false, side: THREE.DoubleSide }));
        beam.position.set(x, r * 15, z); this.group.add(beam); it.beam = beam;
      });
      // a full ladder of sizes, crumbs to giants, so there is always something just small enough to glug next
      for (const [c, k] of [[4.9, 8], [3.5, 14], [2.4, 20], [1.6, 28], [1.05, 34]]) for (let j = 0; j < k; j++) ladder.push(U * c * (0.82 + rnd() * 0.4));
    } else {
    for (let k = 0; k < 6; k++) ladder.push(U * (2.2 + rnd() * 0.8));
    for (let k = 0; k < 10; k++) ladder.push(U * (1.5 + rnd() * 0.6));
    for (let k = 0; k < 16; k++) ladder.push(U * (0.9 + rnd() * 0.55));
    }
    for (const r of ladder) { const p = spot(r); if (!p) continue; const id = this.pick(r, rnd() < 0.5 && loc.length ? loc.concat(ground) : ground); this.big.push({ x: p[0], z: p[1], r }); this.put(id, r, p[0], p[1]); }
    // crumbs and middle-sized things, in clusters: lines, rings and little crowds to chain together
    const cluster = (id, r, k) => {
      const p = spot(r * 3); if (!p) return; const a0 = rnd() * TAU, shape = Math.floor(rnd() * 3), gap = r * 2.3 + U * 0.25;
      for (let i = 0; i < k; i++) {
        const j = 0.8 + rnd() * 0.45; let x, z;
        if (shape === 0) { x = p[0] + Math.cos(a0) * (i - k / 2) * gap; z = p[1] + Math.sin(a0) * (i - k / 2) * gap; }
        else if (shape === 1) { const a = a0 + i / k * TAU, d = gap * k / TAU + r; x = p[0] + Math.cos(a) * d; z = p[1] + Math.sin(a) * d; }
        else { const a = rnd() * TAU, d = Math.sqrt(rnd()) * gap * Math.sqrt(k) * 0.6; x = p[0] + Math.cos(a) * d; z = p[1] + Math.sin(a) * d; }
        if (free(x, z, r * j)) this.put(id, r * j, x, z);
      }
    };
    for (const id of force) for (let c = 0; c < 9; c++) cluster(id, U * (0.25 + rnd() * 0.45), 4 + Math.floor(rnd() * 3));
    let guard = 0;
    while (this.items.length < (this.hunt ? 470 : 340) && guard++ < 700) {
      const u = rnd(), r = U * (u < 0.62 ? 0.1 + rnd() * 0.42 : this.hunt ? 0.52 + rnd() * 0.5 : 0.52 + rnd() * 0.32), id = this.pick(r, rnd() < 0.45 && loc.length ? loc : ground);
      cluster(id, r, r < U * 0.5 ? 3 + Math.floor(rnd() * 5) : 1 + Math.floor(rnd() * 2));
    }
    // birds wheeling overhead: jump for them, or grow into them
    for (let f = 0; f < 3; f++) { const cx = (rnd() - 0.5) * R, cz = (rnd() - 0.5) * R, rad = U * (4 + rnd() * 4), y = U * (2.3 + f * 0.9), w = (0.5 + rnd() * 0.4) * (f % 2 ? 1 : -1);
      for (let j = 0; j < 6; j++) this.put('seagull', U * (0.3 + rnd() * 0.25), cx, cz, y, { orbit: { cx, cz, rad, a: j / 6 * TAU, w } }); }
    this.total = this.items.length;
  }

  update(dt, t) {
    const g = this.g, r = g.run, b = r.bonus, U = this.U;
    this.t += dt;
    if (this.endT >= 0) return this.ending(dt, t);
    r.time += dt; b.T -= dt;
    for (const [c, k] of this.puffs || []) c.visible = c.position.distanceToSquared(g.camera.position) > (k * 3.4) ** 2; // a rim cloud never sits on the lens
    if (this.endless) { this.wrapLand(); if (!this.shownT) { this.shownT = 1; const el = document.getElementById('hud-attempt'); if (el) el.textContent = 'NO CLOCK   ·   PAUSE TO FINISH'; } if (this.shownT === 1 && this.t > 5) { this.shownT = 2; const el = document.getElementById('hud-attempt'); if (el) el.textContent = ''; }
      if (this.last) b.goal.have = Math.max(b.goal.have, Math.min(99, r.r * 0.85 / (U * 4.5) * 100)); else { b.goal.have = Math.max(b.goal.have, clamp((r.r - U) / (U * 2.2), 0, 1) * 100); if (r.r >= U * 3.2) { g.freeTown(); return; } } }
    else { const n = Math.ceil(b.T); if (n !== this.shownT) { this.shownT = n; const el = document.getElementById('hud-attempt'); if (el) el.textContent = `⏱ ${n}s   ·   DRAG TO ROLL`; }
      if (n < b.said && (n === 20 || n === 10 || (n <= 5 && n > 0))) { b.said = n; g.fx.banner(n > 5 ? `${n} SECONDS LEFT!` : `${n}!`, 'combo'); sfx.jump(); } }
    if (b.T <= 0) { g.fx.banner(r.landmark ? 'STAGE CLEAR!' : b.goal.done ? "TIME'S UP!" : b.hunt ? "IT GOT AWAY! SIDE LANDMARKS GIVE +15s" : "TIME'S UP! SO CLOSE!", 'combo'); this.endT = 0; (r.landmark || b.goal.done ? sfx.win : sfx.bonk)(); return; }
    r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 6));
    const rad = r.rShown;
    // a joystick: Chad only rolls while you push. Drag your finger (or the arrow keys) the way you want him to go,
    // up is forward from the camera, down backs up, left and right roll sideways; let go and he stops.
    let ix = 0, iy = 0; if (g.keys.ArrowLeft || g.keys.KeyA) ix -= 1; if (g.keys.ArrowRight || g.keys.KeyD) ix += 1; if (g.keys.ArrowUp || g.keys.KeyW) iy += 1; if (g.keys.ArrowDown || g.keys.KeyS) iy -= 1;
    if (g.down && g.down.cx != null) { const dx = g.down.cx - g.down.x, dy = g.down.y - g.down.cy, m = Math.hypot(dx, dy); if (m > 14) { const k = Math.min(1, (m - 14) / 70) / m; ix += dx * k; iy += dy * k; } }
    r.steer = 0;
    { const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; } }
    if (Math.hypot(ix, iy) > 0.05) this.idleT = 0; else { this.idleT = (this.idleT || 0) + dt; if (this.idleT > 2.5) { this.idleT = -3.5; g.fx.banner('HOLD AND DRAG TO ROLL!', 'combo'); } }
    const push = Math.hypot(ix, iy), top = this.speed(r.r) * (r.boostT > 0 ? 1.4 : 1) * (g.fast ? 1.6 : 1);
    const fh = -Math.sin(this.camH), fhz = -Math.cos(this.camH), rx = Math.cos(this.camH), rz = -Math.sin(this.camH);
    const wx = (fh * iy + rx * ix) * top, wz = (fhz * iy + rz * ix) * top;
    this.vx = lerp(this.vx || 0, wx, 1 - Math.exp(-dt * (push > 0.05 ? 3.2 : 5))); this.vz = lerp(this.vz || 0, wz, 1 - Math.exp(-dt * (push > 0.05 ? 3.2 : 5)));
    r.boostT = Math.max(0, r.boostT - dt);
    const sp = Math.hypot(this.vx, this.vz);
    // Chad (and the camera, slowly) turn to face where he's rolling, unless he's backing up
    if (sp > 0.6 && iy > -0.35) { const want = Math.atan2(-this.vx, -this.vz); this.h += wrap(want - this.h) * Math.min(1, dt * 4 * Math.min(1, push + 0.2)); }
    r.lean = lerp(r.lean || 0, clamp(ix, -1, 1), Math.min(1, dt * 10));
    r.v = sp * (iy < -0.35 ? -1 : 1);
    r.invuln = Math.max(0, r.invuln - dt); r.comboT = Math.max(0, r.comboT - dt);
    this.x += this.vx * dt; this.z += this.vz * dt;
    // the cloud rim: it turns you gently back toward the middle
    if (!this.endless) { const d = Math.hypot(this.x, this.z), lim = this.R * 0.97 - rad * 0.5;
      if (d > lim) { this.x *= lim / d; this.z *= lim / d; const nx = this.x / d, nz = this.z / d, out = this.vx * nx + this.vz * nz; if (out > 0) { this.vx -= nx * out; this.vz -= nz * out; } this.rimT = 0.7; }
      this.rimT = Math.max(0, (this.rimT || 0) - dt);
      if (this.rimT > 0 && iy > 0.1) { const home = Math.atan2(this.x, this.z), k = 1 - Math.exp(-dt * 2.4), a = wrap(home - this.camH), b2 = wrap(home - this.h); if (Math.abs(a) > 0.5) { this.camH += a * k; this.h += b2 * k; } } } // holding forward at the edge swings Chad and the view back to the island, never a long slide along the clouds
    // jumping
    const grav = 30 * Math.max(1, rad / 1.5);
    if (r.jumpQ != null && r.time - r.jumpQ < 0.18 && r.grounded) { r.jumpQ = null; r.grounded = false; r.vy = Math.sqrt(2 * grav * (1.8 + rad * 1.5) * (g.pw.jump || 1)); r.squash = 0.45; sfx.jump(); }
    if (!r.grounded) { r.vy -= grav * dt; r.y += r.vy * dt; if (r.y <= rad) { r.y = rad; r.grounded = true; if (r.vy < -8) { r.squash = 0.4; g.fx.shake(0.2); } r.vy = 0; } } else r.y = rad;
    r.roll += r.v * dt / rad;
    // wedged between big things? after a second of pushing and getting nowhere, Chad squeezes through
    this.squeeze = Math.max(0, (this.squeeze || 0) - dt);
    if (push < 0.3 || Math.hypot(this.x - (this.stX ?? 1e9), this.z - (this.stZ ?? 1e9)) > rad * 0.8 + 0.4) { this.stX = this.x; this.stZ = this.z; this.stT = r.time; }
    else if (r.time - this.stT > 1.1 && !this.squeeze) { this.squeeze = 0.9; this.stT = r.time; r.squash = 0.4; g.fx.pop('SQUEEZE!', g.gob.position, 'trick'); sfx.gate && sfx.gate(); haptic(12); }
    // everything on the island
    for (const it of this.items) {
      if (it.eatT > 0) { g.swallowAnim(it, dt); continue; }
      if (!it.alive) continue;
      if (it.r > rad * 0.5) it.mesh.visible = !g.blocksView(it); // whatever stands between the camera and Chad steps out of the picture
      if (it.orbit) { const o = it.orbit; o.a += o.w * dt; it.x = o.cx + Math.cos(o.a) * o.rad; it.z = o.cz + Math.sin(o.a) * o.rad; it.mesh.position.set(it.x, it.y, it.z); it.mesh.rotation.y = -o.a + (o.w > 0 ? Math.PI : 0); }
      const dx = it.x - this.x, dz = it.z - this.z, d = Math.hypot(dx, dz);
      if (d > rad * 3 + it.r * 2 + 6) { continue; }
      if (it.live && !it.orbit) animateThing(it.mesh, dt, t, false);
      const dy = it.y + it.r - r.y;
      if (canEat(it.r, r.r)) { if (d < rad * 0.95 + it.r * 0.45 && (it.lm || Math.abs(dy) < rad + it.r)) { g.gulp(it); if (it.world) { r.mega = true; g.flash('#ffffff'); g.fx.shake(1.6); sfx.boom(); g.fx.banner('YOU GLUGGED THE WORLD!', 'combo'); this.finish(); } if (it.lm) { if (it.beam) it.beam.visible = false; g.huntGot(it); } } }
      else if (!it.orbit && !this.squeeze && d < rad + it.r * 0.7 && r.y - rad < it.r * 1.6) {
        // too big for now: Chad just stops against it (no bounce, no spin-round); steer away to roll on
        const nx = -dx / (d || 1), nz = -dz / (d || 1), into = -(this.vx * nx + this.vz * nz); // how fast Chad is rolling into it
        this.x = it.x + nx * (rad + it.r * 0.7); this.z = it.z + nz * (rad + it.r * 0.7);
        if (into > 0) { this.vx += nx * into; this.vz += nz * into; } // rolling into it: that part of the roll just stops, sliding along it still works
        if ((it.cool || 0) < this.t) { it.cool = this.t + 1.2; r.squash = 0.12; sfx.bonk ? sfx.bonk() : sfx.jump(); haptic(6); }
        if (r.time - (this.sayT || -9) > 2.5) { this.sayT = r.time; g.fx.pop(`TOO BIG!  Grow to ${sizeLabel(it.r / 0.85)}`, g.tmp2.set(it.x, it.r * 2 + rad, it.z), 'hurt'); }
      }
    }
    if (b.goal.kind === 'size') { const have = clamp((r.r - U) / (b.goal.to - U), 0, 1) * 100; if (have > b.goal.have) g.bonusCount(have - b.goal.have); }
    this.updateBoss(dt, rad);
    if (g.sizeMoment) g.sizeMoment();
    this.place(dt, t);
    this.cam(dt, 1);
    g.speedo(Math.abs(r.v)); g.pushHud(); g.pushTask();
  }
  place(dt, t, cheer = false) {
    const g = this.g, r = g.run, rad = r.rShown, gob = g.gob;
    r.squash = Math.max(0, r.squash - dt * 3.5);
    const sq = r.squash * Math.sin(r.squash * 12) * 0.3;
    gob.position.set(this.x, r.y, this.z); gob.rotation.y = this.h;
    setHeroSize(gob, rad); gob.scale.set(1 + sq, 1 - sq, 1 + sq); gob.visible = true;
    animateHero(gob, dt, t, { speed: r.v, lean: r.lean || 0, air: !r.grounded, roll: r.roll, cheer });
    const k = clamp(1 - (r.y - rad) / (6 + rad), 0.3, 1);
    g.shadow.visible = true; g.shadow.position.set(this.x, 0.04 * Math.max(1, this.U), this.z); g.shadow.scale.set(rad * k, 0.01, rad * k);
    g.placeLabel(this.x, r.y + rad, this.z, rad);
  }
  cam(dt, k) {
    const g = this.g, r = g.run, rad = r.rShown;
    this.camH += wrap(this.h - this.camH) * (1 - Math.exp(-dt * 3.2 * k));
    const fx = -Math.sin(this.camH), fz = -Math.cos(this.camH), back = 6.5 + rad * 4.1, up = 4.2 + rad * (3.1 + Math.min(2.4, rad * 0.16));
    g.tmp.set(this.x - fx * back, Math.max(r.y - rad, 0) + up, this.z - fz * back);
    g.camPos.lerp(g.tmp, 1 - Math.exp(-dt * 6 * k));
    g.tmp.set(this.x + fx * (8 + rad * 3.5), Math.max(0, r.y - rad) + 1.2 + rad * 0.6, this.z + fz * (8 + rad * 3.5));
    g.camLook.lerp(g.tmp, 1 - Math.exp(-dt * 8 * k));
    if (g.scene.fog) { g.scene.fog.near = this.R * 0.9 + rad * 10; g.scene.fog.far = this.R * 3.4 + rad * 40; }
    if (this.endless && g.scene.fog) { g.scene.fog.color.setHex(0xc9e4f6); g.scene.fog.near = this.R * 0.5 + back; g.scene.fog.far = this.R * 0.96 + back * 0.6; }
    g.camera.far = this.R * 9 + 600;
  }
  // time is up: Chad cheers while the camera swings round him, then the results
  ending(dt, t) {
    const g = this.g, r = g.run; this.endT += dt;
    r.v = lerp(r.v, 0, 1 - Math.exp(-dt * 3)); this.x += -Math.sin(this.h) * r.v * dt; this.z += -Math.cos(this.h) * r.v * dt;
    r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 6)); const rad = r.rShown;
    if (!r.grounded) { r.y = Math.max(rad, r.y - dt * (14 + rad * 5)); if (r.y <= rad) r.grounded = true; } else r.y = rad;
    for (const it of this.items) if (it.eatT > 0) g.swallowAnim(it, dt);
    this.place(dt, t, true);
    const a = this.h + Math.min(1, this.endT / 1.5) * Math.PI * 0.85, dist = 6 + rad * 4.5;
    g.tmp.set(this.x + Math.sin(a) * dist, r.y + rad * 1.3 + 2.5, this.z + Math.cos(a) * dist);
    g.camPos.lerp(g.tmp, 1 - Math.exp(-dt * 4));
    g.camLook.lerp(g.tmp2.set(this.x, r.y + rad * 0.6, this.z), 1 - Math.exp(-dt * 6));
    if (this.endT > 1.9 && g.phase === 'roam') { g.fx.burst(g.gob.position, [0xff3e6e, 0xffd23f, 0x39c5ff, 0x8fe03a, 0xffffff], 70, { speed: 8 + rad * 2, size: 0.2 + rad * 0.05, grav: 9, life: 1.4 }); g.finishRun(); }
  }
  dispose() { if (this.landTex) this.landTex.dispose(); this.group.removeFromParent(); this.group.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.id && o.geometry.dispose && (o.geometry.type !== 'BufferGeometry')) o.geometry.dispose(); }); }
}
