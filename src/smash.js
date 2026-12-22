// The finish: Gob is hurled into a block fort full of Grumps. Rigid-body physics by cannon-es.
import * as THREE from '../vendor/three.module.min.js';
import * as CANNON from '../vendor/cannon-es.js';
import { geo, mat, makeGrump, makeGob } from './models.js';
import { FLAVORS, FORMS } from './data.js';
import { sfx, haptic } from './audio.js';

const BLOCK = {
  wood:  { color: 0xc98a4b, density: 1.0 },
  stone: { color: 0x9aa3ad, density: 2.2 },
  ice:   { color: 0xa8e6ff, density: 0.6, opts: { transparent: true, opacity: 0.8 } },
};
const TOWERS = [1, 2, 2, 3, 3, 4], FLOORS = [1, 1, 2, 2, 3, 3];

export class Smash {
  constructor(game) { this.game = game; this.group = new THREE.Group(); game.scene.add(this.group); }

  begin({ pos, vel, m, power, def, aimOffset }) {
    const g = this.game;
    this.m = m; this.power = power; this.def = def;
    this.t = 0; this.phase = 'fly'; this.hitT = 0; this.stop = 0; this.used = false; this.done = false; this.freezeT = -1; this.slamArmed = false;
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
    this.world.allowSleep = true;
    this.world.solver.iterations = 9;
    this.world.defaultContactMaterial.friction = 0.55;
    this.world.defaultContactMaterial.restitution = 0.05;
    this.blocks = []; this.grumps = []; this.minis = [];
    const n = Math.max(1, Math.min(6, def.fort || 1)), towers = TOWERS[n - 1], floors = FLOORS[n - 1];
    const F = this.F = new THREE.Vector3(pos.x - aimOffset, pos.y - 3.2, pos.z - 30);
    this.fw = towers * 3.2; this.fh = floors * 2 + 1.5 + (def.boss ? 2 : 0);
    // island
    const plat = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(this.fw / 2 + 4, 0.5, 5.5)) });
    plat.position.set(F.x, F.y - 0.5, F.z); this.world.addBody(plat); this.plat = plat;
    const top = new THREE.Mesh(geo.box, mat(0x6fd35a)); top.scale.set(this.fw + 8, 1, 11); top.position.set(F.x, F.y - 0.5, F.z); this.group.add(top);
    const lip = new THREE.Mesh(geo.box, mat(0x4fb548)); lip.scale.set(this.fw + 8.6, 0.5, 11.6); lip.position.set(F.x, F.y - 0.9, F.z); this.group.add(lip);
    for (let k = 0; k < 9; k++) { const c = new THREE.Group(), n = 3 + (k % 3); for (let j = 0; j < n; j++) { const b = new THREE.Mesh(geo.sphereLo, mat(0xffffff)); const r = 1.4 + Math.random() * 1.6; b.scale.set(r * 1.3, r * 0.8, r); b.position.set(j * 2 - n, Math.random() * 0.8, Math.random()); c.add(b); } const a = (k / 9) * Math.PI * 2 + 0.4; c.position.set(F.x + Math.cos(a) * (16 + (k % 4) * 5), F.y - 5 + (k % 5) * 2.4, F.z - 6 + Math.sin(a) * (12 + (k % 3) * 6)); this.group.add(c); }
    for (const sx of [-1, 1]) { const pole = new THREE.Mesh(geo.cyl, mat(0xffffff)); pole.scale.set(0.09, 3.4, 0.09); pole.position.set(F.x + sx * (this.fw / 2 + 2.8), F.y + 1.7, F.z - 3.6); this.group.add(pole); const flag = new THREE.Mesh(geo.box, mat(0x8d7bb5)); flag.scale.set(1.1, 0.7, 0.05); flag.position.set(F.x + sx * (this.fw / 2 + 2.8) + 0.6, F.y + 3.0, F.z - 3.6); this.group.add(flag); }
    const under = new THREE.Mesh(geo.cone, mat(0x9a6a3a)); under.scale.set(this.fw / 2 + 4, 6, 5.5); under.rotation.x = Math.PI; under.position.set(F.x, F.y - 4, F.z); this.group.add(under);
    // towers
    for (let k = 0; k < towers; k++) {
      const x = F.x + (k - (towers - 1) / 2) * 3.2, mid = k === Math.floor((towers - 1) / 2);
      const fl = floors + (def.boss && mid ? 1 : 0);
      for (let f = 0; f < fl; f++) {
        const by = F.y + f * 1.9, pm = def.iceFort ? 'ice' : (f === 0 && n > 3 ? 'stone' : 'wood');
        for (const sx of [-1, 1]) this.addBox(0.22, 0.8, 0.62, x + sx * 1.05, by + 0.8, F.z, pm);
        this.addBox(1.45, 0.15, 0.8, x, by + 1.75, F.z, def.iceFort ? 'ice' : 'wood');
        this.addGrump(x, by + 0.42, F.z, false);
      }
      this.addGrump(x, F.y + fl * 1.9 + (def.boss && mid ? 0.7 : 0.42), F.z, def.boss && mid);
    }
    this.total = this.grumps.length; this.out = 0;
    // Gob
    const r = g.radius(m);
    this.r = r;
    const body = new CANNON.Body({ mass: 4 + m * 0.55, shape: new CANNON.Sphere(r), linearDamping: 0.03, angularDamping: 0.3 });
    body.position.set(pos.x, pos.y, pos.z);
    const T = 1.2, target = new THREE.Vector3(F.x + aimOffset * 0.9, F.y + Math.min(this.fh * 0.45, 2.6), F.z);
    body.velocity.set((target.x - pos.x) / T, (target.y - pos.y + 0.5 * 22 * T * T) / T, (target.z - pos.z) / T);
    body.angularVelocity.set(-8, 0, 0);
    this.world.addBody(body); this.gob = body;
    body.addEventListener('collide', (e) => this.onHit(e));
    if (power === 'yuck') { body.velocity.scale(0.72, body.velocity); }
  }
  addBox(hx, hy, hz, x, y, z, type) {
    const b = BLOCK[type], mass = hx * hy * hz * 8 * b.density;
    const body = new CANNON.Body({ mass, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), sleepSpeedLimit: 0.4, sleepTimeLimit: 0.3 });
    body.position.set(x, y, z); body.sleep(); this.world.addBody(body);
    const mesh = new THREE.Mesh(geo.box, mat(b.color, b.opts || {})); mesh.scale.set(hx * 2, hy * 2, hz * 2); this.group.add(mesh);
    const blk = { body, mesh, type, dead: false };
    this.blocks.push(blk);
    return blk;
  }
  addGrump(x, y, z, boss) {
    const s = boss ? 1.5 : 0.8, body = new CANNON.Body({ mass: boss ? 5 : 0.9, shape: new CANNON.Box(new CANNON.Vec3(s / 2, s / 2, s / 2)), sleepSpeedLimit: 0.4, sleepTimeLimit: 0.3 });
    body.position.set(x, y + (boss ? 0.35 : 0), z); body.sleep(); this.world.addBody(body);
    const mesh = makeGrump(boss); mesh.scale.setScalar(s); this.group.add(mesh);
    const gr = { body, mesh, start: new THREE.Vector3(x, body.position.y, z), out: false, boss, dead: false };
    this.grumps.push(gr); this.blocks.push(gr);
    return gr;
  }
  onHit(e) {
    if (this.phase !== 'fly') { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 6 && this.t - this.hitT > 0.12) { sfx.impact(v / 20); this.hitT = this.t; } if (this.slamArmed && e.body === this.plat) this.slam(); return; }
    this.phase = 'hit'; this.hitT = this.t; this.stop = 0.07;
    const p = this.game.gob.position;
    this.game.fx.shake(0.5 + Math.min(1.2, this.m / 40)); sfx.impact(1); haptic(40);
    this.game.fx.burst(p, [0xffffff, 0xffe04a, 0xc98a4b], 26, { speed: 11, size: 0.3, life: 0.9 });
    if (!this.used) this.doPower(true);
  }
  tap() { if (!this.used && (this.phase === 'fly' || (this.phase === 'hit' && this.t - this.hitT < 0.25))) { this.doPower(false); return true; } return false; }

  doPower(auto) {
    this.used = true;
    const g = this.game, fx = g.fx, gp = this.gob.position, p = new THREE.Vector3(gp.x, gp.y, gp.z), power = this.power;
    const formBoost = FORMS[g.formId] && FORMS[g.formId].flavor === power ? 1 + 0.2 * (FORMS[g.formId].stage - 1) : 1;
    const near = p.distanceTo(this.F) < this.fw / 2 + 5.5;
    const k = (auto ? 0.75 : near ? 1.15 : 0.9) * formBoost;
    if (!power) return;
    if (!auto) fx.banner(near ? `${FLAVORS[power].power}!` : `${FLAVORS[power].power}… early`, power);
    else if (power !== 'yuck') fx.banner(FLAVORS[power].power, power);
    if (power === 'spicy') {
      const R = (4.2 + Math.sqrt(this.m) * 0.32) * k;
      for (const b of this.blocks) this.blast(b.body, p, R, 20 * k, 7);
      fx.burst(p, [0xff4b2b, 0xffb300, 0xffe04a, 0x333333], 70, { speed: 16, size: 0.5, life: 1.0, grav: 6 });
      fx.shake(1.5); sfx.boom(); haptic(80); g.flash('#ffb300');
    } else if (power === 'frosty') {
      const R = (4.6 + Math.sqrt(this.m) * 0.3) * k;
      for (const b of this.blocks) if (!b.start && this.dist(b.body, p) < R) { b.frozen = true; b.mesh.material = mat(0xd6f4ff, { transparent: true, opacity: 0.85 }); }
      this.freezeT = this.t + 0.32; this.freezeP = p; this.freezeR = R;
      fx.burst(p, [0xffffff, 0x4fc8ff, 0xd6f4ff], 50, { speed: 12, size: 0.3, life: 0.9, grav: 3 });
      sfx.freeze(); g.flash('#bfefff');
    } else if (power === 'sweet') {
      const v = this.gob.velocity;
      for (const s of [-1, 1]) {
        const body = new CANNON.Body({ mass: this.gob.mass * 0.55, shape: new CANNON.Sphere(this.r * 0.62), linearDamping: 0.03 });
        body.position.set(gp.x + s * this.r * 0.9, gp.y, gp.z);
        const a = s * 0.32 * k, c = Math.cos(a), sn = Math.sin(a);
        body.velocity.set(v.x * c - v.z * sn, v.y + 1.5, v.x * sn + v.z * c);
        body.velocity.scale(1.2, body.velocity);
        this.world.addBody(body);
        const mesh = makeGob(g.formId, 'none'); mesh.scale.setScalar(this.r * 0.62); this.group.add(mesh);
        this.minis.push({ body, mesh });
      }
      this.gob.velocity.scale(1.25, this.gob.velocity);
      fx.burst(p, [0xff6fc3, 0xffffff, 0xffe04a, 0x39c5ff], 40, { speed: 9, size: 0.25 });
      sfx.rush(); g.flash('#ffc2e8');
    } else if (power === 'plain') {
      this.gob.mass *= 2.4 * k; this.gob.updateMassProperties();
      this.gob.velocity.y = Math.min(this.gob.velocity.y, -16);
      this.slamArmed = true;
      fx.burst(p, [0xf2b84b, 0xffffff], 20, { speed: 6, size: 0.25 });
      sfx.fling();
    } else if (power === 'yuck') {
      fx.banner('BLEH…', 'yuck'); fx.burst(p, [0x7d8f2f, 0xb5c44a], 24, { speed: 5, size: 0.3, grav: 10 }); sfx.bleh();
    }
  }
  slam() {
    this.slamArmed = false;
    const gp = this.gob.position, p = new THREE.Vector3(gp.x, gp.y, gp.z);
    for (const b of this.blocks) this.blast(b.body, p, 6.5, 9, 10);
    this.game.fx.burst(p, [0xffffff, 0x6fd35a, 0x9a6a3a], 40, { speed: 12, size: 0.35, up: 0.4 });
    this.game.fx.shake(1.3); sfx.boom(); haptic(70);
  }
  dist(body, p) { const b = body.position; return Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z); }
  blast(body, p, R, power, lift) {
    const b = body.position, dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z, d = Math.hypot(dx, dy, dz);
    if (d > R) return;
    const f = power * (1 - d / R) / Math.max(0.4, d);
    body.wakeUp();
    body.velocity.x += dx * f; body.velocity.y += dy * f + lift * (1 - d / R); body.velocity.z += dz * f;
    body.angularVelocity.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }
  shatterFrozen() {
    const fx = this.game.fx; let n = 0;
    for (const b of this.blocks) {
      if (!b.frozen || b.dead) continue;
      b.dead = true; this.world.removeBody(b.body); b.mesh.visible = false; n++;
      fx.burst(b.mesh.position, [0xffffff, 0xa8e6ff, 0x4fc8ff], 7, { speed: 7, size: 0.28, life: 0.8 });
    }
    for (const gr of this.grumps) { gr.body.wakeUp(); this.blast(gr.body, this.freezeP, this.freezeR, 6, 3); }
    for (const b of this.blocks) if (!b.dead) b.body.wakeUp();
    if (n) { sfx.shatter(); fx.shake(0.9); haptic(50); }
  }

  update(dt) {
    if (this.done) return true;
    if (this.stop > 0) { this.stop -= dt; return false; }
    const scale = this.phase === 'fly' ? 0.5 : 1;
    const sdt = dt * scale;
    this.t += sdt;
    this.world.step(1 / 60, sdt, 4);
    const g = this.game, gob = g.gob;
    gob.position.set(this.gob.position.x, this.gob.position.y, this.gob.position.z);
    gob.userData.body.quaternion.set(this.gob.quaternion.x, this.gob.quaternion.y, this.gob.quaternion.z, this.gob.quaternion.w);
    for (const b of this.blocks) { if (b.dead) continue; b.mesh.position.set(b.body.position.x, b.body.position.y, b.body.position.z); b.mesh.quaternion.set(b.body.quaternion.x, b.body.quaternion.y, b.body.quaternion.z, b.body.quaternion.w); }
    for (const mi of this.minis) { mi.mesh.position.set(mi.body.position.x, mi.body.position.y, mi.body.position.z); mi.mesh.quaternion.set(mi.body.quaternion.x, mi.body.quaternion.y, mi.body.quaternion.z, mi.body.quaternion.w); }
    if (this.freezeT > 0 && this.t >= this.freezeT) { this.freezeT = -1; this.shatterFrozen(); }
    // Grumps count as beaten once they are shoved, tipped or knocked off the island.
    const up = new CANNON.Vec3();
    for (const gr of this.grumps) {
      if (gr.out) continue;
      const p = gr.body.position;
      gr.body.quaternion.vmult(CANNON.Vec3.UNIT_Y, up);
      const moved = Math.hypot(p.x - gr.start.x, p.y - gr.start.y, p.z - gr.start.z);
      if (moved > (gr.boss ? 1.6 : 1.1) || up.y < 0.45 || p.y < this.F.y - 0.5) {
        gr.out = true; this.out++;
        gr.mesh.userData.setHit();
        g.fx.pop(gr.boss ? 'KING DOWN!' : ['OOF!', 'HEY!', 'RUDE!', 'NOOO!', 'MY LUNCH!'][this.out % 5], gr.mesh.position, 'grump');
        g.fx.burst(gr.mesh.position, [0x8d7bb5, 0xffffff], 8, { speed: 5, size: 0.2 });
        sfx.grump(); haptic(15);
        g.emit('grumps', { out: this.out, total: this.total });
      }
    }
    if (this.phase === 'fly' && (this.gob.position.y < this.F.y - 12 || this.t > 4)) { this.phase = 'hit'; this.hitT = this.t; }
    if (this.phase === 'hit') {
      const since = this.t - this.hitT;
      let moving = 0;
      for (const b of this.blocks) if (!b.dead && b.body.sleepState !== CANNON.Body.SLEEPING && b.body.velocity.lengthSquared() > 0.6 && b.body.position.y > this.F.y - 6) moving++;
      if ((since > 2.4 && moving === 0) || since > 5.2 || (this.out === this.total && since > 1.6)) this.done = true;
    }
    return this.done;
  }
  dispose() { this.group.removeFromParent(); this.blocks = []; this.grumps = []; this.minis = []; this.world = null; }
}
