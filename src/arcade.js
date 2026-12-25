// The Arcade: three small games played with Chad on his ball.
//   longjump  roll down the ramp, steer over every booster, tap the meter at the lip, fly as far as you can
//   sumo      a ring in the sky: glug snacks to grow, bump the other balls off the edge, last one in wins
//   pinball   Chadball: Chad's ball is the pinball; tap left and right for the flippers
// Each game is a "custom mode" (see Game.startCustom): start(g), update(dt, t), pointer(kind, e), dispose(g).
// Scores are kept on this phone as a top ten per game (save.records). A world board needs the game to be online.
import * as THREE from '../vendor/three.module.min.js';
import { save, persist } from './save.js';
import { sfx, haptic } from './audio.js';
import { makeHero, setHeroSize, animateHero, makeThing } from './city-models.js';
import { THINGS } from './things.js';
import { textSprite } from './models.js';

const BOX = new THREE.BoxGeometry(1, 1, 1), OCT = new THREE.CylinderGeometry(1, 1, 1, 8);
const lam = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true }), bas = (c) => new THREE.MeshBasicMaterial({ color: c });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;

/** Keep a score in the top ten for a board. Returns the place it took (1 is best), or 0 if it missed the list. */
export function addRecord(board, v, lowWins = false) {
  const R = save.records || (save.records = {}), list = R[board] || (R[board] = []), e = { v: Math.round(v * 100) / 100, d: new Date().toISOString().slice(0, 10) };
  list.push(e); list.sort((a, b) => (lowWins ? a.v - b.v : b.v - a.v)); if (list.length > 10) list.length = 10; persist();
  return list.indexOf(e) + 1;
}
export const records = (board) => (save.records && save.records[board]) || [];
export const ARCADE = [
  { id: 'longjump', icon: '🚀', name: 'Long Jump', text: 'Roll down the ramp, hit every booster in a row, then tap at the top of the meter to launch. How far can Chad fly?', unit: ' m' },
  { id: 'sumo', icon: '🥋', name: 'Sumo Smash', text: 'Glug snacks to grow, then bump the other balls out of the ring. Last ball in wins.', unit: ' pts' },
  { id: 'pinball', icon: '🕹️', name: 'Chadball', text: 'Pinball with Chad as the ball. Tap the left or right side for the flippers. Three balls.', unit: ' pts' },
];

export class Arcade {
  constructor(kind, { onHud = () => {}, onEnd = () => {} } = {}) { this.kind = kind; this.onHud = onHud; this.onEnd = onEnd; this.t = 0; this.over = false; }
  box(m, sx, sy, sz, x, y, z, parent) { const o = new THREE.Mesh(BOX, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); (parent || this.group).add(o); return o; }
  hero(R) { const h = makeHero(save.hat || 'none'); setHeroSize(h, R); this.group.add(h); return h; }
  hud(main, sub = '', meter = -1) { this.onHud({ main, sub, meter }); }
  start(g) {
    this.g = g; const grp = this.group = new THREE.Group(); g.scene.add(grp);
    this.old = { bg: g.scene.background, fogN: g.scene.fog && g.scene.fog.near, fogF: g.scene.fog && g.scene.fog.far, fogC: g.scene.fog && g.scene.fog.color.getHex() };
    const sky = { longjump: 0x8fd8ff, sumo: 0xffc98a, pinball: 0x1b1440 }[this.kind];
    g.scene.background = new THREE.Color(sky); if (g.scene.fog) { g.scene.fog.color.set(sky); g.scene.fog.near = 160; g.scene.fog.far = 900; }
    this.camT = new THREE.Vector3(); this.look = new THREE.Vector3();
    this['start_' + this.kind](); this.update(0, 0); g.camPos.copy(this.camT); g.camLook.copy(this.look);
  }
  dispose(g) { this.group.removeFromParent(); g.scene.background = this.old.bg; if (g.scene.fog && this.old.fogN != null) { g.scene.fog.near = this.old.fogN; g.scene.fog.far = this.old.fogF; g.scene.fog.color.setHex(this.old.fogC); } }
  update(dt, t) { dt = Math.min(dt, 0.05); this.t += dt; this['update_' + this.kind](dt, this.t); const g = this.g, k = Math.min(1, dt * 5); g.camPos.lerp(this.camT, dt ? k : 1); g.camLook.lerp(this.look, dt ? k : 1); }
  pointer(kind, e) { const f = this['pointer_' + this.kind]; if (f) f.call(this, kind, e); }
  finish(score, text) { if (this.over) return; this.over = true; const def = ARCADE.find((a) => a.id === this.kind), place = score > 0 ? addRecord(this.kind, score) : 0; this.onEnd({ score, text, place, def }); }
  burst(x, y, z, cols, n = 10, o = {}) { const g = this.g; if (g.fx) g.fx.burst(g.tmp.set(x, y, z), cols, n, { speed: 6, size: 0.3, life: 0.6, ...o }); }

