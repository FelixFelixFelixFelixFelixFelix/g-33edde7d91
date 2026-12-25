// The 3D game: renderer, the menu "stage", and a run (aim -> flight -> roll -> smash).
import * as THREE from '../vendor/three.module.min.js';
import { tlFail } from './testlog.js';
import { Level, TRACK_W, skyTexture } from './level.js';
import { makeGob, animateGob, makeGrump, geo, mat, textSprite } from './models.js';
import { FX } from './fx.js';
import { Smash } from './smash.js';
import { sfx, haptic, setMusicIntensity } from './audio.js';
import { save, persist } from './save.js';
import { FOODS, FLAVORS, WORLDS } from './data.js';

const G_AIR = 22, G_ROLL = 30;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const SUN = [6, 12, 8];
// Passing one of these without getting hurt is a "trick".
const TRICKY = { rock: 1, spinner: 1, mallet: 1, roller: 1, pendulum: 1, crusher: 1, pin: 1 };
const TRICK_WORDS = ['CLOSE ONE!', 'WHOA!', 'SLICK!', 'DAREDEVIL!', 'UNTOUCHABLE!'];
// Things Gob says. One line at a time, never the same line twice running, and a pause between lines.
const BARKS = {
  yum: ['Yum!', 'More!', 'Nom nom!', 'Tasty!'], zoom: ['Wheee!', 'Zoom!', 'Faster!'], turn: ['Lean!', 'Hold on!', 'Whoa, corner!'],
  small: ['I need snacks!', 'Too small!', 'Feed me!'], ouch: ['Ow!', 'Hey!', 'Rude!'], big: ['I am HUGE!', 'So chonky!'], chase: ['It is behind me!', 'Roll, roll, roll!'],
  tube: ['Wheeee!', 'Dark in here!'], close: ['Phew!', 'Too easy!'], feast: ['All for me?', 'Best day ever!'],
};

