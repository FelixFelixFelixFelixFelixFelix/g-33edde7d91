// Builds a playable level (track profile, items, meshes) from a list of chunk names.
import * as THREE from '../vendor/three.module.min.js';
import { WORLDS, FOODS, SMALL, BIG, FLAVORS, getLevel } from './data.js';
import { geo, mat, makeFood, makeKey, makeGolden, makeGrump, textSprite } from './models.js';

export const DS = 0.5, S0 = -24, TRACK_W = 6.4;

/* once Chad has rebuilt a city his way, every sign in it reads the new name (see ui.js: setSignSwap) */
let SWAP = null; export function setSignSwap(fn) { SWAP = fn; } export const swapText = (t) => (SWAP && typeof t === 'string' ? SWAP(t) : t);
export class Level {
  constructor(index, attempt = 0, def = null) {
    this.index = index; this.attempt = attempt;
    this.def = def || getLevel(index);
    this.world = this.def.ground2 ? { ...WORLDS[this.def.world], ground2: this.def.ground2 } : WORLDS[this.def.world]; // a stage can have its own ground colour
    this.group = new THREE.Group();
    this.items = [];
    this.holes = [];
    this.cx = []; this.w = []; this.y = []; this.solid = []; this.rail = [];
    // th = heading of the centre line (radians, positive turns left), base = ground height before bumps,
    // gl/gr = left and right edge of a hole down the middle (equal = no hole).
    this.th = []; this.base = []; this.gl = []; this.gr = [];
    this.px = []; this.pz = []; this.marks = []; this._f = { x: 0, z: 0, th: 0 };
    this.s = S0; this.curCx = 0; this.curTh = 0; this.curBase = 0;
    let seed = (index + 1) * 7919;
    this.rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    this.build();
  }
  // ------------------------------------------------------------ profile helpers
  i(s) { return Math.max(0, Math.min(this.cx.length - 1, Math.round((s - S0) / DS))); }
  extend(len) { const a = this.s, n = Math.round(len / DS); for (let k = 0; k < n; k++) { this.cx.push(this.curCx); this.w.push(TRACK_W); this.y.push(0); this.solid.push(true); this.rail.push(!!this.def.rails); this.th.push(this.curTh); this.base.push(this.curBase); this.gl.push(0); this.gr.push(0); } this.s += len; return a; }
  range(a, b, fn) { for (let k = this.i(a); k <= this.i(b) && k < this.cx.length; k++) fn(k, S0 + k * DS); }
  at(s) {
    const f = (s - S0) / DS, k = Math.max(0, Math.min(this.cx.length - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - k));
    const L = (a) => a[k] + (a[k + 1] - a[k]) * t, b = L(this.base);
    const gap = this.gr[k] > this.gl[k] && this.gr[k + 1] > this.gl[k + 1];
    return { cx: L(this.cx), w: L(this.w), y: L(this.y) + b, b, th: L(this.th), kappa: (this.th[k + 1] - this.th[k]) / DS, gl: gap ? L(this.gl) : 0, gr: gap ? L(this.gr) : 0, solid: this.solid[k] && (s <= this.end), rail: this.rail[k] };
  }
  // ------------------------------------------------------------ the path: track space -> world
  // Game logic lives in "track space": s = distance along the track, x = sideways, y = height.
  // The centre line can turn; these map a track-space point to where it is drawn.
  turn(a, len, angle) { const from = this.curTh; this.range(a, this.s, (k, s) => { const t = Math.max(0, Math.min(1, (s - a) / len)); this.th[k] = from + angle * t * t * (3 - 2 * t); }); this.curTh = from + angle; }
  /* a dip is ADDED onto whatever height the road already has there. On a steep street the road is already sloping through the piece: overwriting it with the end height made a cliff at the start of every piece (the freeway "skipping") */
  drop(a, len, dy) { this.range(a, this.s, (k, s) => { const t = Math.max(0, Math.min(1, (s - a) / len)); this.base[k] += dy * t * t * (3 - 2 * t); }); this.curBase += dy; }
  integrate() {
    this.px = [0]; this.pz = [-S0];
    for (let k = 0; k < this.th.length - 1; k++) { const m = (this.th[k] + this.th[k + 1]) / 2; this.px.push(this.px[k] - Math.sin(m) * DS); this.pz.push(this.pz[k] - Math.cos(m) * DS); }
  }
  frame(s, out = this._f) {
    const n = this.px.length - 1, f = (s - S0) / DS;
    if (f <= 0 || f >= n) { const e = f <= 0 ? 0 : n, d = s - (S0 + e * DS), th = this.th[e]; out.x = this.px[e] - Math.sin(th) * d; out.z = this.pz[e] - Math.cos(th) * d; out.th = th; return out; }
    const k = Math.floor(f), t = f - k;
    out.x = this.px[k] + (this.px[k + 1] - this.px[k]) * t; out.z = this.pz[k] + (this.pz[k + 1] - this.pz[k]) * t; out.th = this.th[k] + (this.th[k + 1] - this.th[k]) * t;
    return out;
  }
  toWorld(x, y, s, out = new THREE.Vector3()) { const f = this.frame(s); return out.set(f.x + Math.cos(f.th) * x, y, f.z - Math.sin(f.th) * x); }
  // A group standing on the centre line at s and facing along it; children use (track x, height, 0).
  anchor(s) { const f = this.frame(s), g = new THREE.Group(); g.position.set(f.x, 0, f.z); g.rotation.y = f.th; this.group.add(g); return g; }
  put(mesh, s, u = 0, h = 0) { const p = this.at(s), a = this.anchor(s); mesh.position.set(p.cx + u, p.y + h, 0); a.add(mesh); return mesh; }
  clearOf(x, z, min) { for (let k = 0; k < this.px.length; k += 6) if (Math.hypot(this.px[k] - x, this.pz[k] - z) < min) return false; return true; }
  add(type, s, u, props = {}) {
    const it = { type, s, u, h: 0, r: 0.6, alive: true, ...props };
    this.items.push(it);
    return it;
  }
  // Items are placed once the whole path is known.
  layout() { for (const it of this.items) { const p = this.at(it.s); it.x = p.cx + it.u; it.y = p.y + it.h; if (it.mesh) { const a = this.anchor(it.s); it.mesh.position.set(it.x, it.y, 0); a.add(it.mesh); } } }
  food(id, s, u, h = 0) {
    const big = Math.abs(FOODS[id].v) >= 3, m = makeFood(id);
    m.scale.setScalar(big ? 1.25 : 0.95);
    return this.add('food', s, u, { food: id, mesh: m, h: h + (big ? 0.85 : 0.65), r: big ? 0.9 : 0.6, spin: true });
  }
  lanes() { const hw = TRACK_W / 2 - 1; return [-hw, 0, hw]; }