  // ------------------------------------------------------------------ LONG JUMP
  // The run goes along -z. rampY(s) is the height of the ramp s metres from the top: 200 m downhill, then a 30 m kicker.
  rampY(s) { return s < 200 ? 62 - 0.3 * s : 2 + (s - 200) * (s - 200) * 0.012; }
  start_longjump() {
    const W = 13, road = lam(0x3a3f5c), edge = lam(0xffd23f), grass = lam(0x7ed957);
    for (let s = 0; s < 230; s += 10) { const y0 = this.rampY(s), y1 = this.rampY(s + 10), ang = Math.atan2(y1 - y0, 10), len = Math.hypot(10, y1 - y0);
      const seg = this.box(s >= 200 ? lam(0xff5d8f) : road, W, 0.6, len + 0.1, 0, (y0 + y1) / 2 - 0.3, -(s + 5)); seg.rotation.x = ang;
      for (const sd of [-1, 1]) { const r = this.box(edge, 0.5, 1.2, len + 0.1, sd * (W / 2 + 0.25), (y0 + y1) / 2 + 0.1, -(s + 5)); r.rotation.x = ang; }
      if (s % 40 === 0) this.box(lam(0xcfd6e4), 1.4, (y0 + y1) / 2 + 40, 1.4, 0, (y0 + y1) / 4 - 20.6, -(s + 5)); }
    /* the boosters: one every 20 m, each in one of three lanes */
    this.pads = []; for (let i = 0; i < 9; i++) { const s = 22 + i * 20, lane = [0, 1, -1, 1, 0, -1, 0, 1, -1][i] * 4, y = this.rampY(s), g = new THREE.Group(); g.position.set(lane, y + 0.05, -s); g.rotation.x = Math.atan2(-0.3, 1);
      for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(BOX, bas(0x2ee6a6)); a.scale.set(2.6 - k * 0.7, 0.08, 0.7); a.position.z = -k * 0.9 + 0.9; g.add(a); } this.group.add(g); this.pads.push({ s, x: lane, g, hit: false }); }
    /* the landing field: a long lawn with a marker board every 25 m */
    this.box(grass, 90, 1, 1300, 0, -0.5, -230 - 650);
    for (let d = 25; d <= 1200; d += 25) { this.box(bas(d % 100 ? 0xffffff : 0xffd23f), 30, 0.06, d % 100 ? 0.5 : 1.2, 0, 0.04, -230 - d); if (d % 50 === 0) { const sp = textSprite(d + ' m', { size: 64 }); sp.scale.multiplyScalar(d % 100 ? 1.6 : 2.6); sp.position.set(17, 4, -230 - d); this.group.add(sp); } }
    { const best = (records('longjump')[0] || {}).v; if (best) { const f = this.box(bas(0xff3e6e), 30, 0.08, 0.9, 0, 0.06, -230 - best), sp = textSprite('YOUR BEST', { size: 64, color: '#ff8fb0' }); sp.scale.multiplyScalar(2); sp.position.set(-15, 5, -230 - best); this.group.add(sp); this.bestM = f; } }
    for (let i = 0; i < 26; i++) { const k = 6 + (i * 37 % 9); this.box(bas(0xffffff), k * 2.4, k * 0.7, k, (i % 2 ? 1 : -1) * (40 + (i * 53 % 80)), 30 + (i * 29 % 60), -i * 55); }
    this.dressLongjump(W);
    const R = 1.2; this.R = R; this.h = this.hero(R);
    this.j = { s: 0, x: 0, v: 14, chain: 0, best: 0, phase: 'ready', y: 0, vy: 0, vz: 0, z: 0, power: 0, mt: 0, roll: 0, trick: 0, steer: 0 };
    this.hud('TAP TO GO!', 'Steer over the green boosters');
  }
  /* The Long Jump stadium: ground under everything, a start gate and a launch arch, stands with a crowd by the kicker, fans and flags
     down the field, trees and houses along both sides, the landmarks Chad has glugged standing at every 100 m, hills behind, balloons above. */
  dressLongjump(W) {
    const G = this.group, rnd = (() => { let n = 9173; return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; }; })();
    const prop = (id, h, x, z, yaw = 0) => { if (!THINGS[id]) return null; let m; try { m = makeThing(id, 0); } catch (e) { return null; } const b = new THREE.Box3().setFromObject(m), k = h / Math.max(0.001, b.max.y - b.min.y); m.scale.multiplyScalar(k); m.position.set(x, -b.min.y * k, z); m.rotation.y = yaw; G.add(m); return m; };
    this.box(lam(0x69c94c), 900, 1, 2100, 0, -0.62, -700); /* the land all round, a shade darker than the lawn */
    this.box(lam(0x7ed957), 90, 1, 300, 0, -0.5, -80); /* lawn under the ramp */
    for (let z = 60; z > -1500; z -= 60) this.box(lam(0x72cf50), 90, 0.04, 30, 0, 0.02, z - 230); /* mown stripes */
    /* start gate at the top of the ramp, launch arch over the lip of the kicker */
    for (const [sAt, col, word] of [[16, 0xff5d8f, 'GO!'], [226, 0xffd23f, 'LAUNCH!']]) { const y = this.rampY(sAt);
      for (const sd of [-1, 1]) this.box(lam(0x3d3180), 1.2, 9, 1.2, sd * (W / 2 + 1.2), y + 4.5, -sAt);
      this.box(lam(col), W + 4.6, 2.2, 1.4, 0, y + 9.6, -sAt); const sp = textSprite(word, { size: 72 }); sp.scale.multiplyScalar(1.5); sp.position.set(0, y + 9.7, -sAt + 0.9); G.add(sp);
      for (let i = 0; i < 6; i++) this.box(bas(i % 2 ? 0xffffff : 0x1b1340), (W + 4.6) / 6, 0.5, 1.5, -(W + 4.6) / 2 + (i + 0.5) * (W + 4.6) / 6, y + 8.25, -sAt); }
    /* the crowd: box people in one batch, each its own colour */
    const spots = [], seat = (x, y, z) => spots.push([x, y, z]);
    for (const sd of [-1, 1]) { /* stepped stands either side of the kicker and the first stretch of the field */
      for (let t = 0; t < 5; t++) { this.box(lam(t % 2 ? 0x5a4fb0 : 0x4a3f9a), 5, 2 + t * 2.2, 190, sd * (W / 2 + 9 + t * 5), 1 + t * 1.1, -250);
        for (let z = -158; z > -342; z -= 2.2) if (rnd() < 0.86) seat(sd * (W / 2 + 9 + t * 5 + (rnd() - 0.5) * 3), 2 + t * 2.2, z + (rnd() - 0.5)); }
      this.box(lam(0xff5d8f), 1.2, 16, 192, sd * (W / 2 + 32.6), 8, -250); /* a tall back wall, open to the sky so the crowd shows */
      for (let z = -165; z >= -335; z -= 34) { this.box(lam(0x3d3180), 0.8, 24, 0.8, sd * (W / 2 + 33), 12, z); this.box(bas(0xfff6c8), 5, 2.4, 0.6, sd * (W / 2 + 31.5), 24, z); } /* floodlights */
      for (let z = -360; z > -1440; z -= 3.1) if (rnd() < 0.5) seat(sd * (17.5 + rnd() * 3), 0, z); /* fans along the rope, all the way down */
      this.box(lam(0xffffff), 0.3, 1.1, 1090, sd * 16.4, 0.55, -895); /* the rope fence */
    }
    { const n = spots.length, body = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ flatShading: true }), n), head = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ flatShading: true }), n), o = new THREE.Object3D(), c = new THREE.Color();
      const shirts = [0xff5d8f, 0xffd23f, 0x4fc8ff, 0x7ed957, 0xff8a3c, 0xb07aff, 0xffffff, 0xff4040], skins = [0xf2c9a0, 0xd9a273, 0xa9714b, 0x7a4f33, 0xffdcb8];
      spots.forEach(([x, y, z], i) => { const up = rnd() < 0.3 ? 0.35 : 0; o.position.set(x, y + 0.75 + up, z); o.scale.set(0.9, 1.5, 0.6); o.rotation.set(0, 0, 0); o.updateMatrix(); body.setMatrixAt(i, o.matrix); body.setColorAt(i, c.setHex(shirts[(rnd() * shirts.length) | 0]));
        o.position.set(x, y + 1.95 + up, z); o.scale.set(0.8, 0.8, 0.8); o.updateMatrix(); head.setMatrixAt(i, o.matrix); head.setColorAt(i, c.setHex(skins[(rnd() * skins.length) | 0])); });
      body.frustumCulled = head.frustumCulled = false; G.add(body, head); }
    /* a flag pole each side at every 100 m, in the colour of that mark */
    for (let d = 100; d <= 1200; d += 100) for (const sd of [-1, 1]) { const z = -230 - d, col = [0xff5d8f, 0x4fc8ff, 0xffd23f, 0x7ed957][(d / 100) % 4]; this.box(lam(0xe9ecf5), 0.35, 12, 0.35, sd * 16.4, 6, z); this.box(lam(col), 3.4, 2, 0.15, sd * 16.4 + 1.9, 10.8, z); }
    /* the glugged landmarks stand along the field, one at every 100 m; until there are enough, big buildings fill in */
    const won = Object.keys(save.gulpedia || {}).filter((id) => THINGS[id] && THINGS[id].lm), fill = ['tower', 'lighthouse', 'stadium', 'apartment', 'castle', 'ferris'];
    for (let i = 0; i < 12; i++) { const d = 100 * (i + 1), sd = i % 2 ? 1 : -1, id = won.length ? (i < won.length ? won[i] : fill[i % fill.length]) : fill[i % fill.length]; prop(id, 26 + (i % 3) * 5, sd * 46, -230 - d, sd > 0 ? -0.9 : 0.9); }
    /* trees and houses down both sides */
    for (let z = 40; z > -1500; z -= 21) for (const sd of [-1, 1]) { const r = rnd(), far = z > -150 ? 34 : 27; prop(r < 0.62 ? 'tree' : r < 0.86 ? 'house' : 'apartment', r < 0.62 ? 6 + rnd() * 5 : r < 0.86 ? 7.5 : 15, sd * (far + rnd() * 9 + (r >= 0.86 ? 34 : 0)), z + rnd() * 9, rnd() * 6.28); }
    /* stepped hills behind it all */
    for (let i = 0; i < 16; i++) { const sd = i % 2 ? 1 : -1, z = 120 - i * 105, w = 70 + rnd() * 60, hh = 26 + rnd() * 34, x = sd * (150 + rnd() * 60);
      for (let k = 0; k < 4; k++) this.box(lam([0x5fae4a, 0x6dba55, 0x8a93a8, 0xffffff][k]), w * (1 - k * 0.24), hh / 4, w * (1 - k * 0.24), x, hh / 8 + k * hh / 4, z); }
    /* hot-air balloons, built from boxes: they bob slowly */
    this.balloons = [];
    for (let i = 0; i < 9; i++) { const g = new THREE.Group(), col = [0xff5d8f, 0xffd23f, 0x4fc8ff, 0xb07aff, 0xff8a3c][i % 5], k = 3.2 + rnd() * 2.2;
      for (const [w, hh, y, c2] of [[0.62, 0.3, 1.25, col], [0.92, 0.36, 0.92, 0xffffff], [1, 0.5, 0.5, col], [0.86, 0.34, 0.1, 0xffffff], [0.58, 0.3, -0.2, col]]) { const b = new THREE.Mesh(BOX, lam(c2)); b.scale.set(w * 2, hh, w * 2); b.position.y = y; g.add(b); }
      const bk = new THREE.Mesh(BOX, lam(0x8a5a2b)); bk.scale.set(0.42, 0.3, 0.42); bk.position.y = -0.85; g.add(bk); for (const dx of [-0.17, 0.17]) { const rp = new THREE.Mesh(BOX, lam(0x3a2a1a)); rp.scale.set(0.04, 0.42, 0.04); rp.position.set(dx, -0.52, 0); g.add(rp); }
      g.scale.setScalar(k); g.position.set((i % 2 ? 1 : -1) * (28 + rnd() * 50), 26 + rnd() * 40, -120 - i * 150 - rnd() * 60); g.userData.y0 = g.position.y; g.userData.ph = rnd() * 6; G.add(g); this.balloons.push(g); }
  }
  pointer_longjump(kind, e) { const j = this.j;
    if (kind === 'down') { this.px0 = e.clientX; this.x0 = j.x; if (j.phase === 'ready') { j.phase = 'run'; sfx.boost(); } else if (j.phase === 'meter') { j.tapped = true; j.power = 1 - Math.abs(1 - 2 * ((j.mt * 0.8) % 1)); this.launch(); } else if (j.phase === 'fly' && this.t - (j.trT || 0) > 0.45) { j.trT = this.t; j.trick++; j.spin = 0.45; sfx.star(Math.min(2, j.trick - 1)); haptic(15); this.hud('', ['BACKFLIP!', 'BARREL ROLL!', 'HELICOPTER!'][j.trick % 3] + '  +' + j.trick * 2 + ' m'); } else if (j.phase === 'done' && this.t - j.doneT > 1.2) this.onEnd({ again: true }); }
    else if (kind === 'move' && this.px0 != null && (j.phase === 'run' || j.phase === 'fly')) j.x = clamp(this.x0 + (e.clientX - this.px0) / Math.min(this.g.w, 560) * 20, -5.4, 5.4);
    else if (kind === 'up') this.px0 = null; }
  launch() { const j = this.j, p = clamp(j.power, 0, 1), ang = (16 + 29 * p) * Math.PI / 180; j.phase = 'fly'; j.vy = j.v * Math.sin(ang) * 1.05; j.vz = j.v * Math.cos(ang); j.z = 230; j.y = this.rampY(230) + this.R; sfx.boost(); sfx.jump(); haptic(60); if (this.g.fx) this.g.fx.shake(0.7);
    this.hud(!j.tapped ? 'NO TAP: WEAK LAUNCH' : p > 0.93 ? 'PERFECT LAUNCH!' : p > 0.7 ? 'GREAT LAUNCH!' : p > 0.4 ? 'GOOD!' : 'WEAK...', 'Tap for tricks: each one adds metres'); }
  update_longjump(dt, t) { const j = this.j, h = this.h, R = this.R;
    if (j.phase === 'run') { j.v += (j.s < 200 ? 5 : -7) * dt; j.s += j.v * dt; j.roll += j.v * dt / R;
      for (const p of this.pads) if (!p.hit && !p.miss && j.s >= p.s - 1) { if (Math.abs(j.x - p.x) < 2.3) { p.hit = true; j.chain++; j.best = Math.max(j.best, j.chain); j.v += 3 + j.chain * 0.6; sfx.boost(); haptic(20); this.burst(j.x, this.rampY(p.s) + 1, -p.s, [0x2ee6a6, 0xffffff], 10); this.hud(j.chain > 1 ? j.chain + ' IN A ROW!' : 'ZOOM!', Math.round(j.v * 3.6) + ' km/h'); p.g.visible = false; } else if (j.s > p.s + 1.5) { p.miss = true; if (j.chain > 1) this.hud('MISSED!', 'chain broken'); j.chain = 0; } }
      if (j.s >= 218) { j.phase = 'meter'; j.mt = 0; this.hud('TAP NOW!', 'Stop the bar at the top', 0); haptic(30); sfx.star(1); }
    } else if (j.phase === 'meter') { /* slow motion up the kicker while the bar swings: up to 5 s to tap, about four slow swings */ j.mt += dt; j.s = Math.min(229.5, j.s + 2.2 * dt); const p = 1 - Math.abs(1 - 2 * ((j.mt * 0.8) % 1)); this.hud('TAP NOW!', 'Stop the bar at the top', p); if (j.mt > 5) { j.power = 0.1; this.launch(); } }
    else if (j.phase === 'fly') { j.vy -= 17 * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.roll += dt * 6; if (j.spin > 0) j.spin -= dt;
      if (j.y <= R) { j.y = R; j.phase = 'land'; j.dist = j.z - 230 + j.trick * 2; j.landT = t; j.vz *= 0.6; sfx.bonk ? sfx.bonk() : sfx.tick(); haptic(50); if (this.g.fx) this.g.fx.shake(0.6); this.burst(j.x, 0.5, -j.z, [0x7ed957, 0xffffff, 0xffd23f], 24, { speed: 9 }); }
      else this.hud('', Math.max(0, Math.round(j.z - 230)) + ' m'); }
    else if (j.phase === 'land') { j.vz = Math.max(0, j.vz - 26 * dt); j.z += j.vz * dt; j.roll += j.vz * dt / R; if (t - j.landT > 1.1) { j.phase = 'done'; j.doneT = t; const d = Math.round(j.dist * 10) / 10, old = (records('longjump')[0] || {}).v || 0; this.finish(d, `${d} m` + (d > old ? ' · NEW RECORD!' : '') + ` · best chain ${j.best} of 9`); } }
    for (const b of this.balloons || []) { b.position.y = b.userData.y0 + Math.sin(t * 0.6 + b.userData.ph) * 1.6; b.rotation.y = t * 0.12 + b.userData.ph; }
    const onRamp = j.phase === 'ready' || j.phase === 'run' || j.phase === 'meter', z = onRamp ? j.s : j.z, y = onRamp ? this.rampY(j.s) + R : j.y;
    h.position.set(j.x, y, -z); h.rotation.set(0, Math.PI, 0); if (j.spin > 0) { const f = (1 - j.spin / 0.45) * TAU, k = j.trick % 3; if (k === 1) h.rotation.x = f; else if (k === 2) h.rotation.z = f; else h.rotation.y = Math.PI + f * 2; }
    animateHero(h, dt, t, { speed: onRamp ? j.v : j.vz, air: j.phase === 'fly', roll: j.roll, cheer: j.phase === 'done' });
    const far = j.phase === 'fly' || j.phase === 'land' || j.phase === 'done';
    this.camT.set(j.x * 0.5 + (far ? 6 : 0), y + (far ? 7 : 5.5), -z + (far ? 16 : 13)); this.look.set(j.x * 0.6, y + 1, -z - (far ? 6 : 10));
  }

  // ------------------------------------------------------------------ SUMO SMASH
  start_sumo() {
    const RING = 17; this.ring0 = RING; this.ringR = RING;
    const plat = this.plat = new THREE.Group(); this.group.add(plat);
    { const top = new THREE.Mesh(OCT, lam(0xf4e3b1)); top.scale.set(RING, 1.2, RING); top.position.y = -0.6; top.rotation.y = TAU / 16; plat.add(top);
      const rim = new THREE.Mesh(OCT, lam(0xd9412f)); rim.scale.set(RING * 1.04, 0.9, RING * 1.04); rim.position.y = -0.9; rim.rotation.y = TAU / 16; plat.add(rim);
      const mid = new THREE.Mesh(OCT, bas(0xd9412f)); mid.scale.set(RING * 0.32, 0.05, RING * 0.32); mid.position.y = 0.03; mid.rotation.y = TAU / 16; plat.add(mid);
      const mid2 = new THREE.Mesh(OCT, bas(0xf4e3b1)); mid2.scale.set(RING * 0.27, 0.06, RING * 0.27); mid2.position.y = 0.035; mid2.rotation.y = TAU / 16; plat.add(mid2);
      const under = new THREE.Mesh(OCT, lam(0x8a5a2b)); under.scale.set(RING * 0.7, 30, RING * 0.7); under.position.y = -16; under.rotation.y = TAU / 16; plat.add(under); }
    for (let i = 0; i < 22; i++) { const k = 5 + (i * 37 % 8); this.box(bas(0xffffff), k * 2.4, k * 0.7, k, Math.cos(i * 2.4) * (50 + i * 3), -14 + (i * 13 % 20), Math.sin(i * 2.4) * (50 + i * 3)); }
    const cols = [0, 0xff5d8f, 0x4fd0ff, 0xb45cff], names = ['YOU', 'ROSIE', 'BLU', 'VIOLET'];
    this.balls = [0, 1, 2, 3].map((i) => { const a = TAU * i / 4 + Math.PI / 2, b = { i, x: Math.cos(a) * 10, z: Math.sin(a) * 10, vx: 0, vz: 0, r: 1.3, alive: true, y: 0, vy: 0, roll: 0, th: 0, name: names[i], ko: 0, aiT: 0, ax: 0, az: 0 };
      if (i === 0) b.m = this.hero(b.r); else { /* a rival: a blocky ball with a little square robot face */ const m = b.m = new THREE.Group(), body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), lam(cols[i], 0x111111)); m.add(body); const face = new THREE.Group(); m.add(face); b.face = face; b.body = body;
        const hd = new THREE.Mesh(BOX, lam(0xffffff)); hd.scale.set(0.9, 0.7, 0.5); hd.position.set(0, 1.25, 0); face.add(hd); for (const sx of [-0.22, 0.22]) { const e = new THREE.Mesh(BOX, bas(0x22283a)); e.scale.set(0.16, 0.22, 0.06); e.position.set(sx, 1.3, 0.28); face.add(e); const ear = new THREE.Mesh(BOX, lam(cols[i])); ear.scale.set(0.22, 0.3, 0.2); ear.position.set(sx * 1.6, 1.72, 0); face.add(ear); } this.group.add(m); }
      return b; });
    this.snacks = []; this.snT = 0; this.joy = { x: 0, y: 0 }; this.sT = 0; this.score = 0;
    this.hud('SUMO SMASH!', 'Drag to roll. Eat cubes to get heavy, then bump them off!');
  }
  pointer_sumo(kind, e) { if (kind === 'down') { this.p0 = { x: e.clientX, y: e.clientY }; if (this.over && this.t - this.overT > 1.2) this.onEnd({ again: true }); } else if (kind === 'move' && this.p0) { const dx = e.clientX - this.p0.x, dy = e.clientY - this.p0.y, d = Math.hypot(dx, dy), k = Math.min(1, d / 60); this.joy.x = d ? dx / d * k : 0; this.joy.y = d ? dy / d * k : 0; if (d > 80) { this.p0.x = e.clientX - dx / d * 80; this.p0.y = e.clientY - dy / d * 80; } } else if (kind === 'up') { this.p0 = null; this.joy.x = this.joy.y = 0; } }
  update_sumo(dt, t) { const B = this.balls, me = B[0];
    if (!this.over) { this.sT += dt; this.ringR = Math.max(4, this.ring0 - Math.max(0, this.sT - 12) * 0.2); const k = this.ringR / this.ring0; this.plat.scale.set(k, 1, k); }
    /* snacks: bright cubes that drop in; glugging one makes a ball bigger and heavier */
    this.snT -= dt; if (this.snT <= 0 && this.snacks.length < 7 && !this.over) { this.snT = 0.9; const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (this.ringR - 2), big = Math.random() < 0.18, m = this.box(bas(big ? 0xffd23f : [0xff5d8f, 0x2ee6a6, 0x4fd0ff, 0xff9a3c][this.snacks.length % 4]), big ? 1.1 : 0.7, big ? 1.1 : 0.7, big ? 1.1 : 0.7, Math.cos(a) * d, 9, Math.sin(a) * d); this.snacks.push({ m, big, y: 9 }); }
    for (let i = this.snacks.length - 1; i >= 0; i--) { const s = this.snacks[i]; s.y = Math.max(0.6, s.y - dt * 14); s.m.position.y = s.y + Math.sin(t * 4 + i) * 0.12; s.m.rotation.y += dt * 2; const d0 = Math.hypot(s.m.position.x, s.m.position.z);
      let got = d0 > this.ringR + 0.5; if (!got) for (const b of B) if (b.alive && s.y < 1.5 && Math.hypot(b.x - s.m.position.x, b.z - s.m.position.z) < b.r + 0.6) { b.r = Math.min(3.4, b.r + (s.big ? 0.34 : 0.13)); if (b.i === 0) { setHeroSize(b.m, b.r); this.score += s.big ? 30 : 10; sfx.pop ? sfx.pop() : sfx.tick(); haptic(10); } got = true; break; }
      if (got) { s.m.removeFromParent(); this.snacks.splice(i, 1); } }
    for (const b of B) { if (!b.alive) continue;
      if (b.fall) { b.vy -= 30 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.y < -40) { b.alive = false; b.m.visible = false; } }
      else { let ax = 0, az = 0;
        if (b.i === 0) { ax = this.joy.x; az = this.joy.y; const d0 = Math.hypot(b.x, b.z) || 1, out = (ax * b.x + az * b.z) / d0; if (out > 0 && d0 > this.ringR - 4) { /* the rim holds you back: your own steering never rolls you off, only a bump does */ const k = clamp((d0 - this.ringR + 4) / 3, 0, 1) * out; ax -= b.x / d0 * k; az -= b.z / d0 * k; const vo = (b.vx * b.x + b.vz * b.z) / d0; if (vo > 0 && !(b.hitT > this.t - 0.9)) { const br = Math.min(vo, vo * 9 * k * dt); b.vx -= b.x / d0 * br; b.vz -= b.z / d0 * br; } } }
        else { b.aiT -= dt; if (b.aiT <= 0) { b.aiT = 0.25 + Math.random() * 0.3; let tx = 0, tz = 0; const d0 = Math.hypot(b.x, b.z);
            if (d0 > this.ringR * 0.72) { tx = -b.x; tz = -b.z; } /* too near the edge: head for the middle */
            else { let best = null, bd = 1e9; for (const o of B) if (o !== b && o.alive && !o.fall && this.sT > 6) { /* the first seconds are for snacks: nobody hunts yet */ const d = Math.hypot(o.x - b.x, o.z - b.z) - (o.r < b.r ? 4 : 0); if (d < bd) { bd = d; best = o; } } let sn = null, sd = 1e9; for (const s of this.snacks) { const d = Math.hypot(s.m.position.x - b.x, s.m.position.z - b.z); if (d < sd) { sd = d; sn = s; } }
              if (sn && (sd < bd * 0.8 || (best && best.r > b.r + 0.3))) { tx = sn.m.position.x - b.x; tz = sn.m.position.z - b.z; } else if (best) { tx = best.x - b.x; tz = best.z - b.z; } }
            const d = Math.hypot(tx, tz) || 1; b.ax = tx / d * 0.8; b.az = tz / d * 0.8; } ax = b.ax; az = b.az; }
        const acc = 26 / (0.7 + b.r * 0.3); b.vx += ax * acc * dt; b.vz += az * acc * dt; const f = Math.exp(-(b.i === 0 ? (Math.hypot(ax, az) < 0.05 ? 5.5 : 2.1) : 1.5) * dt); /* let go and you brake */ b.vx *= f; b.vz *= f; b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.i === 0 && !this.saved && Math.hypot(b.x, b.z) > this.ringR + b.r * 0.15) { /* the first fall is forgiven: back to the middle, everyone else knocked away */ this.saved = true; b.x = b.z = b.vx = b.vz = 0; this.safeT = this.sT + 2.5; for (const o of B) if (o !== b && o.alive && !o.fall) { const d = Math.hypot(o.x, o.z) || 1; if (d < 6) { o.x = o.x / d * 6; o.z = o.z / d * 6; } } this.hud('SECOND CHANCE!', 'Next fall and you are out. Let go to brake!'); this.hudT = this.t + 2; haptic(60); sfx.bonk ? sfx.bonk() : sfx.tick(); }
        if (Math.hypot(b.x, b.z) > this.ringR + b.r * 0.15) { b.fall = true; b.vy = 2; sfx.bonk ? sfx.bonk() : sfx.tick(); const by = b.lastHit; if (by && by.alive && this.t - b.hitT < 3) { by.ko++; if (by.i === 0) { this.score += 100; haptic(60); this.hud('KNOCKOUT!', b.name + ' is out  +100'); } } if (b.i === 0) this.hud('OH NO!', 'You fell off'); } }
      const sp = Math.hypot(b.vx, b.vz); if (sp > 0.4) b.th = Math.atan2(b.vx, b.vz); b.roll += sp * dt / b.r;
      b.m.position.set(b.x, b.y + b.r, b.z); if (b.i === 0) { b.m.rotation.y = b.th; animateHero(b.m, dt, t, { speed: sp, roll: b.roll, air: !!b.fall }); } else { b.body.scale.setScalar(b.r); b.body.rotation.x = b.roll; b.body.rotation.y = b.th; b.face.scale.setScalar(b.r); b.face.rotation.y = b.th; } }
    /* bumps: the heavier, faster ball sends the other one flying */
    for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) { const a = B[i], b = B[k]; if (!a.alive || !b.alive || a.fall || b.fall) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001, min = a.r + b.r; if (d >= min) continue;
      const nx = dx / d, nz = dz / d, ma = a.r * a.r * a.r, mb = b.r * b.r * b.r, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, ov = min - d; a.x -= nx * ov * mb / (ma + mb); a.z -= nz * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.z += nz * ov * ma / (ma + mb);
      if (rel > 0) { const J = (2.5 * rel + 5) / (1 / ma + 1 / mb); const kb = i === 0 && this.sT < (this.safeT || 0) ? 0 : i === 0 && this.sT < 12 ? 0.45 : 1; /* a new player is hard to shove at first */ a.vx -= J / ma * nx * kb; a.vz -= J / ma * nz * kb; b.vx += J / mb * nx; b.vz += J / mb * nz; a.lastHit = b; b.lastHit = a; a.hitT = b.hitT = this.t; if (rel > 4) { this.burst((a.x + b.x) / 2, 1.5, (a.z + b.z) / 2, [0xffffff, 0xffd23f], 8); if (a.i === 0) { haptic(25); sfx.bonk ? sfx.bonk() : sfx.tick(); } } } }
    const left = B.filter((b) => b.alive && !b.fall);
    if (!this.over && (me.fall || !me.alive || (left.length === 1 && left[0] === me))) { const won = !me.fall && me.alive; if (won) this.score += 300 + Math.max(0, Math.round(60 - this.sT)) * 2; this.overT = this.t; this.finish(this.score, won ? `YOU WIN! ${this.score} points · ${me.ko} knockouts` : `Out in ${['', '', '2nd', '3rd', '4th'][left.length + 1] || '4th'} place · ${this.score} points`); }
    else if (!this.over && this.t > 4.5 && this.t > (this.hudT || 0)) this.hud('', `${this.score} pts · ${left.length} left`);
    this.camT.set(me.alive ? me.x * 0.35 : 0, 25, (me.alive ? me.z * 0.35 : 0) + 23); this.look.set(me.alive ? me.x * 0.45 : 0, 0, me.alive ? me.z * 0.45 : 0);
  }

  // ------------------------------------------------------------------ CHADBALL (pinball)
  // Flat physics on (x, z): z grows towards the player, the "floor" pulls the ball that way. Walls are line segments.
  start_pinball() {
    const W = 10, TOP = -17, wall = lam(0xff5d8f, 0x3a0a22), rail = lam(0x4fd0ff, 0x0a2a3a);
    this.box(lam(0x2a2170), W * 2 + 1.4, 1, 36, 0, -0.5, 0); this.box(lam(0x3b2f95), W * 2, 0.04, 34, 0, 0.02, -0.5);
    for (let i = 0; i < 40; i++) this.box(bas(i % 3 ? 0xfff6c0 : 0x8fe8ff), 0.5, 0.5, 0.5, (Math.sin(i * 12.9) * 43758.5 % 1) * 80, -12 - (i * 7 % 20), (Math.sin(i * 78.2) * 12345.6 % 1) * 70).rotation.z = Math.PI / 4;
    /* each wall: [x0, z0, x1, z1] */
    this.walls = [[-W, TOP, W, TOP], [-W, TOP, -W, 9], [W, TOP, W, 9], [-W, TOP + 5, -W + 5, TOP], [W, TOP + 5, W - 5, TOP], [-W, 9, -4.2, 13.4], [W, 9, 4.2, 13.4], [-6.6, 1, -6.6, 6.5], [6.6, 1, 6.6, 6.5]];
    for (const [x0, z0, x1, z1] of this.walls) { const len = Math.hypot(x1 - x0, z1 - z0), m = this.box(Math.abs(x0) === W && x0 === x1 ? wall : rail, len + 0.5, 1.6, 0.5, (x0 + x1) / 2, 0.8, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); }
    this.bumpers = [[-4.2, -9, 1.6, 0xffd23f], [4.2, -9, 1.6, 0x2ee6a6], [0, -4.5, 1.8, 0xff5d8f], [-5.6, -2.6, 1.0, 0x4fd0ff], [5.6, -2.6, 1.0, 0xb45cff], [0, -13, 1.2, 0xffffff]].map(([x, z, r, c]) => { const m = new THREE.Mesh(OCT, lam(c, new THREE.Color(c).multiplyScalar(0.3).getHex())); m.scale.set(r, 1.8, r); m.position.set(x, 0.9, z); this.group.add(m); const cap = new THREE.Mesh(OCT, bas(0xffffff)); cap.scale.set(r * 0.6, 0.2, r * 0.6); cap.position.set(x, 1.9, z); this.group.add(cap); return { x, z, r, m, t: 0 }; });
    this.flips = [-1, 1].map((sd) => { const g = new THREE.Group(); g.position.set(sd * 4.2, 0.6, 13.4); const m = new THREE.Mesh(BOX, lam(0xffd23f, 0x4a3a00)); m.scale.set(2.8, 1, 0.8); m.position.x = -sd * 1.4; g.add(m); this.group.add(g); return { sd, g, a: 0, on: false, w: 0 }; });
    this.stars = []; this.mult = 1; this.pR = 0.95; this.h = this.hero(this.pR); this.pb = null; this.ballsLeft = 3; this.score = 0; this.serveT = 0.8;
    { /* a bright disc under the glass ball, so the eye never loses it */ const d = this.disc = new THREE.Mesh(OCT, bas(0xffffff)); d.scale.set(1.3, 0.05, 1.3); this.group.add(d); const d2 = this.disc2 = new THREE.Mesh(OCT, bas(0xff3e9e)); d2.scale.set(1.05, 0.06, 1.05); this.group.add(d2); } this.camT.set(0, 30, 20); this.look.set(0, 0, -1.6); this.hud('CHADBALL!', 'Tap left or right to flip. Every hit makes points grow!');
  }
  pointer_pinball(kind, e) { if (kind === 'down') { if (this.over) { if (this.t - this.overT > 1.2) this.onEnd({ again: true }); return; } const f = this.flips[e.clientX < this.g.w / 2 ? 0 : 1]; if (!f.on) { f.on = true; sfx.tick(); haptic(8); } } else if (kind === 'up') for (const f of this.flips) f.on = false; }
  /* the flipper's free end, for its current swing (a = 0 resting and pointing down, a = 1 fully up) */
  flipTip(f) { const ang = (0.42 - 0.95 * f.a), L = 2.8; return [f.sd * 4.2 - f.sd * Math.cos(ang) * L, 13.4 + Math.sin(ang) * L]; }
  hitSeg(b, x0, z0, x1, z1, rad, bounce, kick) { const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz, u = clamp(((b.x - x0) * dx + (b.z - z0) * dz) / l2, 0, 1), cx = x0 + dx * u, cz = z0 + dz * u, ex = b.x - cx, ez = b.z - cz, d = Math.hypot(ex, ez) || 0.001; if (d >= rad) return false;
    const nx = ex / d, nz = ez / d; b.x = cx + nx * rad; b.z = cz + nz * rad; const vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= (1 + bounce) * vn * nx; b.vz -= (1 + bounce) * vn * nz; } if (kick) { b.vx += nx * kick * u; b.vz += nz * kick * u; } return true; }
  update_pinball(dt, t) { const h = this.h;
    for (const f of this.flips) { const to = f.on ? 1 : 0, old = f.a; f.a = clamp(f.a + Math.sign(to - f.a) * dt * 11, 0, 1); f.w = (f.a - old) / Math.max(dt, 1e-3); f.g.rotation.y = f.sd * (0.42 - 0.95 * f.a); }
    for (const b of this.bumpers) { b.t = Math.max(0, b.t - dt * 4); b.m.scale.set(b.r * (1 + b.t * 0.25), 1.8, b.r * (1 + b.t * 0.25)); }
    if (this.stars.length < 4 && !this.over && Math.random() < dt * 0.8) { const x = (Math.random() - 0.5) * 15, z = -14 + Math.random() * 18, m = this.box(bas(0xffe45c), 0.7, 0.7, 0.25, x, 1, z); m.rotation.z = Math.PI / 4; this.stars.push({ x, z, m }); }
    for (const s of this.stars) s.m.rotation.y += dt * 3;
    this.disc.visible = this.disc2.visible = !!this.pb;
    if (!this.pb && !this.over) { this.serveT -= dt; h.visible = false; if (this.serveT <= 0) { this.mult = 1; this.pbT = this.t; this.pb = { x: (Math.random() - 0.5) * 6, z: -15, vx: (Math.random() - 0.5) * 8, vz: 4, roll: 0 }; h.visible = true; this.hud('', `${this.score} pts · ×${this.mult} · ball ${4 - this.ballsLeft} of 3`); } }
    const b = this.pb; if (b) { const N = 5, sdt = dt / N, R = this.pR;
      for (let n = 0; n < N; n++) { b.vz += (23 + Math.min(28, (this.t - this.pbT) * 0.5)) * sdt; /* it slowly gets faster, so every ball ends */ b.x += b.vx * sdt; b.z += b.vz * sdt;
        for (const w of this.walls) this.hitSeg(b, w[0], w[1], w[2], w[3], R + 0.25, 0.55, 0);
        for (const f of this.flips) { const [tx, tz] = this.flipTip(f); if (this.hitSeg(b, f.sd * 4.2, 13.4, tx, tz, R + 0.4, 0.3, f.w > 0 ? 34 : 0) && f.w > 0) { sfx.jump(); if (this.t - (this.flipT || -9) > 0.35) { this.flipT = this.t; this.mult = Math.min(8, this.mult + 1); haptic(20); this.burst(b.x, 1.5, b.z, [0x5ff6ff, 0xffffff], 10); this.hud(`×${this.mult}!`, `${this.score} pts · ×${this.mult} · ball ${4 - this.ballsLeft} of 3`); } } }
        for (const bp of this.bumpers) { const dx = b.x - bp.x, dz = b.z - bp.z, d = Math.hypot(dx, dz) || 0.001; if (d < bp.r + R) { const nx = dx / d, nz = dz / d; b.x = bp.x + nx * (bp.r + R); b.z = bp.z + nz * (bp.r + R); const sp = Math.max(this.mult > 1 ? 17 : 11, Math.hypot(b.vx, b.vz) * 0.9); b.vx = nx * sp; b.vz = nz * sp; bp.t = 1; this.score += this.mult > 1 ? 25 * this.mult : 10; /* the big points come from your own flips */ sfx.star(0); haptic(12); this.burst(b.x, 1.5, b.z, [0xffffff, 0xffd23f], 6); this.hud('', `${this.score} pts · ×${this.mult} · ball ${4 - this.ballsLeft} of 3`); } }
        const sp = Math.hypot(b.vx, b.vz); if (sp > 46) { b.vx *= 46 / sp; b.vz *= 46 / sp; } }
      for (let i = this.stars.length - 1; i >= 0; i--) { const s = this.stars[i]; if (Math.hypot(b.x - s.x, b.z - s.z) < R + 0.7) { s.m.removeFromParent(); this.stars.splice(i, 1); this.score += 50 * this.mult; sfx.star(1); this.hud('', `${this.score} pts · ×${this.mult} · ball ${4 - this.ballsLeft} of 3`); } }
      b.roll += Math.hypot(b.vx, b.vz) * dt / R; this.disc.position.set(b.x, 0.08, b.z); this.disc2.position.set(b.x, 0.1, b.z); h.position.set(b.x, R, b.z); h.rotation.y = Math.atan2(b.vx, b.vz); animateHero(h, dt, t, { speed: Math.hypot(b.vx, b.vz), roll: b.roll });
      if (b.z > 17.5 && this.t - this.pbT < 7 && !this.freeBall) { this.pb = null; this.freeBall = true; this.serveT = 0.8; this.hud('BALL SAVED!', 'Tap when it reaches a flipper'); }
      else if (b.z > 17.5) { this.pb = null; this.ballsLeft--; sfx.bonk ? sfx.bonk() : sfx.tick(); haptic(40); if (this.ballsLeft <= 0) { this.overT = this.t; const old = (records('pinball')[0] || {}).v || 0; this.finish(this.score, `${this.score} points` + (this.score > old ? ' · NEW RECORD!' : '')); } else { this.serveT = 1; this.hud('BALL LOST', `${this.ballsLeft} left`); } } }
  }
}