export class Game {
  constructor(canvas, fxLayer) {
    this.canvas = canvas;
    // iPhone-safe settings (research/deep/04): smoothing is wasted on a sharp phone screen and costs a lot of graphics memory,
    // and 'high-performance' is ignored or harmful on Apple GPUs. Memory, not speed, is what crashes phones.
    const dpr = window.devicePixelRatio || 1;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, powerPreference: 'default', stencil: false });
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    // if the phone takes the 3D view away (low memory, long time in the background), save and come back cleanly
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { persist(); } catch (er) { /* nothing to save yet */ } setTimeout(() => location.reload(), 400); });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 1.08; // gentle filmic colour: rich, not washed out
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // soft real shadows, in a small box that follows Chad (cheap on phones)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);
    this.hemi = new THREE.HemisphereLight(0xeaf4ff, 0xa89a8a, 1.0); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(...SUN); this.scene.add(sun); this.scene.add(sun.target); this.sun = sun; // a warm, strong sun: shapes read, and things sit on the ground
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
    { const c = sun.shadow.camera; c.left = c.bottom = -20; c.right = c.top = 20; c.near = 1; c.far = 140; c.updateProjectionMatrix(); }
    this.fx = new FX(this.scene, this.camera, fxLayer);
    this.handlers = {};
    this.mode = 'stage'; this.phase = 'idle'; this.time = 0; this.timeScale = 1;
    this.camPos = new THREE.Vector3(0, 3, 8); this.camLook = new THREE.Vector3();
    this.tmp = new THREE.Vector3(); this.tmp2 = new THREE.Vector3();
    this.keys = {};
    this.formId = save.form; this.hatId = save.hat;
    // stage (menus)
    this.stage = new THREE.Group(); this.scene.add(this.stage);
    const plat = new THREE.Mesh(geo.cyl, mat(0x6fd35a)); plat.scale.set(2.6, 0.5, 2.6); plat.position.y = -0.25; this.stage.add(plat);
    const dirt = new THREE.Mesh(geo.cone, mat(0x9a6a3a)); dirt.scale.set(2.6, 2.6, 2.6); dirt.rotation.x = Math.PI; dirt.position.y = -1.8; this.stage.add(dirt);
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(geo.sphereLo, mat(0xffffff)); const r = 1 + Math.random(); c.scale.set(r * 1.6, r * 0.8, r); c.position.set((k % 2 ? 1 : -1) * (4 + Math.random() * 5), -1 + Math.random() * 5, -4 - Math.random() * 6); this.stage.add(c); }
    this.stageGob = null;
    // run objects
    this.gob = null;
    this.shadow = new THREE.Mesh(geo.cyl, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    this.shadow.visible = false; this.scene.add(this.shadow);
    this.dots = [];
    for (let k = 0; k < 12; k++) { const d = new THREE.Mesh(geo.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); d.visible = false; this.scene.add(d); this.dots.push(d); }
    this.ghost = [];
    for (let k = 0; k < 12; k++) { const d = new THREE.Mesh(geo.sphereLo, new THREE.MeshBasicMaterial({ color: 0x2b1f45, transparent: true, opacity: 0.35 })); d.visible = false; this.scene.add(d); this.ghost.push(d); }
    this.lastShot = null;
    // bubble shield / magnet glow, and the thing that chases Gob on boss levels
    this.aura = new THREE.Mesh(geo.sphere, new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.28, depthWrite: false })); this.aura.visible = false; this.scene.add(this.aura);
    this.chaser = new THREE.Group(); const cg = makeGrump(true); cg.scale.setScalar(1.5); this.chaser.add(cg); this.chaser.visible = false; this.scene.add(this.chaser);
    this.chonkEl = document.getElementById('chonk');
    this.flashEl = document.getElementById('flash');
    this.setWorld(WORLDS[0]);
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.showStage();
    this.last = performance.now();
    const loop = (now) => { const dt = Math.max(0, Math.min(0.034, (now - this.last) / 1000)); /* a late frame can carry an old time: the clock never runs backwards */ this.last = now; this.update(dt); this.renderer.render(this.scene, this.camera); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); }
  emit(evt, data) { for (const fn of this.handlers[evt] || []) fn(data); }
  radius(m) { return 0.5 + 0.11 * Math.sqrt(Math.max(1, m)); }
  flash(color) { const f = this.flashEl; f.style.background = color; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  setWorld(w) {
    if (this.sky) this.sky.dispose();
    this.sky = skyTexture(w); this.scene.background = this.sky;
    this.scene.fog = new THREE.Fog(w.fog, 70, 210);
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.w = w; this.h = h;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / aspect)), 52, 86);
    // On the home screen the buttons take a fixed strip at the bottom. On a short window that strip would cover Gob,
    // so the picture is slid up by a share of the missing height. Play modes use the whole picture.
    const lift = this.mode === 'stage' ? Math.round(clamp((812 - h) * 0.12, 0, 60) + (aspect > 0.8 ? h * 0.11 : 0)) : 0; // wide windows zoom in, so lift more
    if (lift) this.camera.setViewOffset(w, h, 0, lift, w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ input
  bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.down = { x: e.clientX, y: e.clientY, lx: e.clientX };
      if (this.mode === 'custom') { if (this.custom && this.custom.pointer) this.custom.pointer('down', e); return; }
      if (this.mode === 'stage') { this.emit('stageTap', { x: e.clientX / this.w, y: e.clientY / this.h }); return; }
      if (this.phase === 'aim') { this.aim.active = true; }
      else if (this.phase === 'smash' && this.smash) { if (this.smash.tap()) this.emit('tapped'); }
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.down) return;
      if (this.mode === 'custom') { if (this.custom && this.custom.pointer) this.custom.pointer('move', e); return; }
      if (this.phase === 'aim' && this.aim.active) {
        const p = clamp((e.clientY - this.down.y) / (this.h * 0.26), 0, 1), ax = clamp(-(e.clientX - this.down.x) / (this.w * 0.3), -1, 1);
        if (Math.abs(p - this.aim.p) > 0.04) sfx.stretch(p);
        this.aim.p = p; this.aim.x = ax;
      } else if (this.phase === 'roll' || this.phase === 'flight' || this.phase === 'roam') {
        const dx = e.clientX - this.down.lx; this.down.lx = e.clientX; this.down.cx = e.clientX; this.down.cy = e.clientY;
        this.run.steer += dx * (TRACK_W * 1.5 / Math.min(this.w, 560));
      }
    });
    const up = (e) => {
      if (this.mode === 'custom') { if (this.down && this.custom && this.custom.pointer) this.custom.pointer('up', e); this.down = null; return; }
      if (this.phase === 'aim' && this.aim.active) { this.aim.active = false; if (this.aim.p > 0.14) this.launch(); else { this.aim.p = 0; this.aim.x = 0; } }
      this.down = null;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Space' && this.phase === 'smash' && this.smash && this.smash.tap()) this.emit('tapped');
      if (e.code === 'Space' && this.phase === 'aim' && !e.repeat) { this.aim.p = 0.7; this.aim.x = 0; this.launch(); }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  // ------------------------------------------------------------------ stage
  showStage(formId = save.form, hatId = save.hat) {
    this.mode = 'stage'; this.phase = 'idle'; this.resize();
    this.clearRun();
    this.setWorld(WORLDS[0]);
    this.stage.visible = true;
    if (this.stageGob) this.stageGob.removeFromParent();
    this.stageGob = makeGob(formId, hatId);
    this.stageGob.position.y = 1; this.stage.add(this.stageGob);
    this.stage.userData.squish = 0;
    this.camPos.set(0, 1.9, 6.4); this.camLook.set(0, 1.15, 0);
    this.chonkEl.style.display = 'none';
    setMusicIntensity(0);
    this.emit('stageShown', { formId, hatId });
  }
  petStage() { this.stage.userData.squish = 1; const p = this.tmp.set(0, 2.2, 0.5); this.fx.burst(p, [0xff5e7a, 0xff9ec0], 6, { speed: 3, size: 0.16, grav: -3, life: 0.9 }); sfx.squeak(); haptic(10); }
  stageConfetti() { this.fx.burst(this.tmp.set(0, 2, 0), [0xff3e6e, 0xffd23f, 0x39c5ff, 0x8fe03a, 0xffffff], 90, { speed: 9, size: 0.2, grav: 9, life: 1.6 }); }

  // ------------------------------------------------------------------ run setup
  // Extra modes (Snap) run the scene themselves. A mode is an object with start(game), update(dt, t),
  // dispose(game) and, if it wants touches, pointer(kind, event) where kind is 'down', 'move' or 'up'.
  // It builds its own Level, sets game.camPos / game.camLook every frame, and leaves game.level alone.
  startCustom(mode) {
    this.clearRun();
    this.mode = 'custom'; this.phase = 'custom'; this.resize(); this.stage.visible = false; this.chonkEl.style.display = 'none';
    this.custom = mode; mode.start(this);
  }
  clearRun() {
    if (this.custom) { const c = this.custom; this.custom = null; if (c.dispose) c.dispose(this); }
    if (this.level) { this.level.dispose(); this.level = null; }
    if (this.smash) { this.smash.dispose(); this.smash = null; }
    if (this.gob) { this.gob.removeFromParent(); this.gob = null; }
    this.shadow.visible = false; this.aura.visible = false; this.chaser.visible = false; this.sun.position.set(...SUN);
    for (const d of this.dots) d.visible = false;
    for (const d of this.ghost) d.visible = false;
    this.fx.clear();
  }
  startLevel(index, attempt = 0, def = null) {
    this.clearRun();
    this.customDef = def;
    this.mode = 'run'; this.resize(); this.stage.visible = false;
    this.formId = save.form; this.hatId = save.hat;
    if (attempt === 0) this.lastShot = null;
    this.level = new Level(index, attempt, def);
    this.scene.add(this.level.group);
    this.setWorld(this.level.world);
    this.gob = makeGob(this.formId, this.hatId); this.scene.add(this.gob);
    this.run = { index, attempt, s: -22, px: 0, y: 1, vy: 0, vx: 0, v: 0, m: 1, r: this.radius(1), rShown: this.radius(1), steer: 0,
      counts: { plain: 0, spicy: 0, sweet: 0, frosty: 0 }, eaten: { plain: 0, spicy: 0, sweet: 0, frosty: 0 }, ids: {}, yuck: 0, combo: 0, comboT: 0,
      keys: 0, invuln: 0, boostT: 0, grounded: false, hidden: false, finished: false, golden: null, perfect: false, squash: 0, hudSig: '', base: 12.5 + Math.min(index, 24) * 0.12,
      time: 0, kick: 0, tube: -99, magnet: 0, shield: 0, chase: null, safeS: 16, tricks: 0, chain: 0, chainT: 0, trickCoins: 0, walls: 0, pins: 0, bites: 0, barkT: 2, sweatT: 0, worry: false, mood: 1, falls: 0, turnS: -99 };
    this.task = this.makeTask(this.level, index); this.taskSig = '';
    this.aim = { p: 0, x: 0, active: false };
    this.phase = 'aim'; this.spoonKick = 0;
    this.chonkEl.style.display = 'block';
    setMusicIntensity(1);
    const cx = this.level.at(-20).cx;
    this.camPos.set(cx, 5.0, 30.5); this.camLook.set(cx, 2.6, 6);
    this.emit('levelStart', { index, attempt, def: this.level.def });
    this.pushHud(true); this.pushTask();
  }
  restart() { const r = this.run; this.startLevel(r.index, r.attempt + 1, this.customDef); }
  power() {
    const r = this.run; if (!r) return null;
    if (r.yuck >= 4) return 'yuck';
    let best = null, n = 3;
    for (const f of ['plain', 'sweet', 'frosty', 'spicy']) if (r.counts[f] > n) { best = f; n = r.counts[f]; }
    return best;
  }
  pushHud(force) {
    const r = this.run, pw = this.power();
    const sig = `${r.m}|${pw}|${r.keys}|${r.counts.plain},${r.counts.spicy},${r.counts.sweet},${r.counts.frosty},${r.yuck}`;
    const prog = clamp((r.s) / this.level.finish, 0, 1);
    if (force || sig !== r.hudSig) { r.hudSig = sig; this.emit('hud', { m: r.m, power: pw, keys: r.keys, counts: r.counts, yuck: r.yuck }); this.chonkEl.textContent = r.m; this.chonkEl.dataset.power = pw || ''; }
    this.emit('progress', prog);
  }
  // ------------------------------------------------------------------ mission pill, barks, tricks
  // One small counted goal per level, shown as a pill ("Spicy snacks 3/10"). Always optional.
  makeTask(L, index) {
    if (index < 2 || L.def.feast || L.def.gauntlet) return null;
    const names = L.marks.map((m) => m.name), has = (n) => names.includes(n), c = [];
    const hazards = names.filter((n) => TRICKY[n === 'rocks' ? 'rock' : n === 'pins' ? 'pin' : n]).length;
    if (hazards >= 2) c.push({ kind: 'tricks', need: Math.min(5, 2 + hazards), label: 'Near misses' });
    for (const f of ['spicy', 'sweet', 'frosty']) if (L.def.chunks.filter((x) => x.includes(f)).length >= 2) c.push({ kind: 'eat', flavor: f, need: 10, label: `${FLAVORS[f].icon} ${FLAVORS[f].name} snacks` });
    if (has('pins')) c.push({ kind: 'pins', need: 5, label: 'Grump pins' });
    c.push({ kind: 'bites', need: Math.min(60, 26 + index), label: 'Snacks eaten' });
    const t = c[index % c.length]; t.have = 0; t.done = false; return t;
  }
  pushTask() {
    const tk = this.task, r = this.run; if (!tk) { this.emit('task', null); return; }
    tk.have = Math.min(tk.need, tk.kind === 'tricks' ? r.tricks : tk.kind === 'eat' ? r.eaten[tk.flavor] : tk.kind === 'pins' ? r.pins : r.bites);
    const sig = `${tk.have}`; if (sig === this.taskSig) return; this.taskSig = sig;
    if (!tk.done && tk.have >= tk.need) { tk.done = true; sfx.star(2); haptic(25); this.fx.pop('MISSION DONE!  +25', this.gob.position, 'big gold'); }
    this.emit('task', tk);
  }
  bark(kind) {
    const r = this.run, pool = BARKS[kind]; if (!r || r.barkT > 0 || !pool) return;
    let line; do { line = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && line === this.lastBark);
    this.lastBark = line; r.barkT = 4.5;
    this.fx.pop(line, this.tmp2.copy(this.gob.position).setY(this.gob.position.y + r.rShown + 1.5), 'bark');
  }
  trick(it) {
    const r = this.run;
    r.chain = r.chainT > 0 ? Math.min(r.chain + 1, 5) : 1; r.chainT = 3.2; r.tricks++;
    const val = r.chain * 2; r.trickCoins += val;
    this.fx.pop(`${TRICK_WORDS[r.chain - 1]}  +${val}`, this.gob.position, 'trick');
    sfx.eat(3 + r.chain * 2); haptic(12);
    if (r.chain === 5) { this.fx.banner('UNTOUCHABLE!', 'combo'); sfx.perfect(); } else if (r.chain === 1) this.bark('close');
  }
  wpos(it, out = this.tmp2) { return this.level.toWorld(it.x, it.y, it.s, out); }

  // ------------------------------------------------------------------ aim + launch
  launchVel(p, ax) { return { vf: 12 + 20.3 * p, vy: 8 + 7 * p, vx: ax * 4.2 }; }
  bowlPos(out) { const sp = this.level.spoon; sp.group.updateMatrixWorld(true); return sp.arm.localToWorld(out.copy(sp.bowlLocal)); }
  updateAim(dt, t) {
    const sp = this.level.spoon, a = this.aim, r = this.run;
    sp.arm.rotation.x = lerp(sp.arm.rotation.x, a.p * 0.42, Math.min(1, dt * 18));
    this.bowlPos(this.tmp); this.tmp.y += r.rShown * 0.8;
    this.gob.position.copy(this.tmp);
    this.gob.scale.setScalar(r.rShown);
    this.gob.rotation.y = 0.35; // glances back at the player
    animateGob(this.gob, dt, t, { mouthOpen: 0.25 + a.p * 0.75 });
    const show = a.active && a.p > 0.05;
    if (show) {
      const v = this.launchVel(a.p, a.x); let x = this.tmp.x, y = this.tmp.y, z = this.tmp.z, vy = v.vy;
      for (let k = 0; k < this.dots.length; k++) {
        const d = this.dots[k], step = 0.075;
        x += v.vx * step; y += vy * step; z -= v.vf * step; vy -= G_AIR * step;
        d.position.set(x, y, z); d.scale.setScalar(0.2 - k * 0.008); d.visible = true;
      }
    } else for (const d of this.dots) d.visible = false;
    const cx = this.level.at(-20).cx;
    this.tmp2.set(cx - a.x * 1.5, 5.0 - a.p * 0.6, 30.5 + a.p * 2.2); this.camPos.lerp(this.tmp2, 1 - Math.exp(-dt * 6));
    this.tmp2.set(cx + a.x * 2, 2.6 + a.p * 1.5, 6); this.camLook.lerp(this.tmp2, 1 - Math.exp(-dt * 6));
    this.placeLabel(this.gob.position.x, this.gob.position.y, this.gob.position.z, r.rShown);
  }
  launch() {
    const a = this.aim, r = this.run, v = this.launchVel(a.p, a.x);
    this.bowlPos(this.tmp);
    r.px = this.tmp.x; r.y = this.tmp.y + r.rShown * 0.8; r.s = -this.tmp.z;
    r.v = v.vf; r.vy = v.vy; r.vx = v.vx;
    this.phase = 'flight'; this.spoonKick = 1;
    for (let k = 0; k < this.dots.length; k++) { this.ghost[k].position.copy(this.dots[k].position); this.ghost[k].scale.copy(this.dots[k].scale); this.ghost[k].visible = false; this.dots[k].visible = false; }
    this.lastShot = true;
    sfx.fling(); haptic(25);
    this.emit('launched');
  }

  // ------------------------------------------------------------------ helpers
  groundAt(s, x) {
    const L = this.level, p = L.at(s);
    if (!p.solid || Math.abs(x - p.cx) > p.w / 2 + 0.2) return null;
    if (p.gr > p.gl && x > p.cx + p.gl + 0.1 && x < p.cx + p.gr - 0.1) return null; // the hole down the middle of a fork
    for (const h of L.holes) if (s > h.s0 && s < h.s1 && x > h.x0 && x < h.x1) return null;
    return p.y;
  }
  eat(it, id) {
    const r = this.run, f = FOODS[id], pos = this.gob.position;
    it.alive = false; it.mesh.visible = false;
    if (f.v > 0) {
      r.bites++; r.m += f.v; r.counts[f.flavor] += f.v; r.eaten[f.flavor] += f.v; r.ids[id] = (r.ids[id] || 0) + 1;
      // Good food settles the stomach: every 6 points eaten cancels one yuck, so a bad start is recoverable.
      if (r.yuck > 0) { r.settle = (r.settle || 0) + f.v; if (r.settle >= 6) { r.settle -= 6; r.yuck -= 1; if (r.yuck === 3) this.fx.pop('TUMMY SETTLED!', pos, 'big ' + f.flavor); } }
      r.combo = r.comboT > 0 ? r.combo + 1 : 0; r.comboT = 0.7;
      if (f.v >= 3) { sfx.bigEat(); haptic(18); this.fx.pop(`+${f.v}`, pos, 'big ' + f.flavor); } else { sfx.eat(r.combo); haptic(6); this.fx.pop('+1', pos, f.flavor); }
      this.fx.burst(this.wpos(it), FLAVORS[f.flavor].color, f.v >= 3 ? 10 : 4, { speed: 4, size: 0.14, life: 0.45 });
      r.squash = 0.35;
      if (r.combo === 5) this.bark('yum');
      if (r.combo > 0 && r.combo % 8 === 0) this.fx.banner(['YUM!', 'NOM STREAK!', 'CHOMP!', 'UNSTOPPABLE!'][Math.min(3, r.combo / 8 - 1)], 'combo');
    } else {
      r.m = Math.max(1, r.m + f.v); r.yuck += 1; r.combo = 0; r.bad = (r.bad || 0) + 1;
      sfx.yuck(); haptic(30); this.fx.pop('YUCK!', pos, 'yuck'); this.fx.shake(0.4);
      this.fx.burst(pos, [0x7d8f2f, 0x5a6b1c], 8, { speed: 4, size: 0.18 });
    }
    this.gob.userData.open = 1;
  }
  hurt(k, label) {
    const r = this.run;
    if (r.invuln > 0 || this.phase !== 'roll') return;
    if (r.shield > 0) { r.shield = 0; r.invuln = 0.9; sfx.shatter(); haptic(20); this.fx.pop('BUBBLE POPPED!', this.gob.position, 'frosty'); this.fx.burst(this.gob.position, [0x7fe3ff, 0xffffff], 14, { speed: 6, size: 0.18 }); return; }
    if (r.m <= 1) { this.fail('pop'); return; }
    r.chain = 0; r.chainT = 0; r.barkT = Math.min(r.barkT, 0.4); this.bark('ouch');
    const lost = Math.min(r.m - 1, k);
    r.m -= lost; r.invuln = 0.9; r.v *= 0.45; r.combo = 0; r.bad = (r.bad || 0) + 1;
    for (const f of ['plain', 'spicy', 'sweet', 'frosty']) r.counts[f] = Math.max(0, Math.round(r.counts[f] * (r.m / (r.m + lost))));
    sfx.bonk(); haptic(40); this.fx.shake(0.7);
    this.fx.pop(`${label}  -${lost}`, this.gob.position, 'hurt');
    this.fx.burst(this.gob.position, [0xf2b84b, 0xff4b2b, 0xff6fc3, 0x4fc8ff], 6 + lost * 2, { speed: 7, size: 0.2 });
  }
  fail(kind) {
    if (this.phase === 'fail') return; tlFail();
    const r = this.run, was = this.phase;
    this.phase = 'fail'; this.failT = 0; this.failKind = kind;
    save.splats += 1; persist();
    const text = { fall: 'WHEEE—', pop: 'POP!', small: 'TOO SMALL!', gap: 'SO CLOSE!' }[kind] || 'SPLAT!';
    this.respawning = kind === 'fall' && was === 'roll' && r.s > 20;
    this.fx.banner(this.respawning ? 'OOPS!' : text, 'fail');
    if (kind === 'pop' || kind === 'small') { this.fx.burst(this.gob.position, [0x8fe03a, 0xd9f79a, 0xffffff], 40, { speed: 9, size: 0.3 }); this.gob.visible = kind === 'small'; this.fx.shake(1); sfx.splat(); }
    else sfx.fall();
    haptic(60);
    this.emit('fail', { kind, splats: save.splats, attempt: r.attempt + 1 });
  }

  // ------------------------------------------------------------------ flight (after the spoon)
  updateFlight(dt, t) {
    const r = this.run;
    r.px += (r.vx + r.steer * 2) * dt; r.steer = 0;
    r.s += r.v * dt; r.y += r.vy * dt; r.vy -= G_AIR * dt;
    this.gob.userData.body.rotation.x -= dt * 9;
    this.gob.rotation.y = this.level.frame(r.s).th;
    animateGob(this.gob, dt, t, { mouthOpen: 1, bounce: false });
    this.collectAir();
    const g = this.groundAt(r.s, r.px);
    if (g !== null && r.vy < 0 && r.y - r.rShown <= g && r.y - r.rShown > g - 1.2) {
      r.y = g + r.rShown; r.vy = 0; r.grounded = true; this.phase = 'roll';
      r.v = r.base;
      const ds = Math.abs(r.s - this.level.launchRing), dx = Math.abs(r.px - this.level.at(r.s).cx);
      sfx.land(); r.squash = 0.6; this.fx.shake(0.4);
      this.fx.burst(this.level.toWorld(r.px, g + 0.1, r.s, this.tmp), 0xffffff, 12, { speed: 5, size: 0.22, up: 0.3 });
      if (ds < 2.6 && dx < 2.6) { r.perfect = true; r.m += 3; r.counts.plain += 3; r.boostT = 1.6; this.fx.banner('BULLSEYE!  +3', 'combo'); sfx.perfect(); haptic(30); }
      this.emit('landed');
    } else if (r.y < this.level.at(r.s).b - 9) this.fail(r.s < 2 ? 'gap' : 'fall');
    this.placeGob(dt);
    this.chaseCam(dt, 1);
  }
  collectAir() {
    const r = this.run;
    for (const it of this.level.items) {
      if (!it.alive || it.type !== 'food') continue;
      const ds = it.s - r.s; if (ds < -2 || ds > 2) continue;
      if (Math.hypot(it.x - r.px, it.y - r.y, ds) < r.rShown * 0.9 + it.r) this.eat(it, it.food);
    }
  }

  // ------------------------------------------------------------------ roll
  updateRoll(dt, t) {
    const r = this.run, L = this.level, prevS = r.s;
    r.time += dt;
    const inTube = r.tube > r.s, p0 = L.at(r.s);
    // steering
    let k = 0; if (this.keys.ArrowLeft || this.keys.KeyA) k -= 1; if (this.keys.ArrowRight || this.keys.KeyD) k += 1;
    let steer = r.steer + k * 10 * dt; r.steer = 0;
    if (inTube) steer *= 0.25;
    // A turn pushes Gob toward the outside edge, harder the faster he goes (heading grows on a left turn, so outside is +x).
    const drift = r.grounded && !inTube && !r.finished ? clamp(0.15 * r.v * r.v * p0.kappa, -3, 3) : 0;
    r.kick *= Math.exp(-dt * 4.5);
    r.px += steer + (drift + r.kick) * dt;
    if (inTube) r.px = lerp(r.px, p0.cx, Math.min(1, dt * 5));
    r.lean = lerp(r.lean || 0, clamp(steer / Math.max(dt, 0.001) / 14 - drift * 0.3, -1, 1), Math.min(1, dt * 10));
    if (Math.abs(p0.kappa) > 0.03 && r.s - r.turnS > 40) { r.turnS = r.s; this.bark('turn'); }
    // speed
    r.boostT = Math.max(0, r.boostT - dt); r.invuln = Math.max(0, r.invuln - dt); r.comboT = Math.max(0, r.comboT - dt);
    r.chainT = Math.max(0, r.chainT - dt); r.barkT = Math.max(0, r.barkT - dt); r.magnet = Math.max(0, r.magnet - dt);
    const target = r.base * (r.boostT > 0 ? 1.6 : 1) * (inTube ? 1.35 : 1);
    r.v = lerp(r.v, target, 1 - Math.exp(-dt * 3));
    r.s += r.v * dt;
    r.r = this.radius(r.m); r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 10));
    const rad = r.rShown, p = L.at(r.s);
    if (r.finished) r.px = lerp(r.px, clamp(r.px, p.cx - 2.6, p.cx + 2.6), 0.2);
    // ground
    const g = this.groundAt(r.s, r.px);
    if (r.grounded) {
      if (g === null) { r.grounded = false; }
      else if (g < r.y - rad - Math.max(0.25, r.v * dt * 0.9)) { r.grounded = false; }
      else { const ny = g + rad; r.vy = clamp((ny - r.y) / dt, -30, 22); r.y = ny; if (p.rail) r.px = clamp(r.px, p.cx - p.w / 2 + rad * 0.75 + 0.2, p.cx + p.w / 2 - rad * 0.75 - 0.2); }
      if (!r.grounded && r.vy > 4) { sfx.jump(); }
      // remember the last wide, whole piece of road: a fall puts Gob back there instead of restarting the level
      if (r.grounded && p.gr <= p.gl && p.w > TRACK_W - 0.3 && r.v > 0) r.safeS = r.s;
    }
    if (!r.grounded) {
      r.vy -= G_ROLL * dt; r.y += r.vy * dt;
      if (g !== null && r.vy <= 0 && r.y - rad <= g && r.y - rad > g - 1.1) { r.y = g + rad; r.grounded = true; r.squash = Math.min(0.7, -r.vy / 28); if (r.vy < -8) { sfx.land(); this.fx.burst(L.toWorld(r.px, g + 0.1, r.s, this.tmp), 0xffffff, 8, { speed: 4, size: 0.2, up: 0.3 }); } r.vy = 0; }
      else if (r.y < p.b - 9) { this.fail('fall'); return; }
    }
    const low = r.y - rad - p.y; // how far Gob's underside is above the road
    // items
    r.hidden = false; let worry = false;
    for (const it of L.items) {
      const ds = it.s - r.s;
      if (it.mesh) it.mesh.visible = it.alive && ds > -14 && ds < 100;
      if (!it.alive || ds < -14 || ds > 100) continue;
      if (it.spin) it.mesh.rotation.y += dt * 2.2;
      const dx = it.x - r.px;
      switch (it.type) {
        case 'food':
          if (r.magnet > 0 && FOODS[it.food].v > 0 && ds > -1 && ds < 9 && Math.abs(dx) < 5.5) { const kk = Math.min(1, dt * 7); it.x += (r.px - it.x) * kk; it.y += (r.y - it.y) * kk; it.mesh.position.x = it.x; it.mesh.position.y = it.y; }
          if (ds > -2 && ds < 2.5 && Math.hypot(it.x - r.px, it.y - r.y, ds) < rad * 0.9 + it.r) this.eat(it, it.food);
          else if (it.food === 'sock' && !it.tricked && prevS <= it.s + 1.2 && r.s > it.s + 1.2) { it.tricked = true; if (Math.abs(dx) < rad * 0.9 + it.r + 0.7 && r.invuln <= 0) this.trick(it); }
          break;
        case 'rock': if (Math.abs(ds) < 2.5 && Math.hypot(dx, ds) < rad * 0.8 + it.r * 0.8 && low < 1.1) { it.alive = false; this.fx.burst(this.wpos(it), [0x8a8f9c, 0x5f6470], 12, { speed: 7, size: 0.26 }); this.hurt(3, 'OUCH'); } break;
        case 'gate': if (prevS < it.s && r.s >= it.s && !it.used) this.gate(it); break;
        case 'wall': {
          // The number sign turns green once Gob is big enough, so the player knows before the hit.
          const ok = r.m >= it.need;
          if (it.ok !== ok) { if (ok && it.ok === false && ds > 0 && ds < 45) { this.fx.pop('BIG ENOUGH!', this.gob.position, 'big plain'); sfx.gate(); } it.ok = ok; it.label.material.color.setHex(ok ? 0x8dff5e : 0xffffff); }
          if (!ok && ds > 0 && ds < 34) worry = true;
          if (prevS + rad < it.s && r.s + rad >= it.s) this.wall(it);
          break;
        }
        case 'jump': if (prevS < it.s && r.s >= it.s && r.grounded) { r.vy = 12.5; r.grounded = false; r.squash = 0.4; sfx.jump(); haptic(15); } break;
        case 'boost': if (Math.abs(ds) < 1.6 && Math.abs(dx) < 2.2 && r.grounded && r.boostT < 1.2) { r.boostT = 2.1; sfx.boost(); haptic(20); this.fx.pop('ZOOM!', this.gob.position, 'frosty'); this.bark('zoom'); } break;
        case 'key': if (Math.hypot(dx, it.y - r.y, ds) < rad + it.r) { it.alive = false; r.keys++; sfx.key(); haptic(20); this.fx.pop('KEY!', this.gob.position, 'gold'); this.fx.burst(this.wpos(it), 0xffd23f, 12, { speed: 5, size: 0.16 }); } break;
        case 'golden': if (it.mesh.userData.ring) it.mesh.userData.ring.rotation.x += dt * 3; if (Math.hypot(dx, ds) < rad + it.r) { it.alive = false; r.golden = it.secret; sfx.secret(); haptic(60); this.flash('#ffe04a'); this.fx.banner('GOLDEN SNACK!', 'gold'); this.fx.burst(this.wpos(it), [0xffd23f, 0xffffff], 40, { speed: 8, size: 0.2, life: 1.2 }); this.emit('secret', it.secret); } break;
        case 'bush': if (Math.hypot(dx, ds) < it.r + rad * 0.4) { r.hidden = true; if (!it.shaken || t - it.shaken > 0.25) { it.shaken = t; this.fx.burst(this.gob.position, [0x2fae5a, 0x3fcf6e], 5, { speed: 4, size: 0.16 }); sfx.tick(); } it.mesh.scale.setScalar(1 + Math.sin(t * 40) * 0.05); } break;
        case 'spinner': {
          it.ang += it.vel * dt; it.arm.rotation.y = it.ang;
          if (Math.abs(ds) < it.len + rad + 1 && low < 1.2) {
            const ex = Math.cos(it.ang) * it.len, es = Math.sin(it.ang) * it.len, qx = r.px - it.x, qs = r.s - it.s;
            const tt = clamp((qx * ex + qs * es) / (it.len * it.len), -1, 1);
            if (Math.hypot(qx - ex * tt, qs - es * tt) < rad * 0.85 + 0.3) this.hurt(3, 'BONK');
          }
          break;
        }
        case 'mallet': {
          const c = ((t + it.phase) % it.period) / it.period, down = c > 0.84;
          it.head.position.y = down ? 0 : c < 0.25 ? lerp(0, 3.6, c / 0.25) : 3.6 + (c > 0.7 ? Math.sin(t * 50) * 0.08 : 0);
          it.shadow.material.opacity = c > 0.6 ? 0.5 : 0.2; it.shadow.scale.x = it.shadow.scale.z = c > 0.6 ? 1.05 : 0.8;
          if (down && !it.wasDown && Math.abs(ds) < 26) { this.fx.shake(0.2); sfx.tick(); }
          it.wasDown = down;
          if (down && Math.abs(ds) < rad * 0.7 + 0.8 && Math.abs(dx) < rad * 0.7 + 0.8) this.hurt(4, 'SQUISH');
          break;
        }
        case 'spot': {
          it.x = L.at(it.s).cx + Math.sin(t * it.w + it.phase) * it.amp; it.mesh.position.x = it.x; it.cool = Math.max(0, it.cool - dt);
          const seen = !r.hidden && it.cool <= 0 && Math.hypot(it.x - r.px, ds) < it.r * 0.85 + rad * 0.25;
          it.disc.material.color.set(seen || it.cool > 1 ? 0xff3e3e : 0xfff27a);
          if (seen) { it.cool = 1.6; sfx.spotted(); this.fx.banner('SPOTTED!', 'fail'); const before = r.invuln; r.invuln = 0; this.hurt(Math.max(3, Math.round(r.m * 0.35)), 'CAUGHT'); if (this.phase !== 'roll') return; r.invuln = Math.max(before, 0.9); }
          break;
        }
        case 'trapdoor': {
          if (it.state === 0 && ds < 7.5 && ds > 0) { it.state = 1; it.t = 0; sfx.prank(); }
          else if (it.state === 1) { it.t += dt; it.mesh.rotation.z = Math.sin(it.t * 70) * 0.06; if (it.t > 0.3) { it.state = 2; L.holes.push({ s0: it.s - it.len, s1: it.s + it.len, x0: it.x - it.half, x1: it.x + it.half }); it.mesh.material = new THREE.MeshBasicMaterial({ color: 0x120a22 }); it.mesh.rotation.z = 0; it.mesh.scale.y = 0.02; it.mesh.position.y += 0.16; if (it.bait && it.bait.alive) { it.bait.alive = false; it.bait.mesh.visible = false; this.fx.burst(this.wpos(it.bait), 0xf2b84b, 8, { speed: 3, size: 0.2 }); } this.fx.pop('GOTCHA!', this.wpos(it), 'hurt'); } }
          break;
        }
        case 'runaway': {
          if (it.state === 0 && ds < 10) { it.state = 1; it.legs.visible = true; sfx.prank(); this.fx.pop('NOPE!', this.wpos(it), 'hurt'); }
          else if (it.state === 1) { const edge = L.at(it.s).cx + it.dir * (TRACK_W / 2 - 1); it.x += it.dir * 8 * dt; it.mesh.position.y = it.y + Math.abs(Math.sin(t * 22)) * 0.3; if ((it.dir > 0 && it.x >= edge) || (it.dir < 0 && it.x <= edge)) { it.x = edge; it.state = 2; } it.mesh.position.x = it.x; }
          if (Math.hypot(it.x - r.px, ds) < rad + it.r && Math.abs(ds) < 2.5) { it.alive = false; it.mesh.visible = false; r.m += 5; r.counts.sweet += 5; r.eaten.sweet += 5; r.ids.cake = (r.ids.cake || 0) + 1; r.bites++; sfx.bigEat(); haptic(30); this.fx.pop('GOT YOU!  +5', this.gob.position, 'big sweet'); this.fx.burst(this.wpos(it), 0xff6fc3, 14, { speed: 6, size: 0.2 }); }
          break;
        }
        case 'fake': {
          if (it.state === 0 && ds < 9) { it.state = 1; it.t = 0; sfx.prank(); this.fx.banner('LOL NOPE', 'fail'); }
          else if (it.state === 1) { it.t += dt; it.mesh.position.z -= 46 * dt; it.mesh.position.y = it.y + Math.abs(Math.sin(it.t * 16)) * 0.8 + Math.max(0, it.t - 0.5) * 14; if (it.t > 2) it.alive = false; }
          break;
        }
        // --- Grump bowling pins: big enough and they fly, too small and they hurt
        case 'pin': {
          if (it.fly) { const f = it.fly; f.t += dt; it.mesh.position.x += f.vx * dt; it.mesh.position.z -= f.vs * dt; it.mesh.position.y += f.vy * dt; f.vy -= 26 * dt; it.mesh.rotation.x -= dt * 14; it.mesh.rotation.z += dt * 9 * f.dir; if (f.t > 1.3) { it.alive = false; it.mesh.visible = false; } break; }
          if (r.m < it.need && ds > 0 && ds < 28) worry = true;
          if (Math.abs(ds) < 2.5 && Math.hypot(dx, ds) < rad * 0.85 + it.r && low < 1.3) {
            if (r.m >= it.need) {
              const dir = dx >= 0 ? 1 : -1; it.fly = { t: 0, vx: dir * (3 + Math.random() * 5), vy: 9 + Math.random() * 5, vs: r.v * 1.5, dir };
              it.set.hit++; r.pins++; sfx.impact(); haptic(18); this.fx.burst(this.wpos(it), [0x8d7bb5, 0xffffff], 6, { speed: 6, size: 0.2 });
              if (it.set.hit === it.set.n) { r.m += 3; r.counts.plain += 3; this.fx.banner('STRIKE!  +3', 'combo'); sfx.perfect(); haptic(40); this.timeScale = 0.5; }
              else this.fx.pop(`${it.set.hit}!`, this.gob.position, 'big gold');
            } else { it.alive = false; it.mesh.visible = false; this.fx.burst(this.wpos(it), [0x8d7bb5, 0x5f4d8a], 10, { speed: 6, size: 0.24 }); this.hurt(2, 'BONK'); }
          }
          break;
        }
        // --- rolling pin sweeping from side to side
        case 'roller': {
          it.x = L.at(it.s).cx + Math.sin(t * it.w + it.phase) * it.amp; it.mesh.position.x = it.x;
          if (Math.abs(ds) < it.half + rad * 0.5 && Math.abs(it.x - r.px) < it.r + rad * 0.8 && low < 1.0) { this.hurt(3, 'ROLLED'); r.kick = (r.px >= it.x ? 1 : -1) * 5; }
          break;
        }
        // --- swinging ball on a rope
        case 'pendulum': {
          const a = Math.sin(t * it.w + it.phase) * it.amp; it.arm.rotation.z = a;
          if (Math.abs(ds) < it.r + rad * 0.6) { const bx = it.x + Math.sin(a) * it.len, by = it.y + it.H - Math.cos(a) * it.len; if (Math.hypot(bx - r.px, by - r.y) < it.r + rad * 0.8) { this.hurt(3, 'WHAM'); r.kick = (r.px >= bx ? 1 : -1) * 6; } }
          break;
        }
        // --- bouncy mushrooms: no damage, but they throw Gob sideways
        case 'bumper': {
          it.cool = Math.max(0, it.cool - dt); it.mesh.scale.setScalar(1 + it.cool * 0.9);
          if (it.cool <= 0 && Math.abs(ds) < 2.5 && Math.hypot(dx, ds) < rad * 0.8 + it.r && low < 1.2) { it.cool = 0.45; r.kick = (dx > 0 ? -1 : 1) * 9; r.squash = 0.5; sfx.jump(); haptic(15); this.fx.pop('BOING!', this.gob.position, 'sweet'); }
          break;
        }
        // --- two blocks that clap shut: they shake first, then close
        case 'crusher': {
          const c = ((t + it.phase) % it.period) / it.period;
          const shut = c > 0.82 ? 1 : c > 0.66 ? (c - 0.66) / 0.16 : c < 0.1 ? 1 - c / 0.1 : 0;
          const shake = c > 0.42 && c <= 0.66 ? Math.sin(t * 60) * 0.07 : 0, inner = lerp(2.6, 1.2, shut); // half the width of the slot
          for (const j of it.jaws) j.position.x = it.slot + j.userData.sx * (inner + it.W / 2) + shake;
          if (shut >= 1 && !it.wasShut && Math.abs(ds) < 30) { this.fx.shake(0.25); sfx.impact(); }
          it.wasShut = shut >= 1;
          if (Math.abs(ds) < it.half + rad * 0.5 && Math.abs(r.px - it.x - it.slot) + rad * 0.55 > inner) this.hurt(4, 'CRUNCH');
          break;
        }
        case 'tube': if (prevS < it.s && r.s >= it.s) { r.tube = it.s1; sfx.rush(); haptic(20); r.barkT = 0; this.bark('tube'); } break;
        case 'pickup': {
          it.ring.rotation.z += dt * 3; it.mesh.position.y = it.y + Math.sin(t * 3) * 0.15;
          if (Math.hypot(dx, it.y - r.y, ds) < rad + it.r) {
            it.alive = false; it.mesh.visible = false; sfx.key(); haptic(20);
            if (it.kind === 'magnet') { r.magnet = 7; this.fx.banner('SNACK MAGNET!', 'combo'); } else { r.shield = 1; this.fx.banner('BUBBLE SHIELD!', 'combo'); }
            this.fx.burst(this.wpos(it), [0xffffff, it.kind === 'magnet' ? 0xff3e6e : 0x7fe3ff], 16, { speed: 6, size: 0.18 });
          }
          break;
        }
        case 'chaser': if (prevS < it.s && r.s >= it.s) { it.alive = false; r.chase = { s: r.s - 15, v: r.base * 0.8 }; this.chaser.visible = true; sfx.grump(); this.fx.banner('RUN!', 'fail'); r.barkT = 0.8; } break;
        default: break;
      }
      if (this.phase !== 'roll') return;
      // passing a hazard without getting hurt is a trick; a run of them is worth more each time
      if (TRICKY[it.type] && it.alive && !it.tricked && !it.fly && prevS <= it.s + 1.4 && r.s > it.s + 1.4) {
        it.tricked = true;
        const near = it.type === 'rock' || it.type === 'pin' ? Math.abs(it.x - r.px) < rad * 0.8 + it.r + 0.9 : it.type === 'mallet' ? Math.abs(it.x - r.px) < 1.5 : true;
        if (near && r.invuln <= 0) this.trick(it);
      }
    }
    // the chaser: a little faster than Gob, so only clean rolling and zoom pads keep it away
    if (r.chase) {
      const c = r.chase;
      if (r.finished) { r.chase = null; r.escaped = true; this.chaser.visible = false; this.fx.banner('ESCAPED!', 'combo'); sfx.win(); this.fx.burst(this.chaser.position, [0x8d7bb5, 0xffffff], 24, { speed: 8, size: 0.3 }); }
      else {
        c.v = lerp(c.v, r.base * 1.09, 1 - Math.exp(-dt * 1.2)); c.s += c.v * dt;
        if (c.s > r.s - 1.6 - rad) { this.hurt(4, 'CHOMP'); if (this.phase !== 'roll') return; c.s = r.s - 13; c.v = r.base * 0.55; }
        const cp = L.at(c.s); L.toWorld(cp.cx + Math.sin(t * 1.3) * 1.2, cp.y + 1.6 + Math.abs(Math.sin(t * 7)) * 0.5, c.s, this.chaser.position);
        this.chaser.rotation.y = L.frame(c.s).th; this.chaser.children[0].rotation.x -= dt * 6;
        if (r.s - c.s < 7) this.bark('chase');
      }
    }
    // mood: Gob sweats when a wall ahead is still too big for him
    if (worry !== r.worry) { r.worry = worry; this.chonkEl.dataset.worry = worry ? '1' : ''; if (worry) this.bark('small'); }
    if (worry) { r.sweatT -= dt; if (r.sweatT <= 0) { r.sweatT = 0.28; this.fx.burst(this.tmp2.copy(this.gob.position).setY(r.y + rad * 0.9), 0x7fd4ff, 2, { speed: 2.5, size: 0.12, life: 0.5 }); } }
    const mood = r.chase || worry ? 2 : 1; if (mood !== r.mood) { r.mood = mood; setMusicIntensity(mood); }
    // finish + smash
    if (!r.finished && r.s >= L.finish) { r.finished = true; sfx.gate(); this.emit('finishLine'); }
    if (r.s >= L.end - 0.2) { this.beginSmash(); return; }
    // presentation
    this.gob.userData.body.rotation.x -= (r.v * dt) / rad;
    this.gob.userData.body.rotation.z = lerp(this.gob.userData.body.rotation.z, -r.lean * 0.5, Math.min(1, dt * 8));
    animateGob(this.gob, dt, t, { mouthOpen: r.comboT > 0.35 ? 1 : worry ? 0.55 : 0.2, bounce: false });
    this.gob.rotation.y = p.th;
    this.placeGob(dt);
    this.chaseCam(dt, 1);
    this.pushHud(false); this.pushTask();
  }
  // Put Gob back on the last good piece of road after a fall (costs 3 chonk and a moment, not the level).
  respawn() {
    const r = this.run, L = this.level;
    let s = Math.max(16, r.safeS - 6), x = null;
    for (let tries = 0; tries < 12 && x === null; tries++, s -= 2) {
      for (const u of [0, -1.9, 1.9]) { const c = L.at(s).cx + u; let ok = true; for (let d = 0; d <= 9; d += 1.5) if (this.groundAt(s + d, L.at(s + d).cx + u) === null) { ok = false; break; } if (ok) { x = c; break; } }
    }
    if (x === null) { this.restart(); return; }
    s += 2;
    r.s = s; r.px = x; r.y = this.groundAt(s, x) + r.rShown; r.vy = 0; r.v = r.base * 0.7; r.kick = 0; r.steer = 0; r.grounded = true; r.invuln = 1.6; r.boostT = 0; r.tube = -99;
    const lost = Math.min(r.m - 1, 3); r.m -= lost; r.bad = (r.bad || 0) + 1; r.falls++; r.combo = 0; r.chain = 0;
    if (r.chase) r.chase.s = Math.min(r.chase.s, s - 14);
    this.phase = 'roll'; this.gob.visible = true; this.gob.userData.body.rotation.set(0, 0, 0);
    this.fx.pop(lost ? `BACK YOU GO  -${lost}` : 'BACK YOU GO', L.toWorld(x, r.y + 1, s, this.tmp), 'hurt'); sfx.jump();
    this.placeGob(0.016); this.chaseCam(1, 1);
  }
  gate(it) {
    const r = this.run, hit = Math.abs(it.x - r.px) <= it.half + 0.1;
    if (!hit) return;
    for (const o of this.level.items) if (o.type === 'gate' && o.pair === it.pair) o.used = true;
    it.mesh.visible = false; it.alive = false;
    const e = it.eff, pos = this.gob.position;
    if (e === 'x2') { const add = Math.min(r.m, 30); r.m += add; for (const f of Object.keys(r.counts)) r.counts[f] *= 2; sfx.gate(); this.fx.pop(`x2!  +${add}`, pos, 'big gold'); }
    else if (e === 'plus5') { r.m += 5; r.counts.plain += 5; sfx.gate(); this.fx.pop('+5', pos, 'big gold'); }
    else if (e === 'sock') { r.bad = (r.bad || 0) + 1; r.m = Math.max(1, r.m - 5); r.yuck += 2; sfx.yuck(); this.fx.shake(0.6); this.fx.pop('EW!  -5', pos, 'yuck'); haptic(40); return; }
    else { const tot = r.counts.plain + r.counts.spicy + r.counts.sweet + r.counts.frosty + 4; r.counts = { plain: 0, spicy: 0, sweet: 0, frosty: 0 }; r.counts[e] = tot; r.m += 4; r.eaten[e] += 4; sfx.gate(); this.fx.pop(`ALL ${FLAVORS[e].name.toUpperCase()}!`, pos, 'big ' + e); this.flash(FLAVORS[e].css); }
    r.squash = 0.5; haptic(25);
    this.fx.burst(pos, [0xffffff, 0xffd23f], 16, { speed: 7, size: 0.2 });
  }
  wall(it) {
    const r = this.run;
    if (r.m >= it.need) {
      it.alive = false; it.mesh.visible = false;
      for (const b of it.bricks) { b.getWorldPosition(this.tmp); this.fx.burst(this.tmp, [0xd9683a, 0xc4532b], 2, { speed: 12, size: 0.42, life: 1.0 }); }
      r.walls++; sfx.wallBreak(); haptic(60); this.fx.shake(1.1); this.fx.banner('BUSTED!', 'combo'); this.timeScale = 0.35; r.barkT = Math.min(r.barkT, 0.5); this.bark('big');
    } else {
      // Too small: bounce off instead of failing. Each bonk cracks the wall (it needs a quarter less),
      // and the third bonk always gets through, so a wall costs time and momentum but never the run.
      it.bonks = (it.bonks || 0) + 1; r.bad = (r.bad || 0) + 1;
      if (it.bonks >= 3) { it.need = 0; this.wall(it); this.fx.banner('SQUEEZED THROUGH!', 'combo'); return; }
      it.need = Math.max(1, Math.ceil(it.need * 0.75));
      const fresh = textSprite(`${it.need}`, { size: 96, bg: '#2b1f45' }); it.label.material.map.dispose(); it.label.material.map = fresh.material.map; it.ok = undefined;
      let hid = 0; for (const b of it.bricks) { if (b.visible && Math.random() < 0.3 && hid < 6) { b.visible = false; hid++; b.getWorldPosition(this.tmp); this.fx.burst(this.tmp, [0xd9683a, 0xc4532b], 2, { speed: 8, size: 0.36, life: 0.8 }); } }
      r.v = -9; r.boostT = 0; r.combo = 0; r.squash = 0.7;
      sfx.bonk(); haptic(40); this.fx.shake(0.8);
      this.fx.pop(it.bonks === 1 ? 'TOO SMALL!  EAT MORE' : 'ONE MORE PUSH!', this.gob.position, 'yuck');
    }
  }
  placeGob(dt) {
    const r = this.run, rad = r.rShown;
    r.squash = Math.max(0, r.squash - dt * 3.5);
    const sq = r.squash * Math.sin(r.squash * 12) * 0.5;
    this.level.toWorld(r.px, r.y, r.s, this.gob.position);
    this.gob.scale.set(rad * (1 + sq), rad * (1 - sq), rad * (1 + sq));
    this.gob.visible = this.phase === 'fail' ? this.gob.visible : (r.invuln > 0 ? Math.floor(this.time * 20) % 2 === 0 : true);
    const g = this.groundAt(r.s, r.px);
    this.shadow.visible = g !== null;
    if (g !== null) { const k = clamp(1 - (r.y - rad - g) / 6, 0.3, 1); this.level.toWorld(r.px, g + 0.03, r.s, this.shadow.position); this.shadow.scale.set(rad * k, 0.01, rad * k); }
    const gp = this.gob.position;
    const glow = r.shield > 0 || r.magnet > 0; this.aura.visible = glow && this.gob.visible;
    if (glow) { this.aura.position.copy(gp); this.aura.scale.setScalar(rad * (1.35 + Math.sin(this.time * 9) * 0.06)); this.aura.material.color.setHex(r.shield > 0 ? 0x7fe3ff : 0xff6f9c); }
    this.placeLabel(gp.x, gp.y, gp.z, rad);
  }
  placeLabel(x, y, z, rad) {
    this.tmp.set(x, y + rad + 0.55, z).project(this.camera);
    this.chonkEl.style.transform = `translate(-50%,-100%) translate(${clamp((this.tmp.x * 0.5 + 0.5) * this.w, 92, Math.max(92, this.w - 92)).toFixed(1)}px,${((-this.tmp.y * 0.5 + 0.5) * this.h).toFixed(1)}px)`;
  }
  chaseCam(dt, k) {
    const r = this.run, L = this.level, p = L.at(r.s), rad = r.rShown, gy = p.y;
    const boost = r.boostT > 0 ? 1.5 : 0, tube = r.tube > r.s ? 1 : 0;
    // The camera sits on the road behind Gob and looks down the road ahead, so it swings round turns by itself.
    const back = 7.2 + rad * 3.4 + boost - tube * 2.2, pb = L.at(r.s - back);
    L.toWorld(lerp(r.px, pb.cx, 0.4), Math.max(gy, r.y - rad - 1) + 4.0 + rad * 2.3 - tube * 1.6, r.s - back, this.tmp);
    this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 7 * k));
    // On a straight the camera looks 10 units ahead; in a turn it looks much closer, so Gob stays in the middle of the screen.
    const ahead = 10 / (1 + Math.abs(p.kappa) * 45), pa = L.at(r.s + ahead);
    L.toWorld(lerp(r.px, pa.cx, 0.5), Math.max(Math.min(gy, pa.y + 1.5), r.y - rad - 2) + 1.2 - (10 - ahead) * 0.12, r.s + ahead, this.tmp);
    this.camLook.lerp(this.tmp, 1 - Math.exp(-dt * 9 * k));
  }

  // ------------------------------------------------------------------ smash
  beginSmash() {
    const r = this.run, L = this.level, p = L.at(L.end - 0.5);
    this.phase = 'smash'; this.smashT = 0;
    this.shadow.visible = false; this.chonkEl.style.display = 'none';
    this.gob.visible = true; this.gob.scale.setScalar(r.rShown);
    this.aura.visible = false; this.chaser.visible = false; r.chase = null; this.chonkEl.dataset.worry = ''; setMusicIntensity(1);
    // The fort is built looking down -z. If the road ended up pointing somewhere else, turn the whole level
    // (and the camera, and the sun) about Gob so that "forward" is -z again. Nothing visibly moves.
    const th = L.frame(L.end).th;
    if (Math.abs(th) > 1e-4) {
      const P = this.gob.position, c = Math.cos(-th), sn = Math.sin(-th);
      const turn = (v) => { const x = v.x - P.x, z = v.z - P.z; v.x = P.x + x * c + z * sn; v.z = P.z - x * sn + z * c; };
      L.group.rotation.y = -th; L.group.position.set(0, 0, 0); this.tmp.set(0, 0, 0); turn(this.tmp); L.group.position.copy(this.tmp);
      turn(this.camPos); turn(this.camLook);
      this.sun.position.set(SUN[0] * c + SUN[2] * sn, SUN[1], -SUN[0] * sn + SUN[2] * c);
    }
    this.gob.rotation.y = 0;
    this.smash = new Smash(this);
    const pw = this.power();
    this.smash.begin({ pos: this.gob.position.clone(), m: r.m, power: pw, def: L.def, aimOffset: clamp(r.px - p.cx, -3, 3) });
    sfx.fling(); haptic(30);
    this.emit('smashStart', { power: pw, total: this.smash.total, tapHint: !!L.def.tapHint || r.index < 6 });
  }
  updateSmash(dt, t) {
    const sm = this.smash;
    this.smashT += dt;
    const done = sm.update(dt);
    animateGob(this.gob, dt, t, { mouthOpen: sm.phase === 'fly' ? 1 : 0.3, bounce: false });
    // camera: chase, then swing out to frame the fort
    const F = sm.F, g = this.gob.position;
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect);
    const D = clamp((sm.fw + 5) / (2 * Math.tan(hf / 2)), 10.5, 34);
    const k = sm.phase === 'fly' ? clamp((F.z + 26 - g.z) / 20, 0, 1) : 1;
    this.tmp.set(lerp(g.x + 2.5, F.x + D * 0.42, k), lerp(g.y + 3.5, F.y + 4.5 + sm.fh * 0.45, k), lerp(g.z + 8.5, F.z + D * 0.9, k));
    this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 5));
    this.tmp.set(lerp(g.x, F.x, k * 0.8), lerp(g.y, F.y + sm.fh * 0.4, k * 0.8), lerp(g.z - 6, F.z, k));
    this.camLook.lerp(this.tmp, 1 - Math.exp(-dt * 7));
    if (done) this.finishRun();
  }
  finishRun() {
    const r = this.run, sm = this.smash;
    this.phase = 'result';
    const ratio = sm.total ? sm.out / sm.total : 1;
    const stars = ratio >= 1 ? 3 : ratio >= 0.5 ? 2 : 1;
    const clean = !r.bad; // nothing yucky eaten, no hazard hit, no wall bonk, no fall
    // The result is a list of rows that tick up one at a time; the verdict is stamped on afterwards.
    const L = this.level, tk = this.task, par = (L.end - 12) / r.base, fast = r.time <= par && !L.def.feast;
    const rows = [{ label: 'Finished', value: '🏁', coins: 20 }];
    const add = (label, value, c) => { if (c > 0) rows.push({ label, value: `${value}`, coins: c }); };
    add('Grumps squashed', `${sm.out}/${sm.total}`, sm.out * 10);
    add('Leftover chonk', r.m, Math.floor(r.m / 2));
    add('Every Grump out', '⭐⭐⭐', stars === 3 ? 30 : 0);
    add('Bullseye launch', '🎯', r.perfect ? 10 : 0);
    add('Near misses', `×${r.tricks}`, r.trickCoins);
    add('Walls busted', `×${r.walls}`, r.walls * 5);
    add('Grump pins', `×${r.pins}`, r.pins * 2);
    add('Mission', '✔', tk && tk.done ? 25 : 0);
    add('Speedy', `${r.time.toFixed(1)}s`, fast ? 10 : 0);
    add('Got away', '🏃', r.escaped ? 20 : 0);
    add('Clean run', '👑', clean ? 15 : 0);
    const coins = rows.reduce((n, x) => n + x.coins, 0);
    const top = Object.entries(r.ids).sort((a, b) => b[1] - a[1])[0];
    const size = r.m < 10 ? 'Snack-Size' : r.m < 22 ? 'Hefty' : r.m < 40 ? 'Mega' : r.m < 70 ? 'Giga' : 'Planet-Sized';
    const noun = { bun: 'Bun Barrage', burger: 'Burger Bomb', pepper: 'Pepper Popper', wing: 'Wing Whammy', donut: 'Donut Dunk', cake: 'Cake Cannonball', pop: 'Popsicle Punch', sundae: 'Sundae Slam' }[top ? top[0] : 'bun'];
    const pw = sm.power, adj = pw === 'yuck' ? 'Queasy' : pw ? FLAVORS[pw].name : 'Plain';
    setMusicIntensity(0);
    this.emit('result', { index: r.index, stars, out: sm.out, total: sm.total, m: r.m, coins, keys: r.keys, eaten: r.eaten, power: pw, name: `${size} ${adj} ${noun}`, golden: r.golden, perfect: r.perfect, clean, attempt: r.attempt,
      rows, tricks: r.tricks, walls: r.walls, pins: r.pins, time: r.time, par, fast, falls: r.falls, escaped: !!r.escaped, mission: !!(tk && tk.done), feast: !!L.def.feast, gauntlet: L.def.gauntlet || 0 });
  }

  // ------------------------------------------------------------------ frame
  update(rawDt, force) {
    if (this.paused && !force) return;
    this.timeScale = Math.min(1, this.timeScale + rawDt * 2.2);
    const dt = rawDt * this.timeScale;
    this.time += dt; const t = this.time;
    if (this.mode === 'stage') {
      const sg = this.stageGob, st = this.stage.userData;
      st.squish = Math.max(0, (st.squish || 0) - dt * 2.5);
      animateGob(sg, dt, t, { mouthOpen: st.squish > 0 ? 0.9 : 0.25 });
      const q = st.squish * Math.sin(st.squish * 14) * 0.25;
      sg.scale.set(1 + q, 1 - q, 1 + q);
      sg.position.y = 1 + Math.abs(Math.sin(t * 2.2)) * 0.12;
      sg.rotation.y = Math.sin(t * 0.7) * 0.35;
      this.emit('stageFrame', { dt, t });
    } else if (this.mode === 'custom') {
      if (this.custom) this.custom.update(dt, t);
    } else if (this.level) {
      const sp = this.level.spoon;
      if (this.spoonKick > 0) { this.spoonKick = Math.max(0, this.spoonKick - dt * 4); sp.arm.rotation.x = lerp(-1.0, 0, 1 - this.spoonKick); }
      if (this.phase === 'aim') { for (const g of this.ghost) g.visible = !!this.lastShot && this.run.attempt > 0 && !this.aim.active; this.updateAim(dt, t); }
      else if (this.phase === 'flight') this.updateFlight(dt, t);
      else if (this.phase === 'roll') this.updateRoll(dt, t);
      else if (this.phase === 'smash') this.updateSmash(dt, t);
      else if (this.phase === 'fail') {
        this.failT += dt; const r = this.run;
        if (this.failKind === 'fall' || this.failKind === 'gap') { r.vy -= G_ROLL * dt; r.y += r.vy * dt; r.s += r.v * 0.5 * dt; this.level.toWorld(r.px, r.y, r.s, this.gob.position); this.gob.userData.body.rotation.x -= dt * 6; }
        if (this.respawning && this.failT > 0.7) this.respawn(); else if (this.failT > 1.05) this.restart();
      } else if (this.phase === 'result') animateGob(this.gob, dt, t, { mouthOpen: 0.6 });
      if (this.phase === 'aim' || this.phase === 'flight') { for (const it of this.level.items) if (it.spin && it.alive) it.mesh.rotation.y += dt * 2.2; }
    }
    this.fx.update(rawDt);
    this.camera.position.copy(this.camPos).add(this.fx.offset);
    this.camera.lookAt(this.camLook);
  }
}