  // ------------------------------------------------------------ build
  build() {
    const d = this.def;
    // start pad + optional launch gap
    this.extend(24);
    if (d.launchGap !== 0) this.range(-11, -1.5, (k) => { this.solid[k] = false; });
    this.range(S0, -11.5, (k) => { this.rail[k] = true; });
    this.extend(16);
    this.launchRing = 10;
    // snacks along the arc of a well-judged fling (pull of about two thirds)
    for (let k = 0; k < 5; k++) { const t = 0.22 + k * 0.2; this.food(SMALL.plain, -22.4 + 25.8 * t, 0, 1.7 + 12.76 * t - 11 * t * t - 0.65); }
    // theme flavour = the one the level talks about most; used for the snack runs between set pieces
    const tally = {}; for (const c of d.chunks) for (const f of ['spicy', 'sweet', 'frosty']) if (c.includes(f)) tally[f] = (tally[f] || 0) + 1;
    const theme = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] || 'plain';
    let n = 0;
    d.chunks.forEach((c, ci) => {
      const [name, arg] = c.split(':');
      const fn = this['c_' + name];
      this.marks.push({ s: this.s, name });
      if (fn) fn.call(this, arg); else console.warn('unknown chunk', name);
      this.extend(5);
      if (name === 'hint' || ci >= d.chunks.length - 2) return;
      n++;
      if (n % 2 === 0) { if (n % 4 === 0) this.c_weave(this.rnd() < 0.6 ? theme : 'plain'); else this.c_line(this.rnd() < 0.6 ? theme : 'plain'); this.extend(4); }
    });
    // finish: checker + ramp into the smash
    this.finish = this.extend(6) + 3;
    const r0 = this.extend(9);
    this.range(r0 + 1, r0 + 9, (k, s) => { this.y[k] = 2.6 * Math.pow((s - r0 - 1) / 8, 1.6); this.rail[k] = true; });
    this.end = r0 + 9;
    this.cx.push(this.curCx); this.w.push(TRACK_W); this.y.push(2.6); this.solid.push(false); this.rail.push(false); this.th.push(this.curTh); this.base.push(this.curBase); this.gl.push(0); this.gr.push(0);
    this.integrate();
    this.buildTrackMesh();
    this.buildFinish();
    this.buildDecor();
    this.buildSpoon();
    this.layout();
  }

  // ------------------------------------------------------------ chunks
  c_hint(text) { text = swapText(text); const a = this.s; const sp = textSprite(text, { size: 72 }); sp.scale.multiplyScalar(1.15); this.add('hint', a + 6, 0, { mesh: sp, h: 4.2 }); }
  c_line(fl) { const a = this.extend(18), ln = this.lanes(), u = ln[Math.floor(this.rnd() * 3)]; for (let k = 0; k < 7; k++) this.food(SMALL[fl], a + 2 + k * 2.3, u); }
  c_weave(fl) { const a = this.extend(26), amp = TRACK_W / 2 - 1.1, ph = this.rnd() * 6; for (let k = 0; k < 11; k++) this.food(SMALL[fl], a + 2 + k * 2.2, Math.sin(ph + k * 0.62) * amp); }
  c_big(fl) { const a = this.extend(14); this.food(BIG[fl], a + 4, -1.6); this.food(BIG[fl], a + 8, 1.6); this.food(BIG[fl], a + 12, 0); }
  c_rocks() {
    const a = this.extend(26), ln = this.lanes();
    for (let row = 0; row < 4; row++) {
      const s = a + 3 + row * 6, safe = Math.floor(this.rnd() * 3);
      for (let l = 0; l < 3; l++) {
        if (l === safe) { this.food(SMALL.plain, s, ln[l]); continue; }
        if (this.rnd() < 0.25) continue;
        const m = new THREE.Mesh(geo.ico, mat(0x8a8f9c)); m.scale.set(0.95, 0.8, 0.95); m.rotation.set(this.rnd() * 3, this.rnd() * 3, 0);
        this.add('rock', s, ln[l] + (this.rnd() - 0.5) * 0.5, { mesh: m, h: 0.6, r: 0.95 });
      }
    }
  }
  c_socks() {
    const a = this.extend(24), amp = TRACK_W / 2 - 1;
    for (let k = 0; k < 9; k++) {
      const s = a + 2 + k * 2.5, safe = Math.sin(k * 0.7 + this.index) * amp * 0.8;
      this.food(SMALL.plain, s, safe);
      for (const off of [-2.6, 2.6]) { const u = safe + off; if (Math.abs(u) < amp + 0.4) this.food('sock', s + 0.4, u); }
    }
  }
  c_gate(arg = 'x2|sock') {
    const a = this.extend(12), opts = arg.split('|');
    if (this.rnd() < 0.5) opts.reverse();
    const hw = TRACK_W / 2;
    opts.forEach((eff, side) => {
      const bad = eff === 'sock', col = bad ? FLAVORS.yuck.color : eff === 'x2' || eff === 'plus5' ? 0x39a8ff : FLAVORS[eff].color;
      const g = new THREE.Group();
      const pane = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.42, depthWrite: false })); pane.scale.set(hw - 0.2, 3, 0.12); pane.position.y = 1.5; g.add(pane);
      const top = new THREE.Mesh(geo.box, mat(col)); top.scale.set(hw, 0.4, 0.3); top.position.y = 3.2; g.add(top);
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(geo.box, mat(col)); p.scale.set(0.22, 3.2, 0.3); p.position.set(sx * (hw / 2 - 0.1), 1.6, 0); g.add(p); }
      const label = eff === 'x2' ? 'x2' : eff === 'plus5' ? '+5' : eff === 'sock' ? '🧦 -5' : `${FLAVORS[eff].icon} ALL`;
      const sp = textSprite(label, { size: 80 }); sp.position.y = 1.7; sp.scale.multiplyScalar(1.3); g.add(sp);
      this.add('gate', a + 8, (side === 0 ? -1 : 1) * hw / 2, { mesh: g, eff, half: hw / 2, pair: a });
    });
    for (let k = 0; k < 3; k++) this.food(SMALL.plain, a + 1 + k * 2, 0);
  }
  c_wall(arg = '10') {
    const a = this.extend(16), need = Math.round(parseInt(arg, 10) * 1.8);
    const g = new THREE.Group(), bricks = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      const b = new THREE.Mesh(geo.box, mat((r + c) % 2 ? 0xd9683a : 0xc4532b)); b.scale.set(TRACK_W / 6 - 0.05, 0.75, 0.7);
      b.position.set(-TRACK_W / 2 + (c + 0.5) * TRACK_W / 6, 0.4 + r * 0.8, 0); g.add(b); bricks.push(b);
    }
    const sp = textSprite(`${need}`, { size: 96, bg: '#2b1f45' }); sp.position.set(0, 4.3, 0); sp.scale.multiplyScalar(1.5); g.add(sp);
    this.add('wall', a + 12, 0, { mesh: g, need, bricks, label: sp });
    for (let k = 0; k < 4; k++) this.food(SMALL.plain, a + 1 + k * 2.2, (k % 2 ? 1 : -1) * 1.4);
  }
  c_jump() {
    const a = this.extend(24);
    this.range(a + 2, a + 8, (k, s) => { this.y[k] = 1.7 * Math.pow((s - a - 2) / 6, 1.5); });
    this.range(a + 8.5, a + 15, (k) => { this.solid[k] = false; this.y[k] = 0; });
    this.add('jump', a + 7.6, 0, {});
    for (let k = 0; k < 5; k++) { const t = 0.12 + k * 0.17; this.food(SMALL.plain, a + 7.6 + 12.5 * t, 0, 1.6 + 12.5 * t - 15 * t * t + 0.2); }
    const pad = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xffd23f })); pad.scale.set(TRACK_W - 1, 0.04, 1.2);
    this.add('decor', a + 3, 0, { mesh: pad, h: 0.05 });
  }
  c_narrow() {
    const a = this.extend(24);
    this.range(a + 3, a + 20, (k) => { this.w[k] = 2.3; this.rail[k] = false; });
    this.range(a, a + 3, (k, s) => { this.w[k] = TRACK_W - (TRACK_W - 2.3) * ((s - a) / 3); this.rail[k] = false; });
    this.range(a + 20, a + 23, (k, s) => { this.w[k] = 2.3 + (TRACK_W - 2.3) * ((s - a - 20) / 3); this.rail[k] = false; });
    for (let k = 0; k < 7; k++) this.food(SMALL.plain, a + 4 + k * 2.3, 0);
  }
  c_curve() {
    const a = this.extend(30), dir = this.rnd() < 0.5 ? -1 : 1, from = this.curCx, to = from + dir * 5.5;
    this.range(a + 2, a + 30, (k, s) => { const t = Math.min(1, (s - a - 2) / 22), e = t * t * (3 - 2 * t); this.cx[k] = from + (to - from) * e; });
    this.curCx = to;
    for (let k = 0; k < 9; k++) this.food(SMALL.plain, a + 4 + k * 2.6, dir * 1.2);
  }
  boostPad(s) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) { const ch = new THREE.Mesh(geo.cone, new THREE.MeshBasicMaterial({ color: 0x2ee6a6 })); ch.scale.set(1.1, 1.3, 0.05); ch.rotation.x = -Math.PI / 2; ch.position.set(0, 0.06, -k * 1.5 + 1.5); g.add(ch); }
    return this.add('boost', s, 0, { mesh: g, r: 1.6 });
  }
  /* the mega pad: five gold and purple arrows, throws you much faster and for longer */
  megaPad(s) { const g = new THREE.Group();
    for (let k = 0; k < 5; k++) { const ch = new THREE.Mesh(geo.cone, new THREE.MeshBasicMaterial({ color: k % 2 ? 0xb45cff : 0xffd23f })); ch.scale.set(1.5, 1.5, 0.05); ch.rotation.x = -Math.PI / 2; ch.position.set(0, 0.07, -k * 1.4 + 2.8); g.add(ch); }
    return this.add('boost', s, 0, { mesh: g, r: 1.6, mega: true }); }
  /* a sticky goo patch in one lane: roll round it, or it slows you for a moment */
  gooPad(s, u, w = 2.4) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x6b3fa0 }), m2 = new THREE.MeshBasicMaterial({ color: 0x9a6ad6 });
    const a = new THREE.Mesh(geo.box, m); a.scale.set(w, 0.06, 3.2); a.position.y = 0.04; g.add(a);
    for (const [x, z, k] of [[-0.3, 0.8, 0.3], [0.25, -0.6, 0.22], [0.05, 0.1, 0.16]]) { const b = new THREE.Mesh(geo.box, m2); b.scale.set(w * k, 0.1, w * k); b.position.set(x * w, 0.08, z); g.add(b); }
    return this.add('goo', s, u, { mesh: g, r: 1.6, gw: w }); }
  c_boost() {
    const a = this.extend(16);
    this.boostPad(a + 4);
    for (let k = 0; k < 4; k++) this.food(SMALL.plain, a + 8 + k * 2, 0);
  }
  c_spinner() {
    const a = this.extend(20), g = new THREE.Group();
    const post = new THREE.Mesh(geo.cyl, mat(0x2b1f45)); post.scale.set(0.3, 1.0, 0.3); post.position.y = 0.5; g.add(post);
    const arm = new THREE.Group(); arm.position.y = 0.75; g.add(arm);
    const bar = new THREE.Mesh(geo.box, mat(0xff3e6e)); bar.scale.set(TRACK_W * 0.92, 0.45, 0.45); arm.add(bar);
    for (const sx of [-1, 1]) { const cap = new THREE.Mesh(geo.sphere, mat(0xffffff)); cap.scale.setScalar(0.34); cap.position.x = sx * TRACK_W * 0.46; arm.add(cap); }
    this.add('spinner', a + 10, 0, { mesh: g, arm, len: TRACK_W * 0.46, ang: this.rnd() * 3, vel: (this.rnd() < 0.5 ? -1 : 1) * 1.9 });
    this.food(SMALL.plain, a + 4, -1.8); this.food(SMALL.plain, a + 16, 1.8);
  }
  c_mallet() {
    const a = this.extend(22), ln = this.lanes();
    ln.forEach((u, l) => {
      const g = new THREE.Group(), head = new THREE.Group(); g.add(head);
      const h = new THREE.Mesh(geo.cyl, mat(0x9b5cff)); h.scale.set(0.85, 0.9, 0.85); h.position.y = 0.45; head.add(h);
      const st = new THREE.Mesh(geo.cyl, mat(0xe8c48a)); st.scale.set(0.14, 5, 0.14); st.position.y = 3.3; head.add(st);
      const sh = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })); sh.scale.set(0.9, 0.02, 0.9); sh.position.y = 0.03; g.add(sh);
      this.add('mallet', a + 6 + l * 5, u, { mesh: g, head, shadow: sh, phase: l * 0.55 + this.rnd(), period: 1.7, r: 0.95 });
      this.food(SMALL.plain, a + 6 + l * 5 + 2.4, u);
    });
  }
  c_trapdoor() {
    const a = this.extend(18), ln = this.lanes(), lane = (this.index + this.attempt) % 3; // moves after each splat
    const tile = new THREE.Mesh(geo.box, mat(this.world.track[1])); tile.scale.set(2.0, 0.3, 4.4);
    const it = this.add('trapdoor', a + 10, ln[lane], { mesh: tile, h: -0.14, half: 1.0, len: 2.2, state: 0, t: 0 });
    this.range(a + 7.8, a + 12.2, () => {}); it.bait = this.food(BIG.plain, a + 10, ln[lane]);
    for (let l = 0; l < 3; l++) if (l !== lane) this.food(SMALL.plain, a + 10, ln[l]);
  }
  c_runaway() {
    const a = this.extend(22), m = makeFood('cake'); m.scale.setScalar(1.5);
    const legs = new THREE.Group(); for (const sx of [-1, 1]) { const l = new THREE.Mesh(geo.box, mat(0x2b1f45)); l.scale.set(0.1, 0.4, 0.1); l.position.set(sx * 0.25, -0.55, 0); legs.add(l); } legs.visible = false; m.add(legs);
    this.add('runaway', a + 14, 0, { mesh: m, h: 0.9, r: 1.0, legs, state: 0, dir: this.rnd() < 0.5 ? -1 : 1 });
    for (let k = 0; k < 4; k++) this.food(SMALL.sweet, a + 2 + k * 2.4, 0);
  }
  c_fakefinish() {
    const a = this.extend(20), arch = this.makeArch('FINISH');
    this.add('fake', a + 14, 0, { mesh: arch, state: 0, t: 0 });
    for (let k = 0; k < 4; k++) this.food(SMALL.plain, a + 3 + k * 2.4, 0);
  }
  c_key() { const a = this.extend(10), ln = this.lanes(), m = makeKey(); m.scale.setScalar(1.3); this.add('key', a + 5, ln[Math.floor(this.rnd() * 3)], { mesh: m, h: 1.0, spin: true, r: 0.9 }); }
  bush(s, u, inside = null) {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(geo.sphereLo, mat(k % 2 ? 0x2fae5a : 0x3fcf6e)); const r = 0.75 + this.rnd() * 0.4; b.scale.set(r, r * 0.9, r); b.position.set((this.rnd() - 0.5) * 1.3, 0.6 + this.rnd() * 0.5, (this.rnd() - 0.5) * 1.3); g.add(b); }
    return this.add('bush', s, u, { mesh: g, r: 1.3, inside, shaken: false });
  }
  c_secret(arg) {
    const a = this.extend(26), side = this.rnd() < 0.5 ? -1 : 1, id = arg;
    // The track quietly grows a balcony on one side, hidden behind bushes.
    this.range(a + 3, a + 23, (k) => { this.w[k] = TRACK_W + 4; this.cx[k] = this.curCx + side * 2; });
    const edge = side * (TRACK_W / 2 + 2);
    for (let k = 0; k < 5; k++) this.bush(a + 5 + k * 4, edge, null);
    const gold = makeGolden();
    this.add('golden', a + 13, edge, { mesh: gold, h: 0.9, r: 1.1, spin: true, secret: id || 'bonus' });
    for (let k = 0; k < 8; k++) this.food(SMALL.plain, a + 3 + k * 2.6, -side * 1.6);
  }
  c_spot() {
    const a = this.extend(30), amp = TRACK_W / 2 - 0.4;
    for (let n = 0; n < 2; n++) {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: 0xfff27a, transparent: true, opacity: 0.5, depthWrite: false })); disc.scale.set(1.9, 0.02, 1.9); disc.position.y = 0.04; g.add(disc);
      const beam = new THREE.Mesh(geo.cone, new THREE.MeshBasicMaterial({ color: 0xfff27a, transparent: true, opacity: 0.13, depthWrite: false })); beam.scale.set(1.9, 9, 1.9); beam.position.y = 4.5; g.add(beam);
      this.add('spot', a + 8 + n * 12, 0, { mesh: g, disc, amp, w: 1.3 + n * 0.3, phase: this.rnd() * 6, r: 1.9, cool: 0 });
      this.bush(a + 8 + n * 12, (n ? -1 : 1) * (amp - 0.6), null);
    }
    for (let k = 0; k < 9; k++) this.food(SMALL.plain, a + 3 + k * 2.8, Math.sin(k * 0.9) * 1.6);
  }

  // ------------------------------------------------------------ turns and terrain
  sign(text, s, u, h = 2.6, color = '#ffd23f') { text = swapText(text); const sp = textSprite(text, { size: 72, color }); sp.scale.multiplyScalar(1.5); return this.add('decor', s, u, { mesh: sp, h }); }
  // turn:L  turn:R45  turn:L180r  (side, degrees, "r" forces rails). The track also drops a little through every turn,
  // so a path that crosses itself passes underneath.
  c_turn(arg = 'L', fl = 'plain') {
    const dir = arg[0] === 'R' ? -1 : 1, deg = parseInt(arg.slice(1), 10) || 90, len = Math.round(Math.max(15, deg * 0.27)), a = this.extend(len + 4);
    this.turn(a + 2, len, dir * deg * Math.PI / 180);
    this.drop(a + 2, len, -deg / 30);
    if (arg.endsWith('r')) this.range(a, a + len + 4, (k) => { this.rail[k] = true; });
    this.sign(dir > 0 ? '◀◀◀' : '▶▶▶', a + 3, dir * (TRACK_W / 2 + 1.4), 2.2);
    for (let k = 0; k * 2.7 < len - 4; k++) this.food(SMALL[fl] || SMALL.plain, a + 4 + k * 2.7, -dir * 1.5); // snacks on the inside line
    return a;
  }
  c_hairpin(arg = 'L') { this.c_turn(arg[0] + '180' + (arg.endsWith('r') ? 'r' : '')); }
  c_sbend(arg) { const d = (arg || (this.rnd() < 0.5 ? 'L' : 'R'))[0]; this.c_turn(d + '55'); this.c_turn((d === 'L' ? 'R' : 'L') + '55'); }
  c_spiral(arg = 'L|plain') { const [d, fl] = arg.split('|'); const a = this.c_turn(d[0] + '360r', fl || 'sweet'); this.boostPad(a + 5); }
  c_slide() {
    const a = this.extend(36);
    this.drop(a + 4, 26, -9);
    this.boostPad(a + 3);
    for (let k = 0; k < 10; k++) this.food(SMALL.plain, a + 7 + k * 2.7, Math.sin(k * 0.8) * 1.4);
  }
  c_steps() {
    const a = this.extend(34), ln = this.lanes();
    for (let j = 0; j < 4; j++) { const e = a + 5 + j * 6.5; this.drop(e, 0.6, -1.5); this.food(SMALL.plain, e + 2.4, ln[(j + this.index) % 3], 0.5); this.food(SMALL.plain, e + 4.4, ln[(j + this.index) % 3]); }
  }
  c_waves() {
    const a = this.extend(32);
    this.range(a + 3, a + 27, (k, s) => { this.y[k] = 1.15 * Math.pow(Math.sin(Math.PI * (s - a - 3) / 8), 2); });
    for (let j = 0; j < 3; j++) { this.food(SMALL.plain, a + 7 + j * 8, 0, 1.3); this.food(SMALL.plain, a + 9.2 + j * 8, 0, 1.0); }
  }
  // The road splits round a hole: one side is a safe line of snacks, the other a feast with a sock in it.
  c_fork(fl = 'plain') {
    const a = this.extend(34), side = this.rnd() < 0.5 ? -1 : 1, u = 2.1;
    this.range(a + 6, a + 27, (k, s) => { const g = Math.max(0.05, 0.95 * Math.min(1, (s - a - 6) / 3, (a + 27 - s) / 3)); this.gl[k] = -g; this.gr[k] = g; });
    const post = new THREE.Mesh(geo.cone, mat(this.world.edge)); post.scale.set(0.45, 1.6, 0.45); this.add('decor', a + 5.2, 0, { mesh: post, h: 0.8 });
    for (let k = 0; k < 7; k++) this.food(SMALL[fl], a + 8 + k * 2.6, side * u);
    this.food(BIG[fl], a + 10, -side * u); this.food('sock', a + 15, -side * u); this.food(BIG[fl], a + 20, -side * u); this.food(BIG[fl], a + 24.5, -side * u);
  }
  // ------------------------------------------------------------ more obstacles
  c_pins(arg = '8') {
    const a = this.extend(22), need = parseInt(arg, 10), set = { n: 0, hit: 0 };
    this.sign(`😠 ${need}+`, a + 12, 0, 3.4, '#ffffff');
    [[0], [-0.75, 0.75], [-1.5, 0, 1.5]].forEach((row, ri) => row.forEach((u) => { const m = makeGrump(false); m.scale.setScalar(0.78); set.n++; this.add('pin', a + 12 + ri * 1.5, u, { mesh: m, h: 0.52, r: 0.5, need, set }); }));
    for (let k = 0; k < 4; k++) this.food(SMALL.plain, a + 1.5 + k * 2.2, 0);
  }
  c_roller() {
    const a = this.extend(24);
    for (let n = 0; n < 2; n++) {
      const g = new THREE.Group(), pin = new THREE.Mesh(geo.cyl, mat(0xe8c48a)); pin.scale.set(0.55, 3.4, 0.55); pin.rotation.x = Math.PI / 2; g.add(pin);
      for (const sz of [-1, 1]) { const hnd = new THREE.Mesh(geo.cyl, mat(0xc98a4b)); hnd.scale.set(0.2, 0.9, 0.2); hnd.rotation.x = Math.PI / 2; hnd.position.z = sz * 2.1; g.add(hnd); }
      this.add('roller', a + 7 + n * 10, 0, { mesh: g, pin, h: 0.55, r: 0.55, half: 1.7, amp: TRACK_W / 2 - 0.9, w: 1.5 + n * 0.35, phase: this.rnd() * 6 });
    }
    for (let k = 0; k < 6; k++) this.food(SMALL.plain, a + 2 + k * 3.6, (k % 2 ? 1 : -1) * 1.8);
  }
  c_pendulum() {
    const a = this.extend(22), g = new THREE.Group(), H = 5.4, len = 4.3;
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(geo.cyl, mat(0x2b1f45)); p.scale.set(0.22, H, 0.22); p.position.set(sx * (TRACK_W / 2 + 0.4), H / 2, 0); g.add(p); }
    const top = new THREE.Mesh(geo.box, mat(0x2b1f45)); top.scale.set(TRACK_W + 1.3, 0.3, 0.4); top.position.y = H; g.add(top);
    const arm = new THREE.Group(); arm.position.y = H; g.add(arm);
    const rope = new THREE.Mesh(geo.cyl, mat(0xe8c48a)); rope.scale.set(0.07, len, 0.07); rope.position.y = -len / 2; arm.add(rope);
    const ball = new THREE.Mesh(geo.sphere, mat(0x9b5cff)); ball.scale.setScalar(0.95); ball.position.y = -len; arm.add(ball);
    this.add('pendulum', a + 12, 0, { mesh: g, arm, H, len, amp: 0.78, w: 2.1, phase: this.rnd() * 6, r: 0.95 });
    this.food(SMALL.plain, a + 4, 0); this.food(SMALL.plain, a + 7, 0); this.food(SMALL.plain, a + 17, 0); this.food(SMALL.plain, a + 20, 0);
  }
  c_bumpers() {
    const a = this.extend(26);
    for (let k = 0; k < 5; k++) {
      const g = new THREE.Group(), stem = new THREE.Mesh(geo.cyl, mat(0xffffff)); stem.scale.set(0.45, 0.7, 0.45); stem.position.y = 0.35; g.add(stem);
      const cap = new THREE.Mesh(geo.sphere, mat([0xff3e6e, 0x39c5ff, 0xffd23f][k % 3])); cap.scale.set(0.85, 0.5, 0.85); cap.position.y = 0.8; g.add(cap);
      this.add('bumper', a + 4 + k * 4.2, (k % 2 ? 1 : -1) * (0.9 + this.rnd() * 1.1), { mesh: g, r: 0.8, cool: 0 });
    }
    for (let k = 0; k < 5; k++) this.food(SMALL.plain, a + 6 + k * 4.2, (k % 2 ? -1 : 1) * 1.9);
  }
  // Two blocks that clap together and leave a slot. The green strip on the road shows where the slot is.
  c_crusher() {
    const a = this.extend(24), g = new THREE.Group(), jaws = [], slot = (this.rnd() < 0.5 ? -1 : 1) * (0.7 + this.rnd() * 0.9), W = 5;
    for (const sx of [-1, 1]) { const j = new THREE.Mesh(geo.box, mat(sx < 0 ? 0x7d8794 : 0x6b7280)); j.scale.set(W, 2.4, 1.4); j.position.y = 1.2; j.userData.sx = sx; g.add(j); jaws.push(j); }
    const strip = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0x8dff5e })); strip.scale.set(1.5, 0.04, 8); strip.position.set(slot, 0.04, 4.6); g.add(strip);
    this.add('crusher', a + 15, 0, { mesh: g, jaws, slot, W, period: 2.0, phase: this.rnd() * 2, half: 0.7 });
    for (let k = 0; k < 3; k++) this.food(SMALL.plain, a + 3 + k * 2.6, slot * (k + 1) / 3);
    this.food(BIG.plain, a + 20, slot);
  }
  // A covered chute: no steering, more speed, snacks down the middle. tube:L and tube:R bend it.
  c_tube(arg) {
    const a = this.extend(44);
    if (arg) this.turn(a + 8, 28, (arg[0] === 'R' ? -1 : 1) * Math.PI / 2);
    this.drop(a + 4, 36, -5);
    this.range(a + 2, a + 42, (k) => { this.rail[k] = true; });
    if (!this.ringGeo) this.ringGeo = new THREE.TorusGeometry(TRACK_W / 2 + 0.5, 0.22, 6, 18, Math.PI);
    for (let k = 0; k < 10; k++) this.add('decor', a + 4 + k * 4, 0, { mesh: new THREE.Mesh(this.ringGeo, mat(k % 2 ? this.world.edge : 0xffffff)), h: 0 });
    this.add('tube', a + 3, 0, { s1: a + 41 });
    for (let k = 0; k < 13; k++) this.food(SMALL.plain, a + 5 + k * 2.8, 0);
  }
  pickup(kind, icon, color) {
    const a = this.extend(10), g = new THREE.Group(), sp = textSprite(icon, { size: 96 }); sp.scale.multiplyScalar(1.3); g.add(sp);
    const ring = new THREE.Mesh(geo.torus, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 })); ring.scale.set(0.8, 0.8, 0.25); g.add(ring);
    this.add('pickup', a + 5, this.lanes()[Math.floor(this.rnd() * 3)], { mesh: g, h: 1.1, r: 0.9, kind, ring });
  }
  c_magnet() { this.pickup('magnet', '🧲', 0xff3e6e); }
  c_shield() { this.pickup('shield', '🛡️', 0x7fe3ff); }
  // Boss levels: something big starts rolling after Gob here and keeps coming until the finish line.
  c_chaser() { this.add('chaser', this.s + 2, 0, {}); this.sign('RUN!', this.s + 6, 0, 4.2, '#ff5e7a'); }

  // ------------------------------------------------------------ meshes
  buildTrackMesh() {
    const pos = [], col = [], idx = [];
    const c0 = new THREE.Color(this.world.track[0]), c1 = new THREE.Color(this.world.track[1]), ce = new THREE.Color(this.world.edge), cu = new THREE.Color(this.world.edge).multiplyScalar(0.6);
    const quad = (a, b, c, d, color) => { const n = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(p[0], p[1], p[2]); col.push(color.r, color.g, color.b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const V = (k, x, y) => { const c = Math.cos(this.th[k]), sn = Math.sin(this.th[k]); return [this.px[k] + c * x, y, this.pz[k] - sn * x]; };
    const n = this.i(this.end), e = 0.28;
    for (let k = 0; k < n; k++) {
      if (!this.solid[k] || !this.solid[k + 1]) continue;
      const y0 = this.y[k] + this.base[k], y1 = this.y[k + 1] + this.base[k + 1];
      const A = (x, y) => V(k, x, y), B = (x, y) => V(k + 1, x, y);
      const band = Math.floor((k * DS) / 2) % 2 ? c0 : c1;
      const edgeEnd = !this.solid[k + 2] || k + 1 >= n, edgeStart = k === 0 || !this.solid[k - 1];
      const strip = (L0, R0, L1, R1, railL, railR) => {
        quad(A(L0 + e, y0), A(R0 - e, y0), B(R1 - e, y1), B(L1 + e, y1), band);
        quad(A(L0, y0), A(L0 + e, y0), B(L1 + e, y1), B(L1, y1), ce);
        quad(A(R0 - e, y0), A(R0, y0), B(R1, y1), B(R1 - e, y1), ce);
        quad(B(L1, y1), B(L1, y1 - 0.7), A(L0, y0 - 0.7), A(L0, y0), cu);
        quad(A(R0, y0), A(R0, y0 - 0.7), B(R1, y1 - 0.7), B(R1, y1), cu);
        if (railL) { quad(A(L0, y0 + 0.45), A(L0 + 0.2, y0 + 0.45), B(L1 + 0.2, y1 + 0.45), B(L1, y1 + 0.45), ce); quad(A(L0 + 0.2, y0), A(L0 + 0.2, y0 + 0.45), B(L1 + 0.2, y1 + 0.45), B(L1 + 0.2, y1), cu); }
        if (railR) { quad(A(R0 - 0.2, y0 + 0.45), A(R0, y0 + 0.45), B(R1, y1 + 0.45), B(R1 - 0.2, y1 + 0.45), ce); quad(B(R1 - 0.2, y1), B(R1 - 0.2, y1 + 0.45), A(R0 - 0.2, y0 + 0.45), A(R0 - 0.2, y0), cu); }
        if (edgeEnd) quad(B(L1, y1), B(R1, y1), B(R1, y1 - 0.7), B(L1, y1 - 0.7), cu);
        if (edgeStart) quad(A(R0, y0), A(L0, y0), A(L0, y0 - 0.7), A(R0, y0 - 0.7), cu);
      };
      const L0 = this.cx[k] - this.w[k] / 2, R0 = this.cx[k] + this.w[k] / 2, L1 = this.cx[k + 1] - this.w[k + 1] / 2, R1 = this.cx[k + 1] + this.w[k + 1] / 2;
      if (this.gr[k] > this.gl[k] && this.gr[k + 1] > this.gl[k + 1]) {
        strip(L0, this.cx[k] + this.gl[k], L1, this.cx[k + 1] + this.gl[k + 1], this.rail[k], false);
        strip(this.cx[k] + this.gr[k], R0, this.cx[k + 1] + this.gr[k + 1], R1, false, this.rail[k]);
      } else strip(L0, R0, L1, R1, this.rail[k], this.rail[k]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    this.group.add(mesh);
    // launch target rings
    for (const [r, c] of [[2.6, 0xff3e6e], [1.8, 0xffffff], [1.0, 0xff3e6e]]) { const ring = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: c })); ring.scale.set(r, 0.02, r); this.put(ring, this.launchRing, 0, 0.03 + (2.6 - r) * 0.01); }
  }
  makeArch(text) {
    const g = new THREE.Group(), hw = TRACK_W / 2 + 0.3;
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(geo.cyl, mat(0xffffff)); p.scale.set(0.28, 5, 0.28); p.position.set(sx * hw, 2.5, 0); g.add(p); }
    const banner = new THREE.Mesh(geo.box, mat(0x2b1f45)); banner.scale.set(hw * 2 + 0.6, 1.3, 0.3); banner.position.y = 5; g.add(banner);
    const sp = textSprite(text, { size: 80, color: '#ffd23f' }); sp.position.set(0, 5, 0.3); sp.scale.multiplyScalar(1.1); g.add(sp);
    g.userData.label = sp;
    return g;
  }
  buildFinish() {
    const a = this.finish, tex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#222'; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
    const strip = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ map: tex })); strip.scale.set(TRACK_W - 0.6, 0.03, 2.2); this.put(strip, a, 0, 0.03);
    this.put(this.makeArch('SMASH!'), a, 0, 0);
  }
  buildSpoon() {
    const g = new THREE.Group(), wood = mat(0xc98a4b), dark = mat(0x8a5a2a);
    const base = new THREE.Mesh(geo.box, dark); base.scale.set(2.4, 0.5, 2.4); base.position.y = 0.25; g.add(base);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(geo.box, dark); p.scale.set(0.3, 1.8, 0.4); p.position.set(sx * 0.9, 1.1, 0); g.add(p); }
    const arm = new THREE.Group(); arm.position.set(0, 1.7, 0); g.add(arm);
    const handle = new THREE.Mesh(geo.box, wood); handle.scale.set(0.34, 0.24, 4.6); handle.position.z = 1.3; arm.add(handle);
    const bowl = new THREE.Mesh(geo.sphere, wood); bowl.scale.set(1.0, 0.36, 1.2); bowl.position.set(0, 0, 3.9); arm.add(bowl);
    this.put(g, -18.5, 0, 0);
    this.spoon = { group: g, arm, bowlLocal: new THREE.Vector3(0, 0.55, 3.9) };
  }
  buildDecor() {
    const w = this.world, rnd = this.rnd, L = this.end;
    const cloudMat = mat(w.id === 2 ? 0x4a3a8a : 0xffffff);
    for (let k = 0; k < Math.min(46, 14 + L / 9); k++) {
      const s = S0 + rnd() * (L + 80), side = rnd() < 0.5 ? -1 : 1, g = new THREE.Group();
      const n = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j < n; j++) { const b = new THREE.Mesh(geo.sphereLo, cloudMat); const r = 1.6 + rnd() * 1.8; b.scale.set(r * 1.3, r * 0.8, r); b.position.set(j * 2 - n, rnd() * 0.8, rnd() * 1.4); g.add(b); }
      this.toWorld(this.at(s).cx + side * (10 + rnd() * 26), this.at(s).b - 7 + rnd() * 14, s, g.position);
      if (this.clearOf(g.position.x, g.position.z, 9)) this.group.add(g);
    }
    for (let k = 0; k < 16; k++) {
      const s = rnd() * (L + 40), side = rnd() < 0.5 ? -1 : 1, p = this.at(s), x = p.cx + side * (8 + rnd() * 12), b = p.b;
      let m, clear = 9;
      if (w.deco === 'candy') { m = new THREE.Group(); const st = new THREE.Mesh(geo.cyl, mat(0xffffff)); st.scale.set(0.3, 12, 0.3); m.add(st); const top = new THREE.Mesh(geo.sphere, mat([0xff3e6e, 0x39c5ff, 0xffd23f][k % 3])); top.scale.setScalar(1.8); top.position.y = 6.5; m.add(top); this.toWorld(x, b - 4 + rnd() * 3, s, m.position); }
      else if (w.deco === 'stars') { m = new THREE.Mesh(geo.ico, new THREE.MeshBasicMaterial({ color: 0xfff7c2 })); m.scale.setScalar(0.25 + rnd() * 0.3); this.toWorld(x * 1.6, b + 6 + rnd() * 18, s, m.position); clear = 5; }
      else { m = new THREE.Group(); const hill = new THREE.Mesh(geo.sphere, mat(0x5fd35a)); hill.scale.set(5 + rnd() * 3, 3, 5); m.add(hill); const tr = new THREE.Mesh(geo.cone, mat(0x2fae5a)); tr.scale.set(1, 2.6, 1); tr.position.y = 3.6; m.add(tr); this.toWorld(x + side * 6, b - 9 + rnd() * 3, s, m.position); clear = 12; }
      if (this.clearOf(m.position.x, m.position.z, clear)) this.group.add(m);
    }
  }
  dispose() {
    this.group.traverse((o) => { if (o.geometry && o.geometry !== undefined && !Object.values(geo).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
    this.group.removeFromParent();
  }
}

export function skyTexture(world) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#' + new THREE.Color(world.sky[0]).getHexString()); gr.addColorStop(1, '#' + new THREE.Color(world.sky[1]).getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
