// GLUGGABLE CHAD (project name gulpopolis): the city fork of the run. Chad rides a hungry glass orb downhill through a city; the orb gulps
// everything smaller than itself (it ends up tumbling around inside) and bounces off everything bigger.
// Builds on Game: renderer, input, the fling, flight physics, fx and camera stay; the roll, the eating and the
// finish are replaced.
import * as THREE from '../vendor/three.module.min.js';
import { Game } from './game.js';
import { tlFrame } from './testlog.js';
import { railH, railP, railX, CityLevel, TIER_R } from './city-level.js';
import { TRACK_W } from './level.js';
import { textSprite } from './models.js';
import { makeThing, setScared, makeHero, setHeroSize, animateHero, addSwallowed, animateThing, setBallLook } from './city-models.js';
import { BALLS } from './data.js';
import { THINGS, THING_IDS, EAT_RATIO, START_R, START_SCALE, GROW, canEat, sizeLabel } from './things.js';
import { sfx, haptic, setMusicIntensity, playSong, playSting, songForWorld, MENU_SONG } from './audio.js';
import { save, persist } from './save.js';
import { gardenState } from './garden.js';
import { nextLetter, gotLetter } from './hooks.js';
import { Roam } from './roam.js';
import { WORLDS } from './data.js';

const G_AIR = 22, G_ROLL0 = 30;
let G_ROLL = G_ROLL0; // each planet pulls differently (set per level)
// a big ball falls faster, so a jump takes about the same second whether Chad is 50 cm or 500 m across (no more floating forever)
const gFor = (rad) => G_ROLL * Math.max(1, rad / 1.5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// real shadows: everything solid casts and catches them, except the huge ground and road strips (they only catch)
function shadowify(root, hero) {
  root.traverse((o) => { if (!o.isMesh || (o.userData && o.userData.cover)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.isMeshBasicMaterial || m.transparent) return;
    o.receiveShadow = true; if (hero) { o.castShadow = true; return; }
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const big = (g.boundingSphere ? g.boundingSphere.radius : 1) * Math.max(o.scale.x, o.scale.y, o.scale.z);
    o.castShadow = big < 30; });
}
// the painted skyline: layered hazy hills and big puffy clouds on a ring far away, so the ground melts into the sky instead of a hard edge
// free CC0 photo textures for the far hills (a flat-coloured mountain reads as cheap; real rock and grass detail reads as a place)
const SKY_IMG = {}; for (const n of ['rock064', 'grass004']) { const im = new Image(); im.src = new URL('../models/tex/' + n + '.jpg', import.meta.url).href; SKY_IMG[n] = im; }
function skylineTex(hill, haze, sky, planet, clouds, night) {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const col = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
  if (clouds) for (let k = 0; k < 11; k++) { const cx = rnd() * W, cy = H * (0.12 + rnd() * 0.22), sc = 24 + rnd() * 40; // big cartoon cumulus: round tops, flat shaded bellies
    for (let i = 0; i < 7; i++) { const px = cx + (i - 3) * sc * 0.55 + (rnd() - 0.5) * sc * 0.3, r = sc * (0.45 + (1 - Math.abs(i - 3) / 3) * 0.55) * (0.8 + rnd() * 0.3);
      for (const dx of [-W, 0, W]) { x.fillStyle = night ? col(0x6a5a9a, sky, 0.5) : '#dbe6f4'; x.beginPath(); x.arc(px + dx, cy - r * 0.3, r, 0, Math.PI * 2); x.fill(); x.fillStyle = night ? col(0x9a86c8, sky, 0.35) : '#ffffff'; x.beginPath(); x.arc(px + dx - r * 0.12, cy - r * 0.5, r * 0.82, 0, Math.PI * 2); x.fill(); } }
    x.fillStyle = col(0xdfe8f5, sky, 0.25); x.fillRect(0, 0, 0, 0); }
  const layers = planet ? [[0.62, 0.55, 3, 46], [0.7, 0.3, 5, 30]] : [[0.66, 0.62, 2, 34], [0.72, 0.4, 4, 22], [0.78, 0.18, 7, 14]];
  for (const [base, hz, f, amp] of layers) { const ph = rnd() * 9, ph2 = rnd() * 9; x.fillStyle = col(hill, haze, hz); x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= W; i += 8) { const u = (i / W) * Math.PI * 2; let y = H * base - (Math.sin(u * f + ph) * 0.6 + Math.sin(u * f * 2.3 + ph2) * 0.4 + 0.6) * amp;
      if (planet) y -= Math.abs(Math.sin(u * f * 5 + ph)) * amp * 0.6; else if (hz < 0.3) y -= Math.abs(Math.sin(u * 90 + ph)) * 6; // jagged peaks on planets, little tree bumps on the near hills
      x.lineTo(i, y); }
    x.lineTo(W, H); x.closePath(); x.fill();
    const im = SKY_IMG[planet || hz > 0.5 ? 'rock064' : 'grass004'];
    if (im && im.complete && im.naturalWidth) { x.save(); x.clip(); // real texture pressed into the hill, faded by distance haze, plus light from above
      x.globalAlpha = 0.55 - hz * 0.5; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(im, 'repeat'); x.fillRect(0, 0, W, H);
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; const gr = x.createLinearGradient(0, H * base - amp * 2, 0, H); gr.addColorStop(0, 'rgba(255,250,235,' + (0.18 - hz * 0.1) + ')'); gr.addColorStop(1, 'rgba(0,0,30,' + (0.22 - hz * 0.15) + ')'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
      x.restore(); } }
  { const gr = x.createLinearGradient(0, H * 0.5, 0, H * 0.8); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, col(haze, haze, 0) + '55'); x.fillStyle = gr; x.fillRect(0, H * 0.5, W, H * 0.3); } /* a soft haze along the horizon for depth */
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const lerp = (a, b, t) => a + (b - a) * t;
// what a whole new kind of thing is called when it first becomes gluggable ("NOW GLUGGING: CARS!")
const CAT_SHOUT = { snack: 'SNACKS', stuff: 'JUNK', toy: 'TOYS', critter: 'ANIMALS', nature: 'TREES', street: 'STREET STUFF', person: 'PEOPLE', vehicle: 'CARS', building: 'BUILDINGS' };
const MILESTONES = [1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120, 200];
const OFFROAD_R = 1.25; // once the orb is 2.5 m across, curbs stop holding it: sidewalks, parks and buildings are fair game
// how far beside the street the ground goes (sidewalk + grass), matching buildTrackMesh in city-level.js
const edgeOf = (p) => p.w / 2 + 0.35 + 2 + p.w * 0.12 + 26 + p.w * 1.4;
const CAT_TITLE = { snack: 'Snack Sweeper', stuff: 'Junk Drawer', toy: 'Toy Box', critter: 'Critter Catcher', nature: 'Garden Gobbler', street: 'Street Sweeper',
  person: 'People Packer', vehicle: 'Traffic Jammer', building: 'City Swallower' };
const LINES = {
  gulp: ['Glug!', 'Mine now!', 'Into the orb!', 'Yoink!', 'Down the hatch!'], sorry: ['Sorry!', 'Excuse meee!', 'Coming through!', 'Hi! Bye!'],
  big: ['BIGGER!', 'Look at us go!', 'We are HUGE!'], bonk: ['Too big!', 'Oof!', 'Not yet!'], hill: ['Wheee!', 'Downhill!', 'Hold on!'],
  turn: ['Lean!', 'Corner!'], small: ['Eat the little stuff first!'],
};
const CAT_WORD = { snack: 'snacks', food: 'food', stuff: 'stuff', toy: 'toys', critter: 'critters', nature: 'plants', street: 'street things', person: 'people', vehicle: 'vehicles', building: 'buildings' };

export class CityGame extends Game {
  // ------------------------------------------------------------------ home screen: Chad on the orb
  // ------------------------------------------------------------------ jump: a quick tap, a swipe up, or Space / Up / W
  bindInput() {
    super.bindInput();
    const c = this.canvas; let t0 = null;
    c.addEventListener('pointerdown', (e) => { t0 = { x: e.clientX, y: e.clientY, t: performance.now(), done: false }; });
    c.addEventListener('pointermove', (e) => {
      if (!t0 || t0.done) return;
      if (t0.y - e.clientY > 70 && Math.abs(e.clientX - t0.x) * 2 < t0.y - e.clientY && performance.now() - t0.t < 300) { t0.done = true; this.jump(); }
    });
    c.addEventListener('pointerup', (e) => { const r = this.run; if (t0 && !t0.done && r && (r.fly || !r.grounded) && performance.now() - t0.t < 260 && Math.hypot(e.clientX - t0.x, e.clientY - t0.y) < 24) r.jumpQ = r.time; t0 = null; }); // in the air a quick tap is a trick; on the ground no tap-to-jump: quick touches while steering made the orb hop by accident
    window.addEventListener('keydown', (e) => { if (!e.repeat && e.code === 'Space') this.jump(); });
  }
  /* the two charge powers: hold a button to wind up, let go to fire. 'jump' = a super jump, 'spin' = Chad's ball spins on the spot and then rockets forward */
  chargeStart(kind) { const r = this.run; if (this.mode !== 'run' || this.phase !== 'roll' || !r || r.finished || r.fly) return false; r.charge = { kind, t: 0, said: 0 }; haptic(10); return true; }
  chargeEnd(kind) { const r = this.run, c = r && r.charge; if (!c || c.kind !== kind) return; r.charge = null; const k = clamp(c.t / 0.9, 0, 1); if (this.mode !== 'run' || this.phase !== 'roll' || r.finished) return;
    if (kind === 'jump') { r.jumpMul = 1 + 1.9 * k; r.jumpQ = r.time; if (k > 0.5) { this.fx.banner(k >= 1 ? '🦘 SUPER JUMP!' : '🦘 BIG JUMP!', 'combo'); this.fovKick = Math.max(this.fovKick || 0, 0.6 * k); } r.superJumps = (r.superJumps || 0) + (k > 0.5 ? 1 : 0); }
    else if (k > 0.15) { r.dashT = 0.55 + 1.1 * k; r.boostT = Math.max(r.boostT, r.dashT); r.invuln = Math.max(r.invuln, r.dashT); r.v = Math.max(r.v, r.base * (1.4 + 0.7 * k)); r.dashes = (r.dashes || 0) + 1; this.fx.banner(k >= 1 ? '🌀 MEGA SPIN DASH!' : '🌀 SPIN DASH!', 'combo'); sfx.boost(); haptic(40); this.fx.shake(0.3 + 0.4 * k); this.fovKick = Math.max(this.fovKick || 0, 0.5 + 0.5 * k); } }
  jump() { if (this.mode === 'run' && (this.phase === 'roll' || this.phase === 'roam') && this.run && !this.run.finished) this.run.jumpQ = this.run.time; }
  showStage() {
    this.mode = 'stage'; this.phase = 'idle'; this.resize();
    this.clearRun();
    this.setWorld(WORLDS[0]);
    this.stage.visible = true;
    if (this.stageGob) this.stageGob.removeFromParent();
    this.useBall();
    this.stageGob = makeHero(save.hat);
    setHeroSize(this.stageGob, 0.62);
    this.stageGob.position.y = 0.62; this.stage.add(this.stageGob);
    // a few gulped things already rattling round inside, so the orb reads as "it eats things"
    const have = THING_IDS.filter((id) => (save.gulpedia || {})[id] && THINGS[id].r < 1.2);
    for (const id of (have.length ? have : ['candy', 'duck', 'apple', 'mochi', 'pigeon', 'teddy']).slice(-10)) addSwallowed(this.stageGob, id);
    this.stage.userData.squish = 0; this.stage.userData.roll = 0;
    this.camPos.set(0, 1.9, 6.4); this.camLook.set(0, 1.15, 0);
    this.chonkEl.style.display = 'none';
    setMusicIntensity(0); playSong(MENU_SONG);
    this.emit('stageShown', { formId: 'kiko', hatId: save.hat });
  }
  petStage() { this.stage.userData.squish = 1.2; const p = this.tmp.set(0, 2.4, 0.5); this.fx.burst(p, [0xff5e7a, 0xffd23f, 0x5ff6ff], 10, { speed: 3.5, size: 0.14, grav: -3, life: 0.9 }); sfx.squeak(); haptic(10); }

  // ------------------------------------------------------------------ run setup
  /** the chosen ball: sets its colour on the glass and its power for the run */
  clearRun() { if (this.chaserMesh) { this.chaserMesh.removeFromParent(); this.chaserMesh = null; } if (this.roam) { this.roam.dispose(); this.roam = null; } super.clearRun(); }
  wpos(it, out = this.tmp2) { return it.roam ? out.copy(it.mesh.position) : super.wpos(it, out); }
  useBall() {
    const b = BALLS.find((x) => x.id === save.ball && (save.balls || []).includes(x.id)) || BALLS[0];
    { const u = save.up || {}, w = b.power || {}; this.pw = { ...w, speed: (w.speed || 1) * (1 + 0.02 * (u.speed || 0)), jump: (w.jump || 1) * (1 + 0.04 * (u.jump || 0)), grow: (w.grow || 1) * (1 + 0.03 * (u.grow || 0)), mag: 0.5 * (u.magnet || 0) }; } setBallLook(b.id === 'glass' ? null : b.color); return b;
  }
  startLevel(index, attempt = 0, def = null) {
    this.clearRun(); this.timeScale = 1; this.hitStop = 0; // no slow motion left over from the last finish
    this.customDef = def;
    this.mode = 'run'; this.resize(); this.stage.visible = false;
    if (attempt === 0) this.lastShot = null;
    this.level = new CityLevel(index, attempt, def);
    G_ROLL = G_ROLL0 * (this.level.def.grav || 1); if ((this.level.def.grav || 1) !== 1 && attempt === 0) setTimeout(() => this.fx && this.fx.banner(this.level.def.grav < 1 ? `🪐 LOW GRAVITY! JUMPS GO HIGHER` : `🪐 HEAVY GRAVITY! STAY LOW`, 'combo'), 1500);
    if (!def || def.bonus) this.level.addBoxes();
    { const ch = !def && nextLetter(); if (ch) this.level.addLetter(ch); } // today's letter hunt: one letter hides in every level
    this.scene.add(this.level.group);
    this.setWorld(this.level.world);
    this.useBall();
    this.gob = makeHero(save.hat); this.scene.add(this.gob);
    shadowify(this.level.group, false); shadowify(this.gob, true); this.makeSkyline();
    const R0 = (this.level.def.start || START_R) * (this.pw.start || 1) * START_SCALE; // Chad starts a little smaller, so there is more to grow through
    this.run = { index, attempt, s: -22, px: 0, y: 1, vy: 0, vx: 0, v: 0, vol: R0 * R0 * R0, r: R0, rShown: R0, m: 0, steer: 0, roll: 0,
      counts: { plain: 0, spicy: 0, sweet: 0, frosty: 0 }, eaten: { plain: 0, spicy: 0, sweet: 0, frosty: 0 }, ids: {}, cats: {}, yuck: 0, combo: 0, comboT: 0,
      keys: 0, invuln: 0, boostT: 0, grounded: false, finished: false, perfect: false, squash: 0, hudSig: '', base: this.speedFor(R0),
      time: 0, kick: 0, tube: -99, magnet: 0, shield: 0, safeS: 16, tricks: 0, chain: 0, bites: 0, barkT: 2, falls: 0, turnS: -99, hillS: -99,
      gems: 0, gemN: 0, gemT: -9, gemMile: 0, gulps: 0, bonks: 0, biggest: null, biggestR: 0, offroad: false, finds: [], mile: 0, edible: new Set(), landmark: null, finaleT: 0, bad: 0 };
    for (const id of THING_IDS) if (canEat(THINGS[id].r, R0)) this.run.edible.add(id);
    this.run.r0 = R0; this.run.catsOk = new Set([...this.run.edible].map((id) => THINGS[id].cat));
    { // Chad's size is held to a curve down the street (see grow), so a thing far too big for that point can only ever be bumped into.
      // Most of those are scaled down to something he can just about glug there, or soon will; a few stay as walls to steer round.
      const L = this.level, lm = L.landmark;
      if (lm && lm.id !== 'world' && !L.def.free && !L.def.bonus && !L.fitted) {
        L.fitted = true;
        const end = Math.max((lm.need || 1) * 1.4, (L.def.goal || 0) * 0.65), base = R0 * 1.15;
        const allowAt = (sv) => base + (Math.max(end, base) - base) * Math.pow(clamp(sv / L.finish, 0, 1), 1.7);
        let n = 0;
        for (let i = L.items.length - 1; i >= 0; i--) {
          const it = L.items[i]; if (it.type !== 'thing' || it.landmark || it.sky || it.pin || it.air || !it.mesh || it.s < 4) continue;
          const can = allowAt(it.s) * 0.85; if (it.r <= can * 1.25) continue;
          const h = Math.abs(Math.sin(i * 12.9898 + it.s * 0.37) * 43758.5453) % 1; n++;
          if (h < 0.22) continue; // a wall, kept
          const to = can * (0.55 + ((h * 7.31) % 1) * 0.65), k = to / it.r;
          if (k < 0.3) { if (it.mesh.parent) it.mesh.parent.remove(it.mesh); L.items.splice(i, 1); continue; } // would look silly that small: gone
          it.r = to; it.mesh.scale.multiplyScalar(k);
        }
      }
    }
    this.level.totalThings = this.level.items.filter((it) => it.type === 'thing').length;
    this.task = this.makeTask(this.level, index); this.taskSig = '';
    this.aim = { p: 0, x: 0, active: false };
    this.phase = 'aim'; this.spoonKick = 0;
    this.speedo(0);
    this.preview = attempt === 0 && !def ? 0 : 99;
    this.chonkEl.style.display = 'block'; this.chonkEl.dataset.worry = '';
    setMusicIntensity(1);
    playSong(def && def.bonus ? 'awesome_rush' : songForWorld(this.level.world && this.level.world.id)); // each city keeps its own song
    const cx = this.level.at(-20).cx;
    this.camPos.set(cx, 5.0, 30.5); this.camLook.set(cx, 2.6, 6);
    this.scene.fog.far = 230;
    this.emit('levelStart', { index, attempt, def: this.level.def });
    this.pushHud(true); this.pushTask();
    if (this.level.def.hunt && !this.level.def.bonus) this.startHunt();
    if (this.level.def.free) this.startFree();
  }
  // A city's last level: no road at all. Chad drops into a free-roam world where the city's famous sights stand,
  // far too big to glug at first. Eat, grow, and swallow the big one before the clock runs out.
  startHunt() {
    const r = this.run, od = this.level.def, U = r.r, H = od.hunt;
    this.level.group.visible = false;
    for (const it of this.level.items) it.eatT = 0;
    this.roam = new Roam(this, { U, local: od.local || [], ground: (this.level.world && this.level.world.ground2) || 0x7ccf5a, force: [], seed: r.index * 7 + 3, hunt: H });
    const need = this.roam.lmN, big = this.roam.mainR;
    od.goal = Math.max(1, Math.round(big * 0.85 * 2 * 0.9));
    r.bonus = { T: 150 + (this.pw.bonus || 0), def: od, total: 0, said: 99, name: 'LANDMARK HUNT', goal: { kind: 'lm', need, have: 0, done: false, label: need > 1 ? `Glug the ${need} landmarks` : `Glug ${H.sight.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}` }, n: 0, r0: U, roam: true, cap: 99, hunt: true };
    this.level.totalThings = this.roam.total; this.taskSig = '';
    r.v = 0; r.vy = 0; r.steer = 0; r.grounded = false; r.y = U * 9 + 14; r.invuln = 0; r.boostT = 0; r.squash = 0; r.finished = false;
    this.phase = 'roam'; this.timeScale = 1; this.preview = 99; this.gob.visible = true; this.chonkEl.style.display = 'block';
    this.camPos.set(0, r.y + U * 4 + 6, U * 9 + 14); this.camLook.set(0, r.y, 0);
    this.fx.banner(`GLUG ${H.sight}!`, 'combo'); setTimeout(() => this.run === r && this.fx.banner('ROLL ANYWHERE!  EAT, GROW, THEN GLUG IT!', 'combo'), 1700);
    this.emit('roam', { name: 'LANDMARK HUNT' });
    this.pushHud(true); this.pushTask();
  }
  // Free Roam: open ground that never ends in any direction, no clock and no street. Outgrow the town and a bigger one takes its place.
  startFree() {
    const r = this.run; this.level.group.visible = false;
    for (const it of this.level.items) it.eatT = 0;
    r.bonus = { T: Infinity, def: this.level.def, total: 0, said: -1, name: 'FREE ROAM', goal: { kind: 'free', need: 100, have: 0, done: false, label: '' }, n: 0, r0: r.r, roam: true, cap: 1e9, free: true };
    r.r0 = r.r; r.v = 0; r.vy = 0; r.steer = 0; r.invuln = 0; r.boostT = 0; r.squash = 0; r.finished = false; r.freeN = 0;
    this.phase = 'roam'; this.timeScale = 1; this.preview = 99; this.gob.visible = true; this.chonkEl.style.display = 'block';
    this.freeTown(); r.grounded = false; r.y = r.r * 9 + 14;
    this.camPos.set(0, r.y + r.r * 4 + 6, r.r * 9 + 14); this.camLook.set(0, r.y, 0);
    this.fx.banner('FREE ROAM! GO ANYWHERE!', 'combo'); setTimeout(() => this.run === r && this.phase === 'roam' && this.fx.banner('DRAG ANY WAY TO ROLL', 'combo'), 1700);
    this.emit('roam', { name: 'FREE ROAM' });
  }
  freeTown() {
    const r = this.run, U = r.r, old = this.roam, last = U >= 22, b = r.bonus; r.freeN++;
    this.roam = new Roam(this, { U, seed: 1 + Math.floor(Math.random() * 9000), free: true, last });
    if (old) { this.camPos.x -= old.x; this.camPos.z -= old.z; this.camLook.x -= old.x; this.camLook.z -= old.z; Object.assign(this.roam, { h: old.h, camH: old.camH, vx: old.vx, vz: old.vz, t: old.t }); old.dispose();
      this.flash('#ffffff'); this.fovKick = 1; this.fx.shake(0.6); sfx.secret(); haptic(60); this.fx.banner(last ? 'THE WHOLE WORLD IS HERE! GLUG IT!' : 'BIGGER WORLD!', 'combo'); }
    b.r0 = r.r0; b.goal.have = 0; b.goal.label = last ? 'Grow, then glug the World' : `Bigger world at ${sizeLabel(U * 3.2)}`;
    this.level.totalThings = this.roam.total; this.taskSig = ''; this.pushHud(true); this.pushTask();
  }
  huntGot(it) {
    const r = this.run, b = r.bonus, d = THINGS[it.id];
    this.bonusCount(1); this.flash('#ffffff'); this.fx.shake(1.6); this.hitStop = 0.14; sfx.boom(); haptic(90);
    this.fx.burst(this.gob.position, [0xffffff, 0xffd23f, 0xff5e7a, 0x5ff6ff], 60, { speed: 10 + r.r * 3, size: 0.25 + r.r * 0.08, grav: 8, life: 1.2 });
    if (it.main) { r.landmark = it.id; playSting('landmark', { over: true }); this.fx.banner(`${d.icon} ${b.def.hunt.sight} GLUGGED!`, 'combo'); sfx.win(); { const left = this.roam.items.filter((q) => q.lm && !q.main && q.alive && q !== it).length; if (left && b.T > 3) { b.T = Math.min(b.T, 15); setTimeout(() => this.run === r && this.roam && this.roam.endT < 0 && this.fx.banner(`STAGE CLEAR! 15 SECONDS FOR THE LAST ${left > 1 ? left : 'ONE'}!`, 'combo'), 1700); } else this.roam.endT = 0; } if (b.def.hunt.easy) { for (let k = 0; k < 6; k++) setTimeout(() => this.run === r && this.grow(r.vol * 0.6), 250 + k * 180); setTimeout(() => this.run === r && this.fx.banner('🌆 GIGANTIC CHAD! ALL OF DOWNTOWN IS GONE!', 'combo'), 900); } }
    else { const left = this.roam.items.some((q) => q.lm && q.alive && q !== it); if (r.landmark) { this.fx.banner(`${d.icon} ${d.name.toUpperCase()} GLUGGED TOO!`, 'combo'); if (!left) this.roam.endT = 0; } else { b.T += 15; this.fx.banner(`${d.icon} ${d.name.toUpperCase()} GLUGGED!  +15s`, 'combo'); } sfx.secret(); }
  }
  groundAt(s, x) {
    const L = this.level, p = L.at(s), d = Math.abs(x - p.cx);
    if (d <= p.w / 2 + 0.2 || !this.run || !this.run.offroad) { const g = super.groundAt(s, x); return g == null || !L.def.wave ? g : g + L.bankAt(s, x); }
    if (p.gnd < -1.5) return Math.min(p.y, p.b) + p.gnd + 0.27; // under a bridge: the valley floor
    if (d > edgeOf(p)) return null;
    return Math.min(p.y, p.b) + 0.27;
  }
  // past 6 m across the ball picks up extra pace, so being huge feels fast instead of floaty
  speedFor(rad) {
    const raw = (q) => 2.1 * (11.4 + 8.4 * Math.pow(q, 0.63)) * (q > 3 ? Math.pow(q / 3, 0.14) : 1) * (q > 1 ? Math.pow(q, 0.17) : 1);
    // how far the chase camera sits from the orb (see chaseCam): it backs off and climbs as Chad grows
    const camD = (q) => Math.hypot(5.5 + q * 3.4, 3.4 + q * (2.6 + Math.min(2.4, q * 0.16)));
    // never look slower on screen than at 1 m: forward speed keeps pace with the camera pulling back
    const v = rad > 1 ? Math.max(raw(rad), raw(1) * camD(rad) / camD(1)) : raw(rad);
    return v * ((this.pw && this.pw.speed) || 1);
  }
  power() { return null; }
  pushHud(force) {
    const r = this.run, label = sizeLabel(r.rShown);
    const sig = `${label}|${r.keys}|${r.gulps}|${r.gems}`;
    if (force || sig !== r.hudSig) {
      r.hudSig = sig;
      this.emit('hud', { m: label, power: null, keys: r.keys, counts: r.counts, yuck: 0, size: r.rShown * 2, goal: this.level.def.goal || 0, gulps: r.gulps, gems: r.gems, gemTotal: this.level.gemTotal || 0 });
    }
    const d = r.rShown * 2, mm = Math.floor(d * 1000);
    const exact = d >= 10000 ? `${(d / 1000).toFixed(1)}km` : d >= 100 ? `${Math.floor(d)}m` : d >= 1 ? `${Math.floor(mm / 1000)}m ${Math.floor(mm % 1000 / 10)}cm ${mm % 10}mm` : `${Math.floor(mm / 10)}cm ${mm % 10}mm`;
    if (exact !== this._exact) { this._exact = exact; this.chonkEl.textContent = exact; }
    this.emit('progress', clamp(r.s / this.level.finish, 0, 1));
  }
  // One small goal per level: gulp some of a kind of thing that is in it, or reach a size.
  makeTask(L, index) {
    if (index < 1 || L.def.gauntlet) return null;
    const n = {}; let all = 0; const top = (L.def.goal || 8) / 2; for (const it of L.items) if (it.type === 'thing' && !it.landmark && canEat(it.r, top) && Math.abs(it.x - L.at(it.s).cx) < L.at(it.s).w / 2) { /* only what Chad can really reach and swallow on this street */ const c = THINGS[it.id].cat; all++; n[c] = (n[c] || 0) + 1; }
    const cands = Object.entries(n).filter(([c, k]) => k >= 8 && c !== 'snack' && c !== 'stuff').map(([c, k]) => ({ kind: 'cat', cat: c, need: Math.max(5, Math.round(k * 0.45)), label: `Glug ${CAT_WORD[c] || c}` }));
    cands.push({ kind: 'gulps', need: Math.round(all * 0.55), label: 'Things glugged' });
    const t = cands[index % cands.length]; t.have = 0; t.done = false; return t;
  }
  // a mini game's own goal: counted here, shown in the goal pill, paid out on the results
  bonusCount(n) {
    const b = this.run.bonus, g = b.goal; g.have = Math.min(g.need, (g.have || 0) + n);
    if (!g.done && g.have >= g.need) { g.done = true; sfx.star(3); haptic(40); this.fx.banner(`${b.name} COMPLETE!`, 'combo'); this.fx.burst(this.gob.position, [0xffd23f, 0xff6fc3, 0x5ff6ff], 30, { speed: 8, size: 0.2 }); }
  }
  pushTask() {
    const r0 = this.run; if (r0 && r0.bonus) { const g = r0.bonus.goal, sig = 'b' + Math.floor(g.have); if (sig !== this.taskSig) { this.taskSig = sig; this.emit('task', { label: g.label, have: Math.floor(g.have), need: g.need, done: g.done }); } return; }
    const tk = this.task, r = this.run; if (!tk) { this.emit('task', null); return; }
    tk.have = Math.min(tk.need, tk.kind === 'cat' ? (r.cats[tk.cat] || 0) : r.gulps);
    const sig = `${tk.have}`; if (sig === this.taskSig) return; this.taskSig = sig;
    if (!tk.done && tk.have >= tk.need) { tk.done = true; sfx.star(2); haptic(25); this.fx.pop('MISSION DONE!  +25', this.gob.position, 'big gold'); }
    this.emit('task', tk);
  }
  say(kind) {
    const r = this.run, pool = LINES[kind]; if (!r || r.barkT > 0 || !pool) return;
    let line; do { line = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && line === this.lastBark);
    this.lastBark = line; r.barkT = 4.5;
    this.fx.pop(line, this.tmp2.copy(this.gob.position).setY(this.gob.position.y + r.rShown * 2 + 1.6), 'bark');
  }

  // ------------------------------------------------------------------ fling and flight
  updateAim(dt, t) {
    const sp = this.level.spoon, a = this.aim, r = this.run;
    if (this.preview < 3 && this.level.def.free) this.preview = 99; // Free Roam: no flyover through the houses, just go
    if (this.preview < 3) {
      if (a.active || this.preview === 0 && this.keys.Space) this.preview = 99;
      else {
        const L = this.level, u = Math.min(1, this.preview / 2.8), e = u * u * (3 - 2 * u), s = lerp(L.finish + 10, -12, e), p = L.at(s);
        const up = lerp(40 + L.curW * 1.6, 8, e);
        L.toWorld(p.cx, p.y + up, s - lerp(30, 18, e), this.camPos);
        L.toWorld(L.at(s + 25).cx, p.y, s + 25, this.camLook);
        this.preview += dt;
        if (this.preview >= 2.8) { this.preview = 99; this.fx.banner('READY?', 'combo'); }
      }
    }
    sp.arm.rotation.x = lerp(sp.arm.rotation.x, a.p * 0.42, Math.min(1, dt * 18)); if (sp.update) sp.update();
    this.bowlPos(this.tmp); this.tmp.y += r.rShown * 0.85;
    this.gob.position.copy(this.tmp); setHeroSize(this.gob, r.rShown);
    this.gob.rotation.y = 0.3;
    animateHero(this.gob, dt, t, { speed: 0, roll: r.roll, cheer: a.p > 0.6 });
    const show = a.active && a.p > 0.05;
    if (show) {
      const v = this.launchVel(a.p, a.x); let x = this.tmp.x, y = this.tmp.y, z = this.tmp.z, vy = v.vy;
      for (let k = 0; k < this.dots.length; k++) { const d = this.dots[k], step = 0.075; x += v.vx * step; y += vy * step; z -= v.vf * step; vy -= G_AIR * step; d.position.set(x, y, z); d.scale.setScalar(0.2 - k * 0.008); d.visible = true; }
    } else for (const d of this.dots) d.visible = false;
    const cx = this.level.at(-20).cx;
    if (this.preview < 3) { this.placeLabel(this.gob.position.x, this.gob.position.y, this.gob.position.z, r.rShown); return; }
    this.tmp2.set(cx - a.x * 1.5, 5.0 - a.p * 0.6, 30.5 + a.p * 2.2); this.camPos.lerp(this.tmp2, 1 - Math.exp(-dt * 6));
    this.tmp2.set(cx + a.x * 2, 2.6 + a.p * 1.5, 6); this.camLook.lerp(this.tmp2, 1 - Math.exp(-dt * 6));
    this.placeLabel(this.gob.position.x, this.gob.position.y, this.gob.position.z, r.rShown);
  }
  updateFlight(dt, t) {
    const r = this.run;
    r.px += (r.vx + r.steer * 2) * dt; r.steer = 0;
    r.s += r.v * dt; r.y += r.vy * dt; r.vy -= G_AIR * dt;
    r.roll += r.v * dt / r.rShown;
    this.gob.rotation.y = this.level.frame(r.s).th;
    animateHero(this.gob, dt, t, { speed: r.v, air: true, roll: r.roll });
    this.collectAir();
    const g = this.groundAt(r.s, r.px);
    if (g !== null && r.vy < 0 && r.y - r.rShown <= g && r.y - r.rShown > g - 1.2) {
      r.y = g + r.rShown; r.vy = 0; r.grounded = true; this.phase = 'roll';
      r.v = r.base;
      const ds = Math.abs(r.s - this.level.launchRing), dx = Math.abs(r.px - this.level.at(r.s).cx);
      sfx.land(); r.squash = 0.6; this.fx.shake(0.4);
      this.fx.burst(this.level.toWorld(r.px, g + 0.1, r.s, this.tmp), 0xffffff, 12, { speed: 5, size: 0.22, up: 0.3 });
      if (ds < 2.6 && dx < 2.6) { r.perfect = true; this.grow(0.5 * r.vol); r.boostT = 1.6; this.fx.banner('BULLSEYE!  BIGGER!', 'combo'); sfx.perfect(); haptic(30); }
      this.emit('landed');
    } else if (r.y < this.level.at(r.s).b - 9) { if (!this.ufoSave(r)) this.fail(r.s < 2 ? 'gap' : 'fall'); }
    this.placeGob(dt);
    this.updateChaser(dt);
    this.chaseCam(dt, 1);
  }
  collectAir() {
    const r = this.run, rad = r.rShown;
    for (const it of this.level.items) {
      if (!it.alive || it.type !== 'thing') continue;
      const ds = it.s - r.s; if (ds < -rad - 3 || ds > rad + 3) continue;
      if (Math.hypot(it.x - r.px, it.y + it.r * 0.6 - r.y, ds) < rad + it.r * 0.8 && canEat(it.r, rad)) this.gulp(it);
    }
  }

  // ------------------------------------------------------------------ growing
  grow(add) {
    const r = this.run, before = r.r;
    if (r.bonus && r.bonus.r0 && r.r > r.bonus.r0 * (r.bonus.cap || 2.5)) add *= Math.pow(r.bonus.r0 * (r.bonus.cap || 2.5) / r.r, 3); // a mini game can more than double you, never balloon you to the moon
    // Pacing: the ball grows with the street. It can run a little ahead of the district it is in, and only swells
    // toward its biggest (big enough for the landmark) over the last stretch before the finish.
    { const L = this.level, lm = L.landmark;
      if (!r.bonus && !L.def.free && !L.def.bonus && lm && lm.id !== 'world' && this.phase === 'roll' && !r.fly) {
        const end = Math.max((lm.need || 1) * 1.4, (L.def.goal || 0) * 0.65), here = Math.max(r.r0 * 1.2, TIER_R[L.tierAt(r.s)] * 1.25);
        // a steady climb the whole way down the street, reaching full size (comfortably past the goal) right at the finish
        // (the street's own size no longer lifts the limit: on a level that opens on a big street Chad used to swell to building size in seconds)
        const q = clamp(r.s / L.finish, 0, 1), base = r.r0 * 1.15, allow = base + (Math.max(end, base) - base) * Math.pow(q, 1.7);
        if (r.r > allow) add *= Math.pow(allow / r.r, 9);
      } }
    r.vol += add; r.r = Math.cbrt(r.vol);
    r.base = this.speedFor(r.r);
    // size milestones: "2 METRES!"
    const d = r.r * 2;
    let m = 0; while (r.mile < MILESTONES.length && d >= MILESTONES[r.mile]) m = MILESTONES[r.mile++];
    {
      if (m && m > (this.level.def.start || START_R) * 2 + 0.01) {
        this.fx.banner(`${m} METRE${m > 1 ? 'S' : ''}!`, 'combo', 1); sfx.rush(); haptic(30); r.barkT = 0; this.say('big');
        this.fovKick = 1; // a quick lunge of the lens: you just levelled up
        this.fx.burst(this.gob.position, 0xffffff, 18, { speed: 6 + r.r * 4, size: 0.12 + r.r * 0.05, grav: 0, up: 0, spread: 0.15, life: 0.5 });
        // "as big as 3 cats!": the biggest everyday thing that fits a few times across the orb
        let best = null; for (const id of THING_IDS) { const t = THINGS[id], n = d / (t.r * 2); if (n >= 1 && n <= 6 && t.r < 200 && (!best || t.r > THINGS[best].r)) best = id; }
        if (best) { const t = THINGS[best], n = Math.max(1, Math.round(d / (t.r * 2))); this.fx.toast(`As big as ${n} ${t.icon} ${t.name.toLowerCase()}${n > 1 && !/s$/.test(t.name) ? 's' : ''}!`, 'gold'); }
      }
    }
    if (!r.offroad && (r.r >= OFFROAD_R || this.level.def.free) && this.phase !== 'aim') { r.offroad = true; this.fx.banner(this.level.def.free ? 'FREE ROAM!  GLUG THE WORLD!' : 'OFF-ROAD!  GLUG THE TOWN!', 'combo'); sfx.boost(); haptic(40); this.emit('offroad'); }
    // things that just became gulpable: tell the player once per run
    const fresh = [];
    for (const id of THING_IDS) if (!r.edible.has(id) && canEat(THINGS[id].r, r.r)) { r.edible.add(id); fresh.push(id); }
    if (fresh.length && before > 0) this.emit('unlocked', fresh);
    if (fresh.length) (r.freshQ || (r.freshQ = [])).push(...fresh);
    // a whole new kind of thing is on the menu: the big "level up" moment (camera eases out, glass shimmers, a chime)
    if (r.catsOk) for (const id of fresh) { const c = THINGS[id].cat; if (!r.catsOk.has(c)) { r.catsOk.add(c); if (before > 0) (r.catQ || (r.catQ = [])).push(id); } }
    if (r.catQ && r.catQ.length && !m && r.time - (r.catT ?? -9) > 1.6 && this.phase === 'roll') {
      const id = r.catQ.shift(); r.catT = r.time; r.freshT = r.time;
      this.fx.banner(`NOW GLUGGING: ${CAT_SHOUT[THINGS[id].cat] || THINGS[id].name.toUpperCase()}! ${THINGS[id].icon}`, 'combo', 2);
      sfx.gate(); haptic(25); this.fovKick = 1;
      this.fx.burst(this.gob.position, [0xffffff, 0x9ff3ff, 0xffd23f], 22, { speed: 4 + r.r * 3, size: 0.1 + r.r * 0.05, grav: -2, life: 0.7 });
    }
    if (r.freshQ) r.freshQ.length = 0; // the bar at the top already says what comes next
  }
  gulp(it) {
    const r = this.run, d = THINGS[it.id];
    it.alive = false; it.eatT = 0.24; it.eatS = it.mesh.scale.x;
    r.gulps++; r.m = r.gulps; r.ids[it.id] = (r.ids[it.id] || 0) + 1; r.cats[d.cat] = (r.cats[d.cat] || 0) + 1;
    // trails: grab every piece of a shape (by steering along it) for a bonus
    if (it.trail && !it.trail.done) { const tr = it.trail; tr.got++;
      if (tr.got >= tr.n) { tr.done = true; r.trails = (r.trails || 0) + 1; r.gems += 10; r.boostT = Math.max(r.boostT, 1.2);
        this.fx.banner(r.trails % 5 === 0 ? `🔥 ${r.trails} PERFECT TRAILS!` : '✨ PERFECT TRAIL! +10 💎', 'combo', 1); sfx.key(); haptic(25); } }
    if (r.bonus) { const g = r.bonus.goal; if (g.kind === 'gulps' || (g.kind === 'ids' && g.ids.includes(it.id)) || (g.kind === 'cat' && d.cat === g.cat)) this.bonusCount(1); }
    const ir = it.r || d.r;
    if (ir > r.biggestR) { r.biggestR = ir; r.biggest = it.id; }
    const book = save.gulpedia || (save.gulpedia = {});
    const isNew = !book[it.id]; book[it.id] = (book[it.id] || 0) + 1;
    if (isNew) r.finds.push(it.id);
    // the street is built for an orb of a certain size per district: a small orb catches up faster, a huge one slows down
    const want = it.roam ? r.r / 1.8 : TIER_R[this.level.tierAt(it.s)] || r.r, pace = it.roam ? 0.3 : clamp(Math.pow(want * 1.8 / r.r, 1.4), 0.5, this.level.def.bonus ? 1.2 : 6);
    // No cap, just a gentler curve: full growth until the orb is well past the size this street was built for, slower after that.
    const over = (r.r > want * 2.4 || this.level.def.bonus) && !(this.level.landmark && this.level.landmark.id === 'world'); // the swallow-everything finales grow flat out
    // every gulp also swells the orb a little on its own, so even candy keeps it growing
    // roadside buildings are mostly air inside: they fill the ball far less than their outline suggests
    // never a wall: every glug adds a share of the orb's own size, so even when Chad outgrows the street he keeps visibly swelling
    // buildings are the big payoff: swallowing them makes Chad balloon faster than anything else
    const bld = it.scenery || d.cat === 'building';
    // on the sky island every glug adds a share of the ball itself: a crumb a sliver, something nearly Chad's size a good bite.
    // So the same crumbs count for less and less as he grows, and he has to go and find bigger things.
    if (it.roam) this.grow(r.vol * Math.max(0.02, (r.bonus && r.bonus.hunt ? 0.22 : r.bonus && r.bonus.free ? 0.075 : 0.16) * Math.pow(Math.min(1, ir / r.r / 0.85), 0.55)) * (this.pw.grow || 1)); else /* v106: growing on the round islands was far too slow, so every glug is worth about three times as much */
    this.grow((GROW * 1.8 * pace * ir * ir * ir * (bld ? (over ? 0.5 : 1.6) : 1) + r.vol * (it.roam ? 0.004 : bld && !over ? 0.01 : over ? 0.007 : 0.008)) * (this.pw.grow || 1));
    addSwallowed(this.gob, it.id === 'world' ? 'mountain' : it.id);
    this.fx.feed(`${d.icon} ${d.name}`);
    r.combo = r.comboT > 0 ? r.combo + 1 : 0; r.comboT = 0.6;
    // fever: twenty glugs in a row with no bad bump and no fall
    if (r.bonks + r.falls !== r.streakB) { r.streakB = r.bonks + r.falls; r.streak = 0; }
    if (!(r.feverT > 0) && ++r.streak >= 20) { r.streak = 0; r.feverT = 8; r.fevers = (r.fevers || 0) + 1; r.magnet = Math.max(r.magnet || 0, 8); r.boostT = Math.max(r.boostT, 2.5); this.flash('#ffd23f'); this.fovKick = 1; this.fx.banner('🔥 FEVER! EVERYTHING COMES TO YOU!', 'combo', 3); sfx.secret(); sfx.boost(); haptic(70); }
    const rel = ir / r.rShown, pos = this.gob.position;
    if (isNew && r.time - (r.newT ?? -9) > 0.9) { r.newT = r.time; r.nameT = r.time; this.fx.pop(`NEW!  ${d.icon} ${d.name}`, this.tmp2.copy(pos).setY(pos.y + r.rShown * 1.8 + 0.8), 'big gold'); sfx.key(); haptic(20); }
    else if (rel > 0.4 && r.ids[it.id] <= 2 && r.time - (r.nameT ?? -9) > 1.6) { r.nameT = r.time; this.fx.pop(`${d.icon} ${d.name}!`, this.tmp2.copy(pos).setY(pos.y + r.rShown * 1.6), 'big sweet'); }
    // hitstop: the world freezes for a blink on a big gulp, so it lands with weight (never more than 140 ms, at most every 250 ms)
    // (no hitstop on gulps any more: swallowing never slows Chad down, not even for a blink)
    if (rel > 0.4) { sfx.bigEat(); haptic(16); this.fx.shake(0.25); } else { sfx.eat(Math.min(r.combo, 12)); haptic(5); }
    this.fx.burst(this.wpos(it), [0xffffff, 0xffd23f, 0x5ff6ff], this.fx.live.length > 45 ? 1 : rel > 0.4 ? 8 : 3, { speed: 3 + r.rShown * 2.4, size: 0.09 + r.rShown * 0.06, life: 0.4, carry: 0.6 });
    r.squash = Math.max(r.squash, 0.25 + rel * 0.4);
    if (d.alive && Math.random() < 0.3) this.say('sorry'); else if (r.combo === 6) this.say('gulp');
    // the streak counts up on the ball itself; the big shout is saved for a new best this run
    if (r.combo > 0 && r.combo % (r.combo < 50 ? 10 : 50) === 0) { const w = ['GLUG STREAK!', 'NOM NOM NOM!', 'UNSTOPPABLE!', 'ORB MODE!'][Math.min(3, Math.floor(r.combo / 10) - 1)], up = r.combo > (r.comboTop || 0);
      if (up) r.comboTop = r.combo; if (up && r.combo <= 40) this.fx.banner(w, 'combo', 1); else this.fx.pop(`\u00d7${r.combo}`, this.tmp2.copy(pos).setY(pos.y + r.rShown * 1.5), 'streak'); }
  }
  // Too big to gulp: bounce off, and a few things shake loose.
  bump(it, dx, ds) {
    const r = this.run;
    if (it.cool > this.time || r.ghost > 0) return;
    // never stuck: the second bump into the same thing squashes it flat and you roll right over it
    it.hits = (it.hits || 0) + 1;
    if (it.hits >= (this.pw.squash ? 1 : 2)) { it.cool = this.time + 1e9; if (it.mesh) it.mesh.scale.y *= 0.06; r.v = Math.max(r.v, r.base * 0.7); this.fx.pop('SQUASHED FLAT!', this.gob.position, 'big sweet'); sfx.bigEat(); haptic(20); return; }
    it.cool = this.time + 0.7; r.bonks++; r.bad++; r.combo = 0; if (it.drv < 0) this.fx.pop('HEAD-ON! TOO SMALL!', this.gob.position, 'hurt');
    if (r.bonus && r.bonus.rule === 'dodge') { r.bonus.T = Math.max(0.5, r.bonus.T - 4); this.fx.pop('-4 SECONDS!', this.gob.position, 'hurt'); }
    const away = Math.sign(-dx) || (Math.random() < 0.5 ? -1 : 1);
    // glance off sideways and lose speed; a head-on hit bounces back a little
    const head = Math.abs(dx) < (it.r + r.rShown) * 0.45 && ds > 0;
    // no slow-down: Chad keeps his speed and glances off sideways (head-on, a harder shove to the side)
    r.kick = away * (head ? 9 + r.rShown * 3.5 : 5 + r.rShown * 2.5); r.ghost = Math.max(r.ghost || 0, 0.5);
    const lost = r.gulps && !it.scenery ? r.vol * 0.035 : 0; if (lost) { r.vol -= lost; r.r = Math.cbrt(r.vol); r.base = this.speedFor(r.r); this.shed(3 + Math.floor(Math.random() * 3)); }
    sfx.bonk(); haptic(35); this.fx.shake(0.6); r.squash = 0.6;
    this.fx.burst(this.gob.position, [0xffd23f, 0xff6fc3, 0x5ff6ff, 0xffffff], 8, { speed: 5 + r.rShown * 2, size: 0.12 + r.rShown * 0.06 });
    const need = (it.r || THINGS[it.id].r) / EAT_RATIO * 2;
    if (r.time - (r.bigT ?? -9) > 1.5) { r.bigT = r.time; this.fx.pop(`TOO BIG!  ${THINGS[it.id].icon} needs ${need < 10 ? need.toFixed(1) : Math.round(need)} m`, this.gob.position, 'hurt'); }
    this.say('bonk');
  }
  hurt() {}
  hitGate(it) {
    const r = this.run, big = r.r * 2 >= it.need - 0.01, pos = this.wpos(it, this.tmp2).setY(this.gob.position.y);
    it.alive = false; it.mesh.visible = false;
    this.fx.burst(pos, [0xff4f5e, 0xffffff, 0xffd23f], 26, { speed: 8 + it.r * 3, size: 0.18 + it.r * 0.12, life: 0.9, grav: 20 });
    sfx.wallBreak(); this.fx.shake(big ? 0.9 : 0.6);
    if (big) { r.boostT = Math.max(r.boostT, 1.6); this.grow(r.vol * 0.06); this.fx.banner('SMASH!  BIGGER STREETS!', 'combo'); haptic(50); r.gates = (r.gates || 0) + 1; }
    else { r.vol *= 0.97; r.r = Math.cbrt(r.vol); r.base = this.speedFor(r.r); r.bonks++; r.combo = 0; this.shed(3); this.fx.pop(`OUCH!  needs ${it.need < 10 ? it.need.toFixed(1) : Math.round(it.need)} m`, this.gob.position, 'hurt'); haptic(40); }
  }
  // things knocked loose by a crash tumble out of the orb and bounce away
  shed(n) {
    const r = this.run, ids = Object.keys(r.ids).filter((id) => THINGS[id].r < r.r * 0.6 && id !== 'world'); if (!ids.length) return;
    const D = this.debris || (this.debris = []);
    for (let k = 0; k < n; k++) {
      const id = ids[Math.floor(Math.random() * ids.length)], m = makeThing(id);
      m.scale.setScalar(THINGS[id].r); m.position.copy(this.gob.position); m.position.y += r.rShown * 0.6;
      this.level.group.add(m);
      const a = Math.random() * Math.PI * 2, sp = 3 + r.rShown * 2.5;
      D.push({ m, v: new THREE.Vector3(Math.cos(a) * sp, 5 + r.rShown * 3 + Math.random() * 3, Math.sin(a) * sp), w: (Math.random() - 0.5) * 14, life: 1.3, floor: this.gob.position.y - r.rShown });
    }
  }
  updateDebris(dt) {
    const D = this.debris; if (!D || !D.length) return;
    for (let i = D.length - 1; i >= 0; i--) {
      const p = D[i]; p.life -= dt;
      if (p.home != null && (p.home -= dt) < 0 && this.gob) { // sucked into the ball
        p.m.position.lerp(this.gob.position, 1 - Math.exp(-dt * 10)); p.m.scale.multiplyScalar(Math.max(0, 1 - dt * 3.5)); p.m.rotation.x += p.w * dt;
        if (p.life <= 0 || p.m.position.distanceTo(this.gob.position) < this.run.rShown * 0.5) { p.m.removeFromParent(); D.splice(i, 1); }
        continue;
      }
      p.v.y -= G_ROLL * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.w * dt; p.m.rotation.z += p.w * 0.7 * dt;
      if (p.m.position.y < p.floor && p.v.y < 0) { p.m.position.y = p.floor; p.v.y *= -0.45; p.v.x *= 0.7; p.v.z *= 0.7; }
      if (p.life < 0.3) p.m.scale.multiplyScalar(Math.max(0, 1 - dt * 8));
      if (p.life <= 0) { p.m.removeFromParent(); D.splice(i, 1); }
    }
  }
  // a mystery box: you never know which prize pops out
  openBox(it) {
    const r = this.run, k = Math.random(), pos = this.gob.position; r.boxes = (r.boxes || 0) + 1;
    let text;
    if (k < 0.42) { const n = 25 + 5 * Math.floor(Math.random() * 11); r.boxCoins = (r.boxCoins || 0) + n; text = `+${n} 🪙`; sfx.coin(); }
    else if (k < 0.64) { this.grow(r.vol * 0.15); text = 'GROWTH BURST!'; sfx.rush(); }
    else if (k < 0.8) { r.magnet = 9; text = '🧲 CRYSTAL MAGNET!'; sfx.gate(); }
    else if (k < 0.93) { r.boostT = 3.5; text = '⚡ SUPER BOOST!'; sfx.boost(); }
    else { r.keys++; text = '🔑 KEY!'; sfx.key(); }
    this.fx.banner(`🎁 ${text}`, 'combo'); haptic(40); this.fovKick = 1;
    this.fx.burst(this.wpos(it), [0x8a5cf0, 0xffd23f, 0xffffff, 0xff6fc3], 30, { speed: 6 + r.rShown * 2, size: 0.16 + r.rShown * 0.06, life: 0.8 });
  }
  // a gem: a rising chime while the trail lasts, a sparkle, and a little cheer at every 50
  grabGem(it) {
    const r = this.run, v = (it.big ? 10 : 1) * (r.x2T > 0 ? 2 : 1);
    it.alive = false; it.mesh.visible = false;
    r.gemN = r.time - r.gemT < 0.7 ? r.gemN + 1 : 0; r.gemT = r.time; r.gems += v;
    this.grow(r.vol * (it.big ? 0.04 : 0.006)); // every crystal makes Chad's ball a tiny bit bigger
    if (r.bonus) { const g = r.bonus.goal; if (g.kind === 'gems' || (g.kind === 'gold' && it.big)) this.bonusCount(1); }
    if (it.big) { sfx.key(); haptic(18); this.fx.pop('+10 💎', this.wpos(it), 'big gold'); } else { sfx.gem(r.gemN); haptic(4); }
    this.fx.burst(this.wpos(it), [it.mesh.material.color.getHex(), 0xffffff], it.big ? 12 : 5, { speed: 2.5 + it.r * 3, size: 0.06 + it.r * 0.12, life: 0.4 });
    const tot = this.level.gemTotal || 0;
    if (Math.floor(r.gems / 50) > r.gemMile) { r.gemMile = Math.floor(r.gems / 50); this.fx.banner(`💎 ${r.gemMile * 50} GEMS!`, 'combo', 0); sfx.rush(); }
    if (tot && r.gems >= tot && !r.allGems) { r.allGems = true; this.fx.banner('💎 EVERY GEM!', 'combo'); sfx.secret(); haptic(40); }
  }

  // ------------------------------------------------------------------ roll
  // a ⛔ over the next thing in your path that is still too big: no more guessing, no "false fits"
  updateWarn(it) {
    const L = this.level, r = this.run;
    if (!this.warnSp || this.warnSp.parent !== L.group) { this.warnSp = textSprite('TOO BIG!', { color: '#ffffff', stroke: '#8a1020', size: 64, bg: '#e8344e' }); this.warnSp.renderOrder = 5; this.warnSp.material.depthTest = false; L.group.add(this.warnSp); }
    const sp = this.warnSp;
    sp.visible = !!it && !save.settings.noWarn;
    if (!sp.visible) return;
    const p = this.wpos(it, this.tmp2), k = Math.max(1.1, r.rShown * 1.1) * (1 + Math.sin(this.time * 9) * 0.06);
    sp.position.set(p.x, p.y + it.r * 2 + k * 0.6 + 0.3, p.z); sp.scale.set(k * sp.userData.aspect, k, 1);
  }
  // Crossing a size tier is a moment: flash, a beat of stillness, a wider view and a shout.
  sizeMoment() {
    const r = this.run; let k = 0; while (k < TIER_R.length - 1 && r.r >= TIER_R[k + 1]) k++;
    if (r.tierN === undefined) { r.tierN = k; return; }
    if (k > r.tierN) { r.tierN = k; this.flash('#ffffff'); this.hitStop = 0.1; this.fovKick = 1; this.fx.shake(0.6); this.fx.banner(`⬆️ ${['MARBLE', 'BEACH BALL', 'BOULDER', 'WRECKING BALL', 'HILL ROLLER', 'MOONLET', 'PLANET EATER'][k] || 'SIZE UP'}! ${sizeLabel(r.r)}`, 'combo', 3); sfx.secret(); haptic(60); }
  }
  // Homing dash: a tap in mid-air snaps Chad onto the nearest thing ahead that he can glug; each one bounces him up for the next.
  // on other planets (and the space roads way up in the sky) a fall is not the end: a UFO beams Chad back onto the road
  ufoSave(r) {
    if (!this.level || !this.level.def || !this.level.def.planet || r.s < 2) return false;
    const L = this.level, s = Math.max(2, r.s - 25), p = L.at(s); r.s = s; r.px = p.cx; r.fly = null; r.vy = 0; r.v *= 0.5;
    const g = this.groundAt(s, r.px); r.y = (g != null ? g : p.b) + (r.rShown || r.r); r.grounded = true; r.invuln = Math.max(r.invuln || 0, 1.2);
    this.fx.banner('🛸 UFO SAVE!', 'combo'); sfx.boost && sfx.boost(); haptic(30); return true;
  }
  homing(dt, rad) {
    const r = this.run, L = this.level;
    if (!r.home && r.jumpQ != null && r.time - r.jumpQ < 0.2) {
      r.jumpQ = null; let best = null, bd = 1e9; const reach = 16 + rad * 7 + r.v * 0.35;
      for (const it of L.items) { if (!it.alive || it.eatT > 0) continue; if (it.type !== 'gem' && !(it.type === 'thing' && !it.landmark && canEat(it.r, rad))) continue;
        const ds = it.s - r.s; if (ds < 0.5 || ds > reach) continue; const d = ds + Math.abs(it.x - r.px) * 1.5; if (Math.abs(it.x - r.px) < 7 + rad * 3 && d < bd) { bd = d; best = it; } }
      if (best) { r.home = { it: best, t: 0, n: (r.homeN || 0) + 1 }; r.homeN = r.home.n; r.boostT = Math.max(r.boostT, 0.5); sfx.boost(); haptic(15); } else r.trickQ = r.time; /* nothing to dash at: the tap is a trick */
    }
    const h = r.home; if (!h) return false;
    h.t += dt; const it = h.it;
    if (!it.alive || it.eatT > 0 || h.t > 0.7 || it.s < r.s - rad - 1) { r.home = null; r.vy = 7 + rad * 2.2; r.gAir = gFor(rad); if (!it.alive || it.eatT > 0) this.fx.pop(h.n > 1 ? `DASH x${h.n}!` : 'DASH!', this.gob.position, 'trick'); return true; }
    const k = Math.min(1, dt * 16); r.px = lerp(r.px, it.x, k); r.y = lerp(r.y, Math.max(it.y, (this.groundAt(r.s, r.px) ?? it.y) + rad), k); r.vy = 0; r.roll += dt * 20;
    this.fx.burst(this.gob.position, [0x5ff6ff, 0xffffff], 1, { speed: 1, size: 0.14 + rad * 0.05, grav: 0, life: 0.25 });
    return true;
  }
  // The giant chaser: it gains slowly, squashes Chad a little if it catches him, and bursts into gems if he reaches the end first.
  updateChaser(dt) {
    const r = this.run, L = this.level, c = r && r.chaser;
    if (!c) { if (this.chaserMesh) { this.chaserMesh.removeFromParent(); this.chaserMesh = null; } if (this.heli) { this.heli.removeFromParent(); this.heli = null; } if (this.siren) { this.siren.remove(); this.siren = null; } return; }
    const rad = r.rShown, R = c.R;
    if (!this.chaserMesh && L.def.wave) { // the giant surf: a curling monster wave right behind
      const g = new THREE.Group(), wm = new THREE.MeshLambertMaterial({ color: 0x1f8fe0, flatShading: true, side: THREE.DoubleSide }), fm = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
      const curl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 7, 14, 1, true, Math.PI * 0.1, Math.PI * 1.35), wm); curl.rotation.z = Math.PI / 2; curl.position.y = 0.2; g.add(curl);
      for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + Math.random() * 0.25, 0), fm); f.position.set(-3.4 + i * 0.52, 1.45 + Math.random() * 0.2, 0.4); g.add(f); }
      g.scale.setScalar(R); this.scene.add(g); this.chaserMesh = g; }
    if (!this.chaserMesh && L.def.chaseText) { // the police chase: a wall of squad cars, lights flashing, right behind
      const g = new THREE.Group(); g.userData.cops = true;
      for (const x of [-1.1, 0, 1.1]) { const m = makeThing('policecar'); m.scale.setScalar(0.62); m.rotation.y = -Math.PI / 2; m.position.set(x, -0.55, x ? -0.5 : 0); g.add(m); }
      const lite = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3040 })); lite.position.set(0, 0.9, 0); g.add(lite); g.userData.lite = lite;
      g.scale.setScalar(R); this.scene.add(g); this.chaserMesh = g; }
    if (!this.chaserMesh) { const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x3b3350, flatShading: true })); g.add(ball);
      const sm = new THREE.MeshLambertMaterial({ color: 0xff3e6e, flatShading: true }), cg = new THREE.ConeGeometry(0.22, 0.6, 5);
      for (let i = 0; i < 26; i++) { const v = new THREE.Vector3().randomDirection(), sp = new THREE.Mesh(cg, sm); sp.position.copy(v).multiplyScalar(1.15); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(sp); }
      g.scale.setScalar(R); this.scene.add(g); this.chaserMesh = g; }
    c.s += Math.max(r.base * 1.09, r.v * 0.8) * dt; c.s = Math.max(c.s, r.s - 60 - rad * 8);
    const p = L.at(c.s), gy = this.groundAt(c.s, p.cx) ?? p.y;
    L.toWorld(lerp(p.cx, r.px, 0.5), gy + R, c.s, this.chaserMesh.position); this.chaserMesh.rotation.y = p.th; if (this.chaserMesh.userData.cops) { this.chaserMesh.position.y -= R * 0.45; this.chaserMesh.userData.lite.material.color.setHex(Math.floor(performance.now() / 160) % 2 ? 0xff3040 : 0x3f7aff); } else this.chaserMesh.rotateX(dt * r.base / R);
    const gap = r.s - c.s - R - rad;
    if (gap < 12 + rad * 3 && r.time - (c.warnT ?? -9) > 1.2) { c.warnT = r.time; this.fx.shake(0.35); haptic(20); }
    if (gap < 0 && !r.fly && !r.loop) { c.hits++; c.s = r.s - R - rad - 22 - rad * 4; r.vol *= 0.95; r.r = Math.cbrt(r.vol); r.base = this.speedFor(r.r); r.boostT = Math.max(r.boostT, 1); r.squash = 0.7; r.combo = 0;
      this.fx.banner(L.def.wave ? 'WIPEOUT! KEEP SURFING!' : 'SQUISHED! KEEP ROLLING!', 'combo'); this.fx.shake(0.9); sfx.bonk(); haptic(60); }
    if (this.chaserMesh.userData.cops) { // a police helicopter hangs just ahead with a searchlight, and the screen edges flash red and blue
      if (!this.heli) { const hg = new THREE.Group(), hm = makeThing('heli'); hm.scale.setScalar(2.6); hg.add(hm);
        const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.22, depthWrite: false })); beam.position.y = -4.5; hg.add(beam);
        this.scene.add(hg); this.heli = hg; }
      const hs = r.s + 10 + rad * 2, hp = L.at(hs); L.toWorld(hp.cx + Math.sin(r.time * 0.7) * 2, (this.groundAt(hs, hp.cx) ?? hp.y) + 5.5 + rad * 2, hs, this.heli.position); this.heli.rotation.y = hp.th + Math.PI + Math.sin(r.time) * 0.2;
      if (!this.siren) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;transition:box-shadow .12s'; document.body.appendChild(d); this.siren = d; }
      this.siren.style.boxShadow = Math.floor(performance.now() / 260) % 2 ? 'inset 0 0 90px 26px rgba(255,40,60,.7)' : 'inset 0 0 90px 26px rgba(40,110,255,.7)'; }
    if (r.s >= c.end || this.phase !== 'roll') { if (this.heli) { this.heli.removeFromParent(); this.heli = null; } if (this.siren) { this.siren.remove(); this.siren = null; } const pos = this.chaserMesh.position;
      this.fx.burst(pos, [0xff3e6e, 0xffd23f, 0x5ff6ff, 0xffffff], 50, { speed: 9 + R, size: 0.3 + R * 0.08, up: 0.6, life: 1.1 }); this.fx.shake(0.7);
      if (this.phase === 'roll') { const prize = c.hits ? 5 : 20; r.gems += prize; r.escapes = (r.escapes || 0) + (c.hits ? 0 : 1); this.fx.banner(c.hits ? `MADE IT! +${prize}💎` : `CLEAN ESCAPE! +${prize}💎`, 'combo'); sfx.win(); }
      r.chaser = null; this.chaserMesh.removeFromParent(); this.chaserMesh = null; }
  }
  // a letter grade for the run: S needs everything, with no falls
  /* a trick in the air (or a new grind on a rail): a name, a move of its own, and gems that grow with the chain */
  doTrick(r, n, y, rail) { const L = this.level, rad = r.r;
    r.tricks = (r.tricks || 0) + 1; r.gems += Math.min(8, n);
    if (rail) { r.grindK = n % 5; this.fx.pop(['50-50!', 'NOSE GRIND!', 'TAIL SLIDE!', 'SPIN GRIND!', 'HANDSTAND GRIND!'][r.grindK] + ' +' + Math.min(8, n) + '💎', L.toWorld(r.px, y + rad, r.s, this.tmp), 'trick'); sfx.star(Math.min(2, n - 1)); haptic(20); return; }
    r.trickK = (n - 1) % 6; r.spinT0 = [0.5, 0.5, 0.5, 0.8, 0.55, 0.7][r.trickK]; r.spinT = r.spinT0;
    this.fx.pop(['BACKFLIP!', 'FRONT FLIP!', 'BARREL ROLL!', 'HANDSTAND!', 'HELICOPTER!', 'SUPER CHAD!'][r.trickK] + (n > 6 ? ' x' + n : '') + ' +' + Math.min(8, n) + '💎', L.toWorld(r.px, y + rad, r.s, this.tmp), 'trick'); sfx.star(Math.min(2, n - 1)); haptic(20); }
  rankFor(r, stars) { const style = (r.loops || 0) + (r.rails || 0) + (r.escapes || 0) + (r.rockets || 0) + Math.min(3, (r.tricks || 0) + (r.homeN || 0)); return stars >= 3 && !r.falls && r.landmark && style >= 3 ? 'S' : stars >= 3 ? 'A' : stars === 2 ? 'B' : stars === 1 ? 'C' : 'D'; }
  // Riding a loop-de-loop: Chad is carried right round the ring, grabbing what hangs inside it, then rolls on.
  updateLoop(dt, t) {
    const r = this.run, L = this.level, lp = r.loop, rad = r.rShown;
    lp.t += dt; const u = Math.min(1, lp.t / lp.T), th = u * Math.PI * 2, in_ = Math.max(lp.R * 0.35, lp.R - rad);
    r.s = lp.s0 + in_ * Math.sin(th) + u * 1.5; r.y = lp.y0 + lp.R - in_ * Math.cos(th); r.px = L.at(lp.s0).cx + (u - 0.5) * L.at(lp.s0).w * 0.5; // corkscrew: in on the left lane, out on the right
    r.grounded = false; r.vy = 0; r.roll += lp.v * dt / rad; r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 6)); r.invuln = Math.max(r.invuln, 0.3);
    this.collectAir();
    for (const it of L.items) { if (it.eatT > 0) this.swallowAnim(it, dt); else if (it.alive && it.type === 'gem' && Math.abs(it.s - lp.s0) < lp.R + 2 && Math.hypot(it.s - r.s, it.y - r.y) < rad + it.r + 1.2) this.grabGem(it); }
    const p = L.at(lp.s0); this.gob.rotation.y = p.th;
    animateHero(this.gob, dt, t, { speed: lp.v, air: false, roll: r.roll, cheer: u > 0.4 && u < 0.7 });
    L.toWorld(r.px, r.y, r.s, this.gob.position); setHeroSize(this.gob, rad); this.shadow.visible = false;
    this.placeLabel && this.placeLabel(this.gob.position.x, r.y + rad, this.gob.position.z, rad);
    // the camera stands off to one side so the whole loop is in view
    L.toWorld(p.cx + lp.R * 2.1 + 6, lp.y0 + lp.R * 0.9, lp.s0 - lp.R * 1.5, this.tmp); this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 4));
    L.toWorld(p.cx, lp.y0 + lp.R * 0.9, lp.s0, this.tmp); this.camLook.lerp(this.tmp, 1 - Math.exp(-dt * 7));
    for (const it of L.items) if (it.scenery && it.mesh.visible && Math.abs(it.s - lp.s0) < lp.R * 4 + it.r + 20 && this.blocksView(it)) it.mesh.visible = false; // the side camera never sits inside a building
    if (Math.random() < 0.7) this.fx.burst(this.gob.position, [0x5ff6ff, 0xff6fc3, 0xffd23f], 2, { speed: 2 + rad, size: 0.14 + rad * 0.06, grav: 0, life: 0.4 });
    if (u >= 1) { r.loop = null; r.s = lp.s0 + 2; r.y = lp.y0 + rad; r.grounded = true; r.v = Math.max(r.v, lp.v); r.boostT = Math.max(r.boostT, 1.2); this.shadow.visible = true; r.loops = (r.loops || 0) + 1; this.fx.pop('LOOP-DE-LOOP!', this.gob.position, 'trick'); sfx.boost(); }
    this.speedo(lp.v); this.pushHud(false); this.pushTask();
  }
  updateRoll(dt, t) {
    const r = this.run, L = this.level, prevS = r.s;
    r.time += dt;
    if (r.loop) { this.updateLoop(dt, t); return; }
    this.updateWarn(r.warnIt); r.warnIt = null; r.warnD = 1e9;
    if (r.bonus && this.phase === 'roll') { const b = r.bonus; b.T -= dt; const n = Math.ceil(b.T);
      if (n < b.said && (n === 20 || n === 10 || (n <= 5 && n > 0))) { b.said = n; this.fx.banner(n > 5 ? `${n} SECONDS LEFT!` : `${n}!`, 'combo'); sfx.jump(); }
      if (b.goal.kind === 'air' && !r.grounded) this.bonusCount(dt);
      if (b.goal.kind === 'finish' && r.finished) this.bonusCount(1);
      if (b.T <= 0) { this.fx.banner(b.goal.done ? "TIME'S UP!" : "TIME'S UP! SO CLOSE!", 'combo'); this.beginFinale(true); return; } }
    const p0 = L.at(r.s), wide = p0.w / TRACK_W;
    let k = 0; if (this.keys.ArrowLeft || this.keys.KeyA) k -= 1; if (this.keys.ArrowRight || this.keys.KeyD) k += 1;
    const big = Math.min(9, (5.5 + r.rShown * 3.4) / 9); // the camera backs off as Chad grows, so sideways grows with it and feels the same on screen
    const steer = (r.steer * 0.55 + k * 8 * dt) * Math.max(1, Math.min(2.2, wide * 0.6), big) * (r.offroad ? 1.3 : 1); r.steer = 0; // sideways is deliberately calmer than forward
    const drift = r.grounded && !r.finished ? clamp(0.12 * r.v * r.v * p0.kappa, -3 * wide, 3 * wide) : 0;
    r.kick *= Math.exp(-dt * 4);
    r.px += steer + (drift + r.kick) * dt;
    r.lean = lerp(r.lean || 0, clamp(steer / Math.max(dt, 0.001) / (14 * Math.max(1, wide * 0.8)) - drift * 0.05, -1, 1), Math.min(1, dt * 10));
    if (Math.abs(p0.kappa) > 0.02 && r.s - r.turnS > 50) { r.turnS = r.s; this.say('turn'); }
    // speed: rolls faster the bigger it is and the steeper the street
    if (r.feverT > 0) { r.feverT -= dt; if ((r.fevT = (r.fevT || 0) - dt) <= 0) { r.fevT = 0.12; this.fx.burst(this.gob.position, [0xffd23f, 0xff6fc3, 0xffffff], 5, { speed: 3 + r.rShown, size: 0.15 + r.rShown * 0.06, up: 0.8, life: 0.5 }); } }
    r.x2T = Math.max(0, (r.x2T || 0) - dt); r.boostT = Math.max(0, r.boostT - dt); r.invuln = Math.max(0, r.invuln - dt); r.comboT = Math.max(0, r.comboT - dt); r.barkT = Math.max(0, r.barkT - dt); r.magnet = Math.max(0, r.magnet - dt);
    const ahead = L.at(r.s + 2), slope = clamp(-(ahead.b - p0.b) / 2, -0.2, 0.5);
    if (slope > 0.2 && r.s - r.hillS > 60) { r.hillS = r.s; this.say('hill'); }
    const fast = this.fast || (this.keys && (this.keys.ShiftLeft || this.keys.ShiftRight)); // the player's own go-faster button
    r.dashT = Math.max(0, (r.dashT || 0) - dt);
    if (r.charge) { const c = r.charge; c.t += dt; const n = Math.min(3, Math.floor(c.t / 0.3)); if (n > c.said) { c.said = n; sfx.tick && sfx.tick(); haptic(8 + n * 6); } r.squash = Math.max(r.squash, 0.2 + 0.3 * Math.min(1, c.t / 0.9));
      if ((c.fxT = (c.fxT || 0) - dt) <= 0) { c.fxT = 0.07; this.fx.burst(L.toWorld(r.px, r.y - r.rShown + 0.15, r.s - (c.kind === 'spin' ? r.rShown : 0), this.tmp), c.kind === 'spin' ? [0x5ff6ff, 0xffffff] : [0xffd23f, 0xffffff], c.kind === 'spin' ? 4 : 2, { speed: 2 + r.rShown * (c.kind === 'spin' ? 3 : 1), size: 0.14 + r.rShown * 0.05, up: c.kind === 'spin' ? 0.25 : 0.9, life: 0.35 }); }
      if (c.t > 2.2) this.chargeEnd(c.kind); /* held long enough: it fires by itself */ }
    const winding = r.charge && r.charge.kind === 'spin';
    const target = r.base * (r.boostT > 0 ? 1.55 : 1) * (fast ? 1.75 : 1) * (1 + Math.max(0, slope) * 0.9) * (r.finished ? 0.75 : 1) * (winding ? 0.3 : 1) * (r.dashT > 0 ? 1.5 : 1);
    r.v = r.fly ? r.fly.v : lerp(r.v, target, 1 - Math.exp(-dt * (r.v < 0 ? 5 : fast ? 7 : 3.4))); // HOLD kicks in fast
    r.s += r.v * dt;
    // never stuck: barely moved for over a second (pinned against big things)? wiggle free and roll on through
    r.ghost = Math.max(0, (r.ghost || 0) - dt);
    if (!r.finished && !r.fly) { if (r.s > (r.stuckS ?? -1e9) + 1.5) { r.stuckS = r.s; r.stuckT = r.time; } else if (r.time - r.stuckT > 1.1) {
      r.stuckS = r.s; r.stuckT = r.time; r.ghost = 0.9; r.v = Math.max(r.v, r.base * 0.8); r.kick = 0;
      this.fx.pop('WIGGLE FREE!', this.gob.position, 'big sweet'); sfx.gate(); haptic(15);
    } }
    r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 6));
    const rad = r.rShown, p = L.at(r.s);
    r.roll += r.v * dt / rad;
    // ground (curbs keep the orb on the street; gaps are canals)
    const g = this.groundAt(r.s, r.px);
    if (r.grounded) {
      if (g === null) r.grounded = false;
      else if (!L.def.steep && g < r.y - rad - Math.max(0.25, r.v * dt * 0.9)) r.grounded = false; // on a steep downhill the ball hugs the road instead of sailing off every crest
      else { const ny = g + rad; r.vy = clamp((ny - r.y) / dt, -30 - rad, 16 + Math.min(rad, 6) * 2); /* a giant orb rolls over bumps instead of being catapulted off them */ r.y = ny; if (p.rail) {
        // near the landmark plaza the orb is herded back onto the street, so the finale is never missed
        const plaza = r.offroad && (r.s > L.finish - 25 || L.at(r.s + 20 + r.v * 1.4).gnd < -1 || p.gnd < -1), lim = r.offroad && !plaza ? edgeOf(p) - rad * 0.6 : Math.max(0, p.w / 2 - rad * 0.8 - 0.1);
        const goal = clamp(r.px, p.cx - lim, p.cx + lim);
        if (!plaza && Math.abs(goal - r.px) > 0.02 && r.v > 4 && r.time - (r.sparkT ?? -9) > 0.12) {
          r.sparkT = r.time; const side = Math.sign(r.px - goal);
          this.fx.burst(L.toWorld(goal + side * rad * 0.9, r.y - rad * 0.6, r.s, this.tmp), [0xffd23f, 0xffffff, 0xff9a3a], 5, { speed: 4 + r.v * 0.15, size: 0.07 + rad * 0.03, life: 0.3, up: 0.6 });
          if (r.time - (r.scrapeT ?? -9) > 0.3) { r.scrapeT = r.time; sfx.tick(); haptic(3); }
        }
        r.px = plaza ? lerp(r.px, goal, 1 - Math.exp(-dt * 3)) : goal;
      } }
      if (r.grounded && p.solid && r.v > 0 && p.w >= (L.at(r.s + 6).w - 0.5)) r.safeS = r.s;
    }
    if (!save.jumped && !r.tipShown && r.time > 3) { r.tipShown = true; this.fx.banner(matchMedia('(pointer: coarse)').matches ? 'SWIPE UP TO JUMP!' : 'SPACE TO JUMP!', 'combo'); }
    // a jump pressed just before landing still counts; a bigger orb jumps higher (about its own height and a bit)
    if (r.jumpQ != null && r.time - r.jumpQ < 0.18 && r.grounded) {
      r.jumpQ = null; r.grounded = false; r.gAir = gFor(rad); r.vy = Math.sqrt(2 * r.gAir * (1.8 + rad * 1.5) * (this.pw.jump || 1) * (r.jumpMul || 1) / Math.sqrt(G_ROLL / G_ROLL0)); r.jumpMul = 1; r.squash = 0.45; r.jumps = (r.jumps || 0) + 1; if (!save.jumped) { save.jumped = true; persist(); }
      sfx.jump(); haptic(15); this.fx.burst(L.toWorld(r.px, r.y - rad + 0.1, r.s, this.tmp), 0xffffff, 6, { speed: 3 + rad, size: 0.16 + rad * 0.05, up: 0.4 });
    }
    if (!r.fly && !r.grounded && r.trickQ != null && r.time - r.trickQ < 0.25 && r.time - (r.trT ?? -9) > 0.4) { r.trickQ = null; r.trT = r.time; r.airTr = (r.airTr || 0) + 1; this.doTrick(r, r.airTr, r.y, false); }
    if (r.grounded) r.airTr = 0; if (!r.fly && r.spinT > 0) { r.spinT -= dt; r.roll += dt * 26; }
    r.airT = r.grounded && !r.fly ? 0 : (r.airT || 0) + dt; if ((r.airT > 0.16) !== !!this.airCls) { /* a little bump in the road is no time for a trick */ this.airCls = !this.airCls; document.body.classList.toggle('air', this.airCls); }
    if (r.fly) { // the mega jump: one long arc from the ramp down onto the landmark, steering still works
      const f = r.fly; f.t += dt; const u = Math.min(1, f.t / f.T), y = f.a * (1 - u) + f.b * u + (f.flat ? railH(u, f.H) : f.rail ? railP(f.kind, u, f.H) + Math.sin((f.hopT || 0) / 0.28 * Math.PI) * rad * 0.9 : f.H * 4 * u * (1 - u)) + rad;
      if (f.rail) { const sd = r.px >= p.cx + railX(f.kind, u, f.W || 0) ? 1 : -1; if (sd !== f.side && u > 0.12 && u < 0.9) { f.side = sd; f.hopT = 0.28; r.hops = (r.hops || 0) + 1; sfx.jump(); haptic(12); } f.hopT = Math.max(0, (f.hopT || 0) - dt); r.px = lerp(r.px, p.cx + railX(f.kind, u, f.W || 0) + f.side * f.off, Math.min(1, dt * 7)); if (u > 0.1 && u < 0.92) this.fx.burst(L.toWorld(r.px, y - rad, r.s, this.tmp), [0xffd23f, 0xffffff, 0xff9a3c], 2, { speed: 4 + rad, size: 0.1 + rad * 0.04, up: 0.5, life: 0.3 }); if (u >= 1) { r.boostT = Math.max(r.boostT, 1.5); r.rails = (r.rails || 0) + 1; } }
      // a tap or swipe in the air is a trick: a spin, a shout and a few gems
      if (((r.jumpQ != null && r.time - r.jumpQ < 0.25) || (r.trickQ != null && r.time - r.trickQ < 0.25)) && u < 0.9 && r.time - (f.trT ?? -9) > 0.35) { r.jumpQ = null; r.trickQ = null; f.trT = r.time; f.tr = (f.tr || 0) + 1; this.doTrick(r, f.tr, y, !!f.rail); }
      if (r.spinT > 0) { r.spinT -= dt; r.roll += dt * 26; }
      r.grounded = false; if (Number.isFinite(y)) { r.vy = (y - r.y) / Math.max(dt, 1e-3); r.y = y; }
      if (f.flat) { r.px = clamp(r.px, p.cx - p.w * 0.45, p.cx + p.w * 0.45); if (Math.random() < 0.8) this.fx.burst(L.toWorld(r.px, y - rad, r.s - rad, this.tmp), [0xff9a3c, 0xffd23f, 0xffffff], 2, { speed: 3 + rad, size: 0.16 + rad * 0.06, up: -0.4, life: 0.4 }); } else { const w = p.w * 0.35; f.x0 = f.x0 ?? Math.max(w, Math.abs(r.px - p.cx)); const lim = lerp(f.x0, w, Math.min(1, u * 1.6)); r.px = clamp(r.px, p.cx - lim, p.cx + lim); } // funnels back over the plaza, so the landing is never missed
      if (u >= 1 && f.fork) { const fk = f.fork; f.fork = null; /* v107: the freeway only ever goes downhill, forward. Either rail leads on to the next freeway, a wrong exit costs nothing and never sends you back up the hill */
        const good = f.side === fk.side; this.fx.banner(good ? `✓ ON ${fk.name}!` : `ON ${fk.name} ANYWAY!`, 'combo'); sfx.win(); haptic(good ? 40 : 25); r.boostT = Math.max(r.boostT, good ? 1.5 : 0.8); }
      if (u >= 1 && f.tr) { const bonus = f.tr * f.tr * 3; r.gems += bonus; r.boostT = Math.max(r.boostT, 0.6 + f.tr * 0.3); this.fx.banner(`🛹 ${f.tr} TRICK${f.tr > 1 ? 'S' : ''} LANDED! +${bonus} 💎`, 'combo'); sfx.win && sfx.win(); haptic(25); f.tr = 0; }
      if (u >= 1) { if (f.mid) { const lg = this.groundAt(r.s, r.px); if (lg != null && r.y - rad < lg + 0.05) r.y = lg + rad + 0.05; } r.fly = null; r.vy = -18; }
    } else if (!r.grounded) {
      if (!this.homing(dt, rad)) r.vy -= (r.gAir || G_ROLL * Math.max(1, rad / 6)) * dt; r.y += r.vy * dt;
      if (g !== null && r.vy <= 0 && r.y - rad <= g && r.y - rad > g - 1.1 - rad * 0.3 + r.vy * dt * 1.5) { r.y = g + rad; r.grounded = true; r.gAir = 0; r.squash = Math.min(0.7, -r.vy / 28); if (r.vy < -8) { sfx.land(); this.fx.shake(0.3 + rad * 0.05); this.fx.burst(L.toWorld(r.px, g + 0.1, r.s, this.tmp), 0xffffff, 8, { speed: 4 + rad, size: 0.2 + rad * 0.05, up: 0.3 }); } r.vy = 0; }
      else if (r.y < p.b - 9 - rad * 2) { if (this.ufoSave(r)) return; this.fail('fall'); return; }
    }
    // things
    const view = 70 + rad * 16, farV = this.lowGfx ? view * 1.4 : Math.max(view * 1.6, Math.min(230 + rad * 26, 520)), back = rad + 1.5; // the town stands on the horizon long before Chad gets there // anything further back would sit between the camera and the orb
    for (const it of L.items) {
      const ds = it.s - r.s;
      if (it.eatT > 0) { this.swallowAnim(it, dt); continue; }
      if (it.mesh && !it.ringOf) {
        it.mesh.visible = it.alive && ds > (it.scenery ? -60 - rad * 6 : -back) && ds < (it.scenery || it.type === 'decor' ? farV : view);
        // scenery standing between the chase camera and the orb is hidden so it never blocks the view
        if (it.scenery && it.mesh.visible && ds < rad * 3 + it.r && ds > -(40 + rad * 6 + it.r) && this.blocksView(it)) it.mesh.visible = false;
      }
      if (it.archHide && it.mesh.visible && ds < rad * 2 + 3) it.mesh.visible = false; // tunnel roof behind the ball would block the camera
      if (it.ringOf) { it.mesh.visible = it.ringOf.alive && ds < view; if (it.mesh.visible) it.mesh.rotation.z += dt * 0.6; }
      if (!it.alive || ds < (it.scenery ? -rad - 30 : -back) || ds > view) continue;
      if (it.spin) it.mesh.rotation.y += dt * 2.2;
      if (it.type === 'show') { this.animShow(it, t, dt, ds, view); continue; }
      if (it.type === 'gem') { if (it.fall) { if (it.fall.base === undefined) it.fall.base = it.y; const f = ((t * it.fall.sp + it.fall.ph) % it.fall.h0); it.y = it.fall.base + it.fall.h0 - f; it.mesh.position.y = it.y; } else it.mesh.position.y = it.y + Math.sin(t * 3 + it.s * 0.4) * it.r * 0.3; }
      if (it.type === 'thing') {
        if (it.mv) { it.x = it.x0 + Math.sin(t * it.mv.w + it.mv.ph) * it.mv.amp; it.mesh.position.x = it.x; }
        if (it.orb && it.alive) { const o = it.orb, c = o.c; if (it.fz === undefined) { const a0 = it.mesh.parent, w = L.toWorld(it.x, it.y, it.s + 1, this.tmp2); a0.worldToLocal(w); it.fz = Math.sign(w.z) || -1; it.s0 = it.s; }
          o.a += o.w * dt * (c.style === 'hole' ? 1.6 : 1); it.x = c.x + Math.cos(o.a) * o.rr; it.s = c.s + Math.sin(o.a) * o.rr; it.mesh.position.x = it.x; it.mesh.position.z = (it.s - it.s0) * it.fz; it.mesh.rotation.y += dt * 2; }
        if (it.drv && it.mesh) { if (it.s0 === undefined) { const a = it.mesh.parent, w = L.toWorld(it.x, it.y, it.s + 1, this.tmp2); a.worldToLocal(w); it.fz = Math.sign(w.z) || -1; it.s0 = it.s; it.h0 = it.mesh.position.y - L.at(it.s).y; }
          if (Math.abs(it.s - it.s0) < 90) { it.s += it.drv * dt; it.mesh.position.z = (it.s - it.s0) * it.fz; } }
        const edible = canEat(it.r, rad), dx = it.x - r.px;
        if (!edible && !it.landmark && !it.scenery && ds > rad && ds < r.warnD && ds < 10 + rad * 5 && Math.abs(dx) < rad + it.r + 0.5 && it.r < rad * 2.5) { r.warnD = ds; r.warnIt = it; }
        const pull = edible && !it.landmark && r.feverT > 0 ? 0.8 + rad * 0.35 : 0; /* fever: small stuff really does come to you */
        if (it.live && ds < 40 + rad * 6) {
          // living things run for it once the orb can gulp them
          let panic = edible && ds > -rad && ds < 6 + rad * 4 && Math.abs(dx) < rad * 3 + 3;
          // once Chad has started gulping people, people (and kids) see him coming and run for their lives
          const person = it.id === 'person' || it.id === 'kid';
          if (person && edible && (r.cats.person > 0 || r.gulps > 12) && ds > -rad && ds < 18 + rad * 6 && Math.abs(dx) < rad * 4 + 8) panic = true;
          if (panic) {
            const q = L.at(it.s), lim = q.w / 2 - it.r - 0.3, dir = Math.sign(dx) || 1;
            if (it.handsUp === undefined) it.handsUp = Math.random() < 0.55;
            if (person) {
              if (it.handsUp) setScared(it.mesh, true);
              // run away down the street, a little sideways, turned to face where they're going
              if (it.fz === undefined) { const a = it.mesh.parent, w = L.toWorld(it.x, it.y, it.s + 1, this.tmp2); a.worldToLocal(w); it.fz = Math.sign(w.z) || -1; it.s0 = it.s; it.y0 = it.h; }
              const run = (3.2 + it.r * 3) * (it.handsUp ? 0.85 : 1);
              if (it.s - it.s0 < 30) { it.s += run * dt; it.mesh.position.z = (it.s - it.s0) * it.fz; }
              const side = dir * run * 0.45;
              it.x = clamp(it.x + side * dt, q.cx - lim, q.cx + lim);
              it.y = L.at(it.s).y + it.y0; it.mesh.position.y = it.y;
              it.mesh.rotation.y = Math.atan2(side, run * it.fz);
            } else it.x = clamp(it.x + dir * (2.2 + it.r * 2.5) * dt, q.cx - lim, q.cx + lim);
            it.x0 = it.x; it.mesh.position.x = it.x;
          }
          animateThing(it.mesh, dt, t, panic);
        }
        if (Math.abs(ds) < rad + it.r + 1 + pull) {
          const cy = it.y + it.r * 0.7, dist = Math.hypot(dx, ds, (cy - r.y) * 0.8);
          if (dist < rad * 0.95 + it.r * 0.72 + pull || (it.landmark && edible && Math.hypot(dx, ds) < rad + it.r && r.y - rad < it.y + it.r * 4)) {
            if (it.landmark) { this.reachLandmark(it, edible, dx, ds); if (this.phase !== 'roll') return; }
            else if (edible) this.gulp(it);
            else if (it.wall || it.scenery || it.r > 1.2 || (THINGS[it.id] && THINGS[it.id].cat === 'building')) this.bump(it, dx, ds); // only real walls bump: small stuff Chad can't glug yet he just rolls past
          }
        }
        continue;
      }
      const dx = it.x - r.px;
      switch (it.type) {
        case 'loop': if (prevS < it.s && r.s >= it.s && !r.fly && r.grounded && rad < it.R * 0.6) {
          const v = Math.max(r.v, r.base, 24); r.loop = { t: 0, T: clamp(Math.PI * 2 * it.R / v, 1.3, 2.8), R: it.R, s0: it.s, y0: r.y - rad, v };
          this.fx.banner('LOOP-DE-LOOP!', 'combo'); sfx.boost(); haptic(40); this.fovKick = 1;
        } break;
        case 'laser': { const on = ((r.time + it.phase) % it.period) < it.period * 0.6; it.beam.visible = on;
          if (on && Math.abs(ds) < rad * 0.7 + 0.3 && Math.abs(dx) < it.w / 2 + rad * 0.5 && r.y - rad < it.r && !r.fly && r.time - (r.zapT || -9) > 1.2) { r.zapT = r.time; r.zaps = (r.zaps || 0) + 1; r.vol *= 0.97; r.r = Math.cbrt(r.vol); r.squash = 0.6; r.combo = 0; this.flash('#ff2e4e'); this.fx.shake(0.7); this.fx.pop('ZAPPED!', this.gob.position, 'hurt'); sfx.bonk(); haptic(40); }
          break; }
        case 'lost': if (Math.hypot(dx, ds) < rad + it.r + 0.5) { it.alive = false; r.lost = true; r.gems += 15;
            it.mesh.children[it.mesh.children.length - 1].visible = false; it.mesh.removeFromParent(); it.mesh.position.set(0, 0, 0); it.mesh.scale.setScalar(0.42); (this.gob.userData.inside || this.gob).add(it.mesh);
            { const gd = gardenState(), w = (this.level.def.name || '').split(' ')[0], k = { Venus: 'cloud', Mars: 'ember', Jupiter: 'storm' }[w]; gd.eggs = (gd.eggs || 0) + 1; (gd.kinds || (gd.kinds = [])).push(k || 'sprout'); persist(); } this.fx.banner('🌱 CLANKER SEED! PLANT IT IN THE GARDEN', 'combo'); this.fx.burst(this.gob.position, [0xff8fd0, 0xffffff, 0xffd23f], 24, { speed: 5 + rad, size: 0.2 + rad * 0.06, up: 0.7, life: 0.8 }); sfx.win(); haptic(40); } break;
        case 'chase': if (false) { // no spiky-ball chaser any more: only the freeway cops and the Hawaii wave chase Chad (they start on their own)
          const R = rad * 2.6 + 2.5; r.chaser = { s: r.s - R - rad - 26 - rad * 5, end: it.s + it.D, R, hits: 0 };
          this.fx.banner(L.def.chaseText || 'SOMETHING BIG IS COMING! RUN!', 'combo'); this.fx.shake(0.8); haptic(60);
        } break;
        case 'rail': if (prevS < it.s && r.s >= it.s && !r.fly) {
          const v = Math.max(r.v, r.base) * 1.45, ls = it.s + it.D, lg = this.groundAt(ls, L.at(ls).cx);
          r.grounded = false; r.squash = 0.4; r.fly = { t: 0, T: it.D / v, v, a: r.y - rad, b: lg ?? r.y - rad, H: it.H, mid: true, rail: true, kind: it.kind, W: it.W, off: it.off || 0, side: r.px >= L.at(it.s).cx ? 1 : -1 };
          if (it.fork) r.fly.fork = it.fork; this.fx.banner(it.fork ? `RAMP TRANSFER! HOP TO THE ${it.fork.side < 0 ? 'LEFT' : 'RIGHT'} RAIL FOR ${it.fork.name}!` : 'RAIL GRIND!', 'combo'); sfx.boost(); haptic(30); this.fovKick = 1;
        } break;
        case 'pad': { const dxp = it.x - r.px, g0 = it.mesh.userData; if (it.style === 'devil') it.mesh.rotation.y += dt * 7;
          let on = true; if (it.per) { const ph = ((r.time + it.ph) % it.per) / it.per; on = ph < 0.42; if (g0.col) { g0.col.visible = on; g0.col.scale.y = on ? g0.colH * Math.sin(ph / 0.42 * Math.PI) + 0.01 : 0.01; g0.col.position.y = it.w * 0.5 + g0.col.scale.y / 2; } }
          else if (g0.col) { g0.col.scale.y = it.w * (1.2 + Math.sin(t * 6) * 0.4); g0.col.position.y = it.w * 0.5 + g0.col.scale.y / 2; }
          if (on && !r.fly && Math.abs(ds) < 1.4 + rad * 0.5 && Math.abs(dxp) < it.w * 0.6 + rad * 0.5 && r.time - (it.hitT ?? -9) > 1) { it.hitT = r.time;
            const ls = it.s + it.D, lg = this.groundAt(ls, L.at(ls).cx); const fv = Math.max(r.v, r.base || 0, it.D / it.T); r.grounded = false; r.squash = 0.6; r.fly = { t: 0, T: it.D / fv, v: fv, a: r.y - rad, b: lg ?? r.y - rad, H: it.H, mid: true };
            r.pads = (r.pads || 0) + 1; this.fx.banner({ geyser: '🌋 GEYSER LAUNCH!', devil: '🌪️ TWISTER!', crater: '🌙 MOON BOUNCE!', mushroom: '🍄 BOING!', flare: '☀️ FLARE LAUNCH!', cloud: '⛈️ CLOUD BOUNCE!' }[it.style] || 'BOING!', 'combo'); sfx.boost(); sfx.jump(); haptic(30); this.fx.shake(0.4); this.fovKick = 1; }
          break; }
        case 'hoop': { const dxh = it.x - r.px; it.mesh.rotation.y = Math.sin(t * 1.5 + it.s) * 0.15;
          if (Math.abs(ds) < 0.8 + rad * 0.3 && Math.abs(dxh) < it.R * 0.95) { it.alive = false; it.mesh.visible = false; const st = it.set; st.got++; r.boostT = Math.max(r.boostT, 1.1); r.gems += 2;
            this.fx.burst(this.wpos(it, this.tmp2).setY(this.gob.position.y), [0xffb020, 0xffffff, 0xff5ce0], 18, { speed: 6, size: 0.2, life: 0.6 });
            if (st.got >= st.n) { r.gems += 25; this.fx.banner('💫 ALL RINGS! +25 💎', 'combo'); sfx.key(); haptic(30); } else { this.fx.pop(`RING ${st.got}/${st.n}`, this.gob.position, 'big gold'); sfx.boost(); haptic(12); } }
          break; }
        case 'vortex': { it.mesh.rotation.y += dt * (it.style === 'hole' ? 3 : 1.6); const dxv = it.x - r.px;
          if (Math.abs(ds) < it.R * 2.2 && !r.fly) { const k = (1 - Math.abs(ds) / (it.R * 2.2)) * it.pull; r.px += Math.sign(dxv) * Math.min(Math.abs(dxv), (3 + rad) * k * dt * 2.2); if (Math.abs(ds) < 2 && r.time - (it.saidT ?? -9) > 3) { it.saidT = r.time; this.fx.banner(it.style === 'hole' ? '🕳️ PULLED IN!' : '🌀 IN THE STORM!', 'combo'); } }
          break; }
        case 'portal': { it.mesh.rotation.z += dt * 2; const dxw = it.x - r.px;
          if (prevS < it.s && r.s >= it.s && Math.abs(dxw) < it.R + rad * 0.5 && !r.fly) { r.s = it.to; r.px = L.at(it.to).cx; r.boostT = Math.max(r.boostT, 1.5); this.flash('#b46bff'); this.fx.banner('🌀 WORMHOLE WARP!', 'combo'); sfx.boost(); haptic(40); this.fx.shake(0.8); }
          break; }
        case 'skyjump': if (prevS < it.s && r.s >= it.s && !r.fly) {
          r.grounded = false; r.squash = 0.5;
          { const ls = it.s + it.D, lg = this.groundAt(ls, L.at(ls).cx); const fv = Math.max(r.v, r.base || 0, it.D / it.T); r.fly = { t: 0, T: it.D / fv, v: fv, a: r.y - rad, b: lg ?? r.y - rad - it.RH, H: it.H, mid: true }; }
          this.fx.banner('SKY JUMP!', 'combo'); sfx.boost(); sfx.jump(); haptic(50); this.fx.shake(0.6); this.fovKick = 1;
        } break;
        case 'megajump': if (prevS < it.s && r.s >= it.s && !r.fly && !r.flew) {
          r.flew = true; r.grounded = false; r.squash = 0.5;
          r.fly = { t: 0, T: it.T, v: (it.D - 0.3) / it.T, a: r.y - rad, b: r.y - rad - it.RH + it.endH, H: it.H };
          this.fx.banner('MEGA JUMP!', 'combo'); sfx.boost(); sfx.jump(); haptic(60); this.fx.shake(0.8); this.fovKick = Math.max(this.fovKick || 0, 1);
        } break;
        case 'jump': if (prevS < it.s && r.s >= it.s && r.grounded) { r.gAir = G_ROLL * Math.max(1, rad / 6) * 2.4; r.vy = r.gAir * clamp(0.5 * Math.sqrt(it.boost || 1), 0.5, 0.85) / 2; /* up high, but down again quickly */ r.grounded = false; r.squash = 0.4; sfx.jump(); haptic(15); } break;
        case 'boost': if (Math.abs(ds) < 1.6 + rad && Math.abs(dx) < p.w / 2 && r.grounded && r.boostT < (it.mega ? 2.6 : 1.2)) { r.boostT = it.mega ? 3.8 : 2.1; if (it.mega) { r.v = Math.max(r.v, r.base * 2.1); this.fovKick = Math.max(this.fovKick || 0, 0.8); this.fx.shake(0.4); } sfx.boost(); haptic(it.mega ? 40 : 20); this.fx.pop(it.mega ? 'MEGA ZOOM!' : 'ZOOM!', this.gob.position, 'trick'); } break;
        case 'goo': if (Math.abs(ds) < 1.6 + rad * 0.5 && Math.abs(dx) < it.gw / 2 + rad * 0.3 && r.grounded && !(r.invuln > 0) && !(r.dashT > 0) && r.time - (r.gooT ?? -9) > 1.5) { r.gooT = r.time; r.v *= 0.85; r.boostT = 0; r.squash = 0.5; sfx.bonk ? sfx.bonk() : sfx.tick(); haptic(30); this.fx.pop('STICKY!', this.gob.position, 'bad'); } break;
        case 'sizegate': if (Math.abs(ds) < rad * 0.9 + 0.6 && r.y - rad < it.y + it.r * 1.4) this.hitGate(it); break;
        case 'gem': if (Math.hypot(dx, Math.max(0, Math.abs(it.y - r.y) - rad * 0.8), ds) < rad + it.r + 0.35 + (r.magnet > 0 || this.pw.magnet ? 3 : 0) + (this.pw.mag || 0)) this.grabGem(it); break;
        case 'box': if (Math.hypot(dx, Math.max(0, Math.abs(it.y - r.y) - rad * 0.8), ds) < rad + it.r) { it.alive = false; it.mesh.visible = false; this.openBox(it); } break;
        case 'letter': if (Math.hypot(dx, Math.max(0, Math.abs(it.y - r.y) - rad * 0.8), ds) < rad + it.r) {
          it.alive = false; it.mesh.visible = false; const g = gotLetter();
          if (g) { this.fx.banner(g.done ? 'C-H-A-D!  +250 🪙  +🔑' : `LETTER ${g.letter}!  ${g.have}/4`, 'combo'); if (g.done) { sfx.secret(); r.keys += 0; } else sfx.key(); haptic(40); this.fx.burst(this.wpos(it), [0xffd23f, 0xffffff, 0xff6fc3], 24, { speed: 5 + rad * 2, size: 0.15 + rad * 0.06, life: 0.7 }); }
        } break;
        case 'key': if (Math.hypot(dx, it.y - r.y, ds) < rad + it.r) { it.alive = false; it.mesh.visible = false; r.keys++; sfx.key(); haptic(20); this.fx.pop('KEY!', this.gob.position, 'big gold'); } break;
        case 'pickup': if (Math.hypot(dx, it.y - r.y, ds) < rad + it.r) { it.alive = false; it.mesh.visible = false; sfx.gate(); haptic(25);
          if (it.pair) for (const o of L.items) if (o !== it && o.pair === it.pair && o.alive) { o.alive = false; o.mesh.visible = false; }
          if (it.kind === 'magnet') { r.magnet = 9; this.fx.banner('🧲 GEM MAGNET!', 'combo'); }
          else if (it.kind === 'grow') { this.grow(r.vol * 0.15); this.fx.banner('⬆️ GROWTH SPURT!', 'combo'); }
          else if (it.kind === 'x2') { r.x2T = 12; this.fx.banner('✖️2 DOUBLE GEMS!', 'combo'); }
          else if (it.kind === 'rocket' && !r.fly) { const k = it.rocket, v = Math.max(r.v, r.base) * 1.7, ls = it.s + k.D, lg = this.groundAt(ls, L.at(ls).cx);
            r.grounded = false; r.fly = { t: 0, T: k.D / v, v, a: r.y - rad, b: lg ?? r.y - rad, H: k.H, mid: true, flat: true }; r.rockets = (r.rockets || 0) + 1; this.fx.banner('🚀 ROCKET RIDE!', 'combo'); sfx.boost(); this.fx.shake(0.5); this.fovKick = 1; }
          else r.shield = 1; } break;
        default: break;
      }
    }
    if (!r.finished && r.s >= L.finish) {
      r.finished = true; sfx.gate(); this.emit('finishLine'); if (L.def.tour !== undefined && !L.def.hunt && this.phase === 'roll') setTimeout(() => { if (this.run === r && this.phase === 'roll') this.beginFinale(true); }, 250);
      const rb = L.ribbon; if (rb) { rb.mesh.userData.tape.visible = false; this.fx.burst(this.wpos(rb, this.tmp2).setY(this.gob.position.y + rad * 0.5), [0xff3e6e, 0xffd23f, 0x39c5ff, 0x8fe03a, 0xffffff], 40, { speed: 7 + rad * 2, size: 0.14 + rad * 0.04, grav: 8, life: 1.2 }); this.timeScale = 0.35; this.fx.banner('FINISH!', 'combo'); haptic(40); }
    }
    if (r.s >= L.end - 0.5 && this.phase === 'roll') { this.beginFinale(false); return; }
    this.gob.rotation.y = p.th;
    animateHero(this.gob, dt, t, { speed: r.v, lean: r.lean, air: !r.grounded, roll: r.roll, cheer: r.comboT > 0.4 && r.combo > 4 });
    { const T0 = r.spinT0 || 0.5, sp = r.spinT > 0 ? 1 - r.spinT / T0 : 0, on = r.spinT > 0, k = r.trickK || 0, full = sp * Math.PI * 2, hold = Math.PI * Math.min(1, sp / 0.25, (1 - sp) / 0.25), gr = r.fly && r.fly.rail ? r.grindK || 0 : 0, G = this.gob.rotation; /* named tricks: each one moves Chad and his ball its own way */
      G.x = on ? (k === 0 ? -full : k === 1 ? full : k === 3 ? hold : k === 5 ? hold * 0.5 : 0) : gr === 1 ? -0.4 : gr === 2 ? 0.4 : gr === 4 ? Math.PI : 0; G.z = on && k === 2 ? full : gr === 3 ? 0.35 : 0; this.trickYaw = on && k === 4 ? full * 2 : gr === 3 ? (this.trickYaw || 0) + dt * 9 : 0; if (this.trickYaw) G.y += this.trickYaw; }
    this.placeGob(dt);
    if (L.def.chaseText && !r.chaser && !r.copsDone && this.phase === 'roll' && r.time > 2.5) { // the cops chase Chad down the whole freeway, right to the roadblock
      const rad = r.rShown || r.r, R = rad * 2.6 + 2.5; r.copsDone = true; r.chaser = { s: r.s - R - rad - 30 - rad * 5, end: Math.max(r.s + 100, L.finish - 140), R, hits: 0 };
      this.fx.banner(L.def.chaseText, 'combo'); this.fx.shake(0.8); haptic(60); sfx.boost(); }
    if (L.def.wave) { // the giant surf: a huge curling wave wall rolls along beside Chad the whole way
      if (!this.bigWave) { const g = new THREE.Group(), wm = new THREE.MeshLambertMaterial({ color: 0x1f9be8, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }), fm = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const curl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 16, 18, 1, true, -Math.PI * 0.15, Math.PI * 1.3), wm); curl.rotation.x = Math.PI / 2; g.add(curl);
        for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + Math.random() * 0.14, 0), fm); f.position.set(0.25 + Math.random() * 0.4, 0.95 + Math.random() * 0.15, -8 + i * 0.62); g.add(f); }
        this.scene.add(g); this.bigWave = g; }
      const ws = r.s + 14, wp = L.at(ws), H = 9 + r.rShown * 4; this.bigWave.scale.setScalar(H); this.bigWave.scale.z = 3 + r.rShown * 0.4;
      L.toWorld(wp.cx + wp.w / 2 + H * 0.75, (this.groundAt(ws, wp.cx) ?? wp.y) + H * 0.35 + Math.sin(r.time * 1.3) * 0.4, ws, this.bigWave.position); this.bigWave.rotation.y = wp.th; // on the same side as the wave face Chad rides up
      if (!this.board) { const b = makeThing('surfboard'); b.rotation.set(0, 0, Math.PI / 2); this.scene.add(b); this.board = b; } // Chad surfs: a board under the ball
      { const rad = r.rShown, gp = this.gob.position; this.board.scale.setScalar(rad * 1.6); this.board.position.set(gp.x, gp.y - rad * 0.95, gp.z); this.board.rotation.y = wp.th + Math.PI / 2 + Math.sin(r.time * 2) * 0.12; this.board.visible = !r.loop; }
    } else { if (this.bigWave) { this.bigWave.removeFromParent(); this.bigWave = null; } if (this.board) { this.board.removeFromParent(); this.board = null; } }
    this.updateChaser(dt);
    this.sizeMoment();
    this.chaseCam(dt, 1);
    this.updateDebris(dt);
    // dust kicked up where the ball meets the road, bigger as it grows: shows where a giant ball really is
    if (r.grounded && r.v > 3 && r.time - (r.dustT ?? -9) > 0.07) {
      r.dustT = r.time; const R = r.rShown, p = this.tmp2.copy(this.gob.position); p.y -= R * 0.92;
      this.fx.burst(p, [0xece6da, 0xfaf7f0, 0xd9d2c4], 2, { speed: 1.5 + R * 0.8, size: 0.07 + R * 0.09, grav: -1.5, up: 0.25, spread: 0.2, life: 0.35, carry: 0.6 });
    }
    this.speedo(r.v);
    this.pushHud(false); this.pushTask();
  }
  speedo(v) {
    const el = this._spd || (this._spd = document.getElementById('hud-speed')); if (!el) return;
    const k = Math.max(0, Math.round(v * 3.6)); if (k === this._spdK) return; this._spdK = k;
    el.firstChild.textContent = k; el.className = 'speedo' + (k > 160 ? ' wild' : k > 90 ? ' fast' : '');
  }
  // a gulped thing shrinks into the orb over a quarter second
  swallowAnim(it, dt) {
    it.eatT -= dt; const m = it.mesh;
    if (it.eatT <= 0) { m.visible = false; it.eatT = 0; return; }
    const k = it.eatT / 0.24;
    m.scale.setScalar(it.eatS * k);
    m.parent.worldToLocal(this.tmp.copy(this.gob.position));
    m.position.lerp(this.tmp, 1 - k * 0.6);
  }
  respawn() {
    const r = this.run, L = this.level;
    let s = Math.max(16, r.safeS - 6), x = null;
    for (let tries = 0; tries < 70 && x === null; tries++, s -= 2) for (const u of [0, -1.9, 1.9]) { const c = L.at(s).cx + u; let ok = true; for (let d = 0; d <= 9; d += 1.5) if (this.groundAt(s + d, L.at(s + d).cx + u) === null) { ok = false; break; } if (ok) { x = c; break; } }
    if (x === null) { this.restart(); return; }
    s += 2;
    r.s = s; r.px = x; r.y = this.groundAt(s, x) + r.rShown; r.vy = 0; r.v = r.base * 0.7; r.kick = 0; r.steer = 0; r.grounded = true; r.invuln = 1.6; r.boostT = 0;
    if (r.gulps && !this.pw.noFall) { r.vol *= 0.94; r.r = Math.cbrt(r.vol); r.base = this.speedFor(r.r); }
    r.bad++; r.falls++; r.combo = 0;
    this.phase = 'roll'; this.gob.visible = true;
    this.fx.pop('BACK YOU GO', L.toWorld(x, r.y + 1, s, this.tmp), 'hurt'); sfx.jump();
    this.placeGob(0.016); this.chaseCam(1, 1);
  }
  placeGob(dt) {
    const r = this.run, rad = r.rShown;
    r.squash = Math.max(0, r.squash - dt * 3.5);
    const sq = r.squash * Math.sin(r.squash * 12) * 0.3;
    this.level.toWorld(r.px, r.y, r.s, this.gob.position);
    setHeroSize(this.gob, rad);
    this.gob.scale.set(1 + sq, 1 - sq, 1 + sq);
    this.gob.visible = this.phase === 'fail' ? this.gob.visible : (r.invuln > 0 ? Math.floor(this.time * 20) % 2 === 0 : true);
    const g = this.groundAt(r.s, r.px);
    this.shadow.visible = false;
    if (g !== null) { const k = clamp(1 - (r.y - rad - g) / (6 + rad), 0.3, 1); this.level.toWorld(r.px, g + 0.04, r.s, this.shadow.position); this.shadow.scale.set(rad * k, 0.01, rad * k); }
    const gp = this.gob.position; this.aura.visible = false;
    this.placeLabel(gp.x, gp.y + rad, gp.z, rad);
  }
  // does this piece of scenery stand between the camera and the orb? (checked in the real world, so corners count too)
  // the side shows beside the road (see city-level sideShows)
  animShow(it, t, dt, ds, view) {
    const m = it.mesh; if (!m.visible) return;
    if (it.fz === undefined) { const L = this.level, a = m.parent, w = L.toWorld(it.x, it.y, it.s + 1, this.tmp2); a.worldToLocal(w); it.fz = Math.sign(w.z) || -1; }
    const T = t + it.ph;
    for (const k of it.kids) { const u = k.userData;
      if (u.run) { const span = u.span || 70, z = ((T * u.sp + u.off) % span) - span / 2; k.position.z = z * it.fz; k.rotation.y = (it.fz > 0 ? 0 : Math.PI) + (u.car ? -Math.PI / 2 : 0); if (u.car) { continue; } k.position.y = Math.abs(Math.sin(T * (u.march ? 6 : 11) + u.off)) * (u.march ? 0.25 : 0.5); }
      else if (u.jump) { const q = (T * 0.75 + u.jump.ph) % (Math.PI * 2), up = Math.sin(q); k.visible = up > -0.15; k.position.y = -3 + Math.max(0, up) * u.jump.H; k.rotation.x = -Math.cos(q) * 0.9; k.rotation.y = Math.PI / 2;
        const was = u.up || 0; u.up = up; if (was <= 0 && up > 0 && Math.abs(ds) < view) this.fx.burst(k.getWorldPosition(this.tmp), [0xffffff, 0x9ad0ff], 14, { speed: 6, size: 0.45, life: 0.8, up: 1 }); }
      else if (u.sweep !== undefined) { k.rotation.z = Math.sin(T * 0.8 + u.sweep) * 0.55; k.rotation.x = Math.cos(T * 0.6 + u.sweep) * 0.3; }
      else if (u.rise) { k.position.y = u.rise.sp > 1.5 ? u.rise.y0 + ((T * u.rise.sp + u.rise.ph * 5) % 40) : u.rise.y0 + Math.sin(T * 0.4 + u.rise.ph) * 3; }
      else if (u.orbit) { const o = u.orbit, a = T * o.sp + o.ph; k.position.x = Math.cos(a) * o.R; k.position.z = Math.sin(a) * o.R; k.rotation.y += dt * 3; }
      else if (u.comet) { const q = ((T * 0.25 + u.comet.ph) % 2) - 1; k.position.set(q * 120, 45 - q * 12, 0); }
    }
    if (it.fire && Math.abs(ds) < view && t > (it.nextFx || 0)) { it.nextFx = t + (it.kind === 'fireworks' ? 0.5 + Math.random() * 0.7 : 1.4 + Math.random());
      const p = m.localToWorld(this.tmp.set(it.kind === 'fireworks' ? (Math.random() - 0.5) * 20 : 0, it.top + (it.kind === 'fireworks' ? Math.random() * 12 : 0), it.kind === 'fireworks' ? (Math.random() - 0.5) * 20 : 0));
      const c = it.kind === 'fireworks' ? [it.fire[Math.floor(Math.random() * it.fire.length)], 0xffffff] : it.fire;
      this.fx.burst(p, c, it.kind === 'fireworks' ? 34 : 22, { speed: it.kind === 'fireworks' ? 11 : 8, size: 0.6, life: 1.1, up: it.kind === 'fireworks' ? 0 : 1.2 }); }
  }
  blocksView(it) {
    const c = this.camera.position, o = this.gob.position, w = it.mesh.getWorldPosition(this._bv || (this._bv = new THREE.Vector3()));
    w.y += it.r * 0.6;
    const dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, L2 = dx * dx + dy * dy + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((w.x - c.x) * dx + (w.y - c.y) * dy + (w.z - c.z) * dz) / L2));
    const ex = c.x + dx * t - w.x, ey = c.y + dy * t - w.y, ez = c.z + dz * t - w.z;
    return t < 0.97 && Math.hypot(ex, ey, ez) < it.r * 0.95 + 0.5;
  }
  // 1 on the street, easing to 0 over the 8 m past the curb when off-road (so the camera never snaps sideways)
  makeSkyline() {
    if (this.skyline) { this.skyline.removeFromParent(); this.skyline.material.map.dispose(); this.skyline = null; }
    const d = this.level.def || {}, P = d.planet, fog = this.scene.fog ? this.scene.fog.color.getHex() : 0xbfe3ff, bg = this.scene.background && this.scene.background.isColor ? this.scene.background.getHex() : fog;
    if (P && new THREE.Color(bg).getHSL({}).l < 0.12) return; // deep space: the stars are the backdrop
    const night = new THREE.Color(fog).getHSL({}).l < 0.3, hill = P ? (P.rock || P.ground) : night ? 0x2a2440 : (d.wave ? 0x4f9a6a : 0x5c9e4c), tex = skylineTex(hill, fog, bg, !!P, !P, night);
    tex.repeat.set(2, 1);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 150, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = -10; m.frustumCulled = false; this.skyline = m; this.scene.add(m);
  }
  // the shadow box rides along with Chad, so the sharp soft shadows are always where you are looking
  followSun(rad) {
    const sn = this.sun, gp = this.gob.position, e = 18 + rad * 5, c = sn.shadow.camera;
    sn.position.set(gp.x + 20 + rad * 3, gp.y + 24 + rad * 4, gp.z - 12 - rad * 2); /* a low sun ahead and to the side: long shadows that fall toward you */ sn.target.position.copy(gp); sn.target.updateMatrixWorld(); sn.updateMatrixWorld();
    if (Math.abs(c.right - e) > 2) { c.left = c.bottom = -e; c.right = c.top = e; c.far = 90 + rad * 12; c.updateProjectionMatrix(); }
  }
  camHold(r, p) { return r.offroad ? clamp(1 - (Math.abs(r.px - p.cx) - p.w / 2) / 8, 0, 1) : 1; }
  chaseCam(dt, k) {
    const r = this.run, L = this.level, p = L.at(r.s), rad = r.rShown, gy = p.y;
    const boost = r.boostT > 0 ? 1.5 : 0;
    const back = 3.4 + rad * 2.55 + boost, pb = L.at(r.s - back); // close behind: Chad big in the frame
    L.toWorld(lerp(r.px, pb.cx, 0.4 * this.camHold(r, p)), Math.max(gy, r.y - rad - 1) + 2.1 + rad * (1.95 + Math.min(2.4, rad * 0.16)), r.s - back, this.tmp); // a huge ball: the camera climbs, to see over it
    this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 6 * k));
    const ahead = (10 + rad * 4) / (1 + Math.abs(p.kappa) * 45), pa = L.at(r.s + ahead);
    L.toWorld(lerp(r.px, pa.cx, 0.05 + 0.45 * this.camHold(r, p)), Math.max(Math.min(gy, pa.y + 1.5), r.y - rad - 2) + 2.0 + rad * 1.15, r.s + ahead, this.tmp);
    this.camLook.lerp(this.tmp, 1 - Math.exp(-dt * 8 * k));
    if (r.fly) { // the mega jump: the camera swings out wide to one side, so you watch Chad sail across the sky into the landmark
      const u = Math.min(1, r.fly.t / r.fly.T), e0 = Math.min(1, u * 2.2), e = r.fly.rail || r.fly.flat ? 0 : r.fly.mid ? e0 * Math.min(1, (1 - u) * 3) : e0, w = e * e * (3 - 2 * e), lm = r.fly.mid ? null : L.landmark;
      L.toWorld(r.px + (7 + rad * 4.2) * w, r.y + 2.5 + rad * 1.3, r.s - (5 + rad * 3.6), this.tmp); this.camPos.lerp(this.tmp, (1 - Math.exp(-dt * 5)) * w);
      L.toWorld(lerp(r.px, lm ? lm.x : r.px, 0.3), lerp(r.y, lm ? lm.y + lm.r : r.y, 0.3), lerp(r.s, lm ? lm.s : r.s, 0.3), this.tmp); this.camLook.lerp(this.tmp, (1 - Math.exp(-dt * 7)) * w);
    }
    if (this.scene.fog) { this.scene.fog.near = 60 + rad * 10; this.scene.fog.far = 230 + rad * 40; }
    this.camera.far = Math.max(400, 300 + rad * 60);
  }

  // ------------------------------------------------------------------ the landmark and the finish
  reachLandmark(it, edible, dx, ds) {
    const r = this.run;
    if (edible) {
      this.smashLandmark(it);
      this.gulp(it); r.landmark = it.id;
      if (it.id === 'world') this.megaChad();
      else { const sight = this.level.def.lmSight; this.fx.banner(sight ? `GLUGGED ${sight}!` : `${THINGS[it.id].icon} GLUGGED THE ${THINGS[it.id].name.toUpperCase()}!`, 'combo'); sfx.win(); playSting('landmark'); haptic(60); this.fx.shake(1.2); }
      this.timeScale = 0.3;
      if (this.level.def.tour !== undefined && !this.level.def.hunt) { setTimeout(() => { if (this.run === r && this.timeScale < 1) this.timeScale = 1; }, 600); return; } // keep rolling: through the finish, then jump into the next world
      this.beginFinale(true);
    } else if (this.level.def.tour !== undefined && !this.level.def.hunt) {
      if (!it.tried) { it.tried = true; this.bump(it, dx, ds); this.fx.banner('TOO BIG! ROLL ON TO THE FINISH!', 'fail'); } // bump once, then let Chad squeeze past: never a dead end
    } else {
      this.bump(it, dx, ds);
      this.fx.banner('SO CLOSE!', 'fail');
      this.beginFinale(false);
    }
  }
  // Swallowing the whole world: the sky turns to space and Chad becomes Gluggable MEGA Chad for good.
  // The landing: Chad crashes into the landmark. It bursts into blocks, everything standing round it is bowled over,
  // then the whole lot is sucked into the ball.
  smashLandmark(it) {
    const r = this.run, L = this.level, D = this.debris || (this.debris = []), c = this.wpos(it, new THREE.Vector3()), R = it.r, fwd = L.frame(it.s).th;
    const fx = -Math.sin(fwd), fz = -Math.cos(fwd), cols = [0xffffff, 0xdfe3ea, 0xffd23f, 0xff5e7a, 0x8fd8ff, 0xb9c2cf];
    if (!this._blk) this._blk = new THREE.BoxGeometry(1, 1, 1);
    const n = 44;
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(this._blk, new THREE.MeshLambertMaterial({ color: cols[k % cols.length] })), s = R * (0.1 + Math.random() * 0.16);
      m.scale.set(s * (0.7 + Math.random()), s * (0.7 + Math.random()), s * (0.7 + Math.random()));
      const a = Math.random() * Math.PI * 2, d = Math.random() * R * 0.45, h = Math.random() * R * 1.8;
      m.position.set(c.x + Math.cos(a) * d, c.y + h, c.z + Math.sin(a) * d); L.group.add(m);
      const sp = (4 + R * 2.2) * (0.5 + Math.random());
      D.push({ m, v: new THREE.Vector3(Math.cos(a) * sp + fx * sp * 0.9, (3 + R * 1.6) * (0.4 + Math.random()), Math.sin(a) * sp + fz * sp * 0.9), w: (Math.random() - 0.5) * 16, life: 1.5, floor: c.y, home: 0.55 + Math.random() * 0.3 });
    }
    // the bystanders: skittled, then glugged with the rest
    let pins = 0;
    for (const o of L.items) {
      if (!o.alive || o.type !== 'thing' || o === it || o.landmark) continue;
      const ds = o.s - it.s, dx = o.x - it.x; if (Math.hypot(ds, dx) > R * 3 + 6) continue;
      const w = o.mesh.getWorldPosition(new THREE.Vector3()), out = this.tmp.copy(w).sub(c).setY(0); if (out.lengthSq() < 0.01) out.set(fx, 0, fz); out.normalize();
      o.alive = false; L.group.attach(o.mesh); const sp = (5 + R * 2.4) * (0.6 + Math.random() * 0.6);
      D.push({ m: o.mesh, v: new THREE.Vector3(out.x * sp + fx * sp * 0.5, (4 + R * 1.8) * (0.6 + Math.random() * 0.5), out.z * sp + fz * sp * 0.5), w: (Math.random() - 0.5) * 12, life: 1.6, floor: w.y, home: 0.7 + Math.random() * 0.3 });
      r.gulps++; r.m = r.gulps; r.ids[o.id] = (r.ids[o.id] || 0) + 1; const cat = THINGS[o.id].cat; r.cats[cat] = (r.cats[cat] || 0) + 1; pins++;
    }
    if (pins) setTimeout(() => this.run === r && this.gob && this.fx.pop(`STRIKE!  ×${pins} BOWLED OVER`, this.tmp2.copy(this.gob.position).setY(this.gob.position.y + r.rShown * 2), 'big gold'), 350);
    this.fx.burst(c.setY(c.y + R), [0xffffff, 0xffd23f, 0xff5e7a, 0x5ff6ff], 60, { speed: 10 + R * 3, size: 0.25 + R * 0.08, grav: 8, life: 1.2 });
    sfx.boom(); haptic(90); this.fx.shake(2); this.hitStop = 0.12; this.flash('#ffffff');
  }
  megaChad() {
    const r = this.run; r.mega = true;
    this.fx.banner('🌍 YOU SWALLOWED THE WORLD!', 'combo'); sfx.win(); sfx.boom(); playSting('landmark', { over: true }); haptic(120); this.fx.shake(2);
    this.flash('#ffffff');
    this.scene.background = new THREE.Color(0x070722);
    if (this.scene.fog) { this.scene.fog.color.set(0x070722); this.scene.fog.near = 1e5; this.scene.fog.far = 2e5; }
    if (!this.spaceStars) {
      const n = 900, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(4000 + Math.random() * 3000); pos.set([v.x, Math.abs(v.y) * 0.8 + 200, v.z], i * 3); }
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.spaceStars = new THREE.Points(gs, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false }));
    }
    this.spaceStars.position.copy(this.gob.position); this.level.group.add(this.spaceStars);
    this.camera.far = 20000; this.camera.updateProjectionMatrix();
    const first = !save.megaChad; save.megaChad = true; persist();
    r.megaFirst = first;
  }
  beginFinale(won) {
    const r = this.run;
    this.phase = 'finale'; r.finaleT = 0; r.won = won;
    this.chonkEl.style.display = 'none'; this.shadow.visible = false;
    setMusicIntensity(1);
    this.emit('smashStart', { power: null, total: 0, tapHint: false });
  }
  updateFinale(dt, t) {
    const r = this.run, L = this.level;
    r.finaleT += dt;
    // goal beaten: Chad rockets straight up through the clouds to the bonus island in the sky
    if (r.asc != null) {
      // hurled off the end of the street: forward and up in a great arc, through the clouds, into a whole other world
      const rad = r.rShown, gp = this.gob.position;
      if (!r.hurl) { const f = L.frame(r.s); r.hurl = { x: -Math.sin(f.th), z: -Math.cos(f.th), v: Math.max(r.base * 1.5, 30 + rad * 6), vy: 16 + rad * 9 }; }
      const h = r.hurl, k = 1 + r.asc * 1.6;
      r.asc += dt; r.roll += dt * 14;
      gp.x += h.x * h.v * k * dt; gp.z += h.z * h.v * k * dt; gp.y += h.vy * k * dt;
      for (const it of L.items) if (it.eatT > 0) this.swallowAnim(it, dt);
      animateHero(this.gob, dt, t, { speed: 30, roll: r.roll, air: true }); setHeroSize(this.gob, rad);
      // the camera chases from behind and below, so the sky fills the screen
      this.tmp.set(gp.x - h.x * (9 + rad * 6), gp.y - rad * 0.4 - 1, gp.z - h.z * (9 + rad * 6));
      this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 7)); this.camLook.lerp(this.tmp2.set(gp.x + h.x * rad * 3, gp.y + rad * 2.5, gp.z + h.z * rad * 3), 1 - Math.exp(-dt * 9));
      this.chonkEl.style.display = 'none'; this.shadow.visible = false; this.fovKick = 1;
      this.fx.burst(this.tmp2.copy(gp).setY(gp.y - rad * 0.5), [0xffffff, 0xffd23f, 0x9ff3ff, 0xff6fc3], 4, { speed: 2 + rad * 2, size: 0.15 + rad * 0.1, grav: 6, life: 0.6 });
      if (r.asc > 1.9 && !r.hurlF) { r.hurlF = true; this.flash('#ffffff'); }
      if (r.asc > 2.05) { if (r.toNext) { if (!r.nextGone) { r.nextGone = true; this.finishRun(); } } else this.startRoam(); }
      return;
    }
    r.v = lerp(r.v, 0, 1 - Math.exp(-dt * 4)); r.s = Math.min(r.s + r.v * dt, L.end - 60); r.roll += r.v * dt / r.rShown; // never rolls off the end
    r.rShown = lerp(r.rShown, r.r, 1 - Math.exp(-dt * 6));
    for (const it of L.items) if (it.eatT > 0) this.swallowAnim(it, dt);
    this.updateDebris(dt);
    const p = L.at(r.s), ty = (this.groundAt(r.s, r.px) ?? p.y) + r.rShown; r.y = r.y > ty ? Math.max(ty, r.y - dt * (14 + r.rShown * 5)) : ty; // settles down if the jump ended in the air
    animateHero(this.gob, dt, t, { speed: r.v, roll: r.roll, cheer: r.won || r.finaleT > 0.8 });
    this.placeGob(dt);
    // the camera swings round to the front of the orb
    const rad = r.rShown, a = Math.min(1, r.finaleT / 1.6) * Math.PI * 0.85, dist = 6 + rad * 4.5;
    const f = L.frame(r.s), gp = this.gob.position;
    this.tmp.set(gp.x + Math.sin(f.th + a) * dist * 0.2 - Math.sin(f.th) * 0, gp.y + rad * 1.2 + 2.5, gp.z);
    const ox = -Math.sin(f.th), oz = -Math.cos(f.th); // forward
    const ca = Math.cos(a), sa = Math.sin(a);
    this.tmp.set(gp.x - (ox * ca - oz * sa) * dist, gp.y + rad * 1.3 + 2.5, gp.z - (oz * ca + ox * sa) * dist);
    this.camPos.lerp(this.tmp, 1 - Math.exp(-dt * 4));
    this.camLook.lerp(this.tmp2.copy(gp).setY(gp.y + rad * 0.6), 1 - Math.exp(-dt * 6));
    if (r.mega && !r.megaShown && r.finaleT > 1.1) { r.megaShown = true; this.fx.banner('👑 GLUGGABLE MEGA CHAD! 👑', 'combo'); sfx.secret(); haptic(80); }
    if (r.finaleT > 0.35 && this.phase === 'finale' && r.won && L.def.rollIn && !r.nextGone) { r.nextGone = true; this.fx.banner(L.def.rollIn, 'combo'); sfx.boost(); setTimeout(() => this.finishRun(), 1400); }
    else if (r.finaleT > 0.35 && this.phase === 'finale' && r.won && L.def.tour !== undefined && !L.def.hunt && !r.nextGone) { r.nextGone = true; this.fx.banner('🏁 STAGE CLEAR! 🏁', 'combo'); sfx.win(); haptic(60); // Chad rolls to a stop on the plaza past the line and celebrates: no flying off the end
      this.fx.burst(this.gob.position, [0xff3e6e, 0xffd23f, 0x39c5ff, 0x8fe03a, 0xffffff], 90, { speed: 9 + r.rShown * 2, size: 0.25 + r.rShown * 0.05, grav: 9, life: 1.6 }); setTimeout(() => { if (this.run === r && this.phase === 'finale') this.finishRun(); }, 1900); }
    // (no launch off the end any more: every level just stops after the finish line)
    if (r.finaleT > (r.mega ? 3.4 : 2.1) && this.phase === 'finale') { if (r.won) this.fx.burst(gp, [0xff3e6e, 0xffd23f, 0x39c5ff, 0x8fe03a, 0xffffff], 70, { speed: 8 + rad * 2, size: 0.2 + rad * 0.05, grav: 9, life: 1.4 }); this.finishRun(); }
  }
  // Bonus round: finish big enough (goal size + landmark) and the level carries on: a super-high jump onto a ring road
  // of bigger things, keeping your size, for 30 seconds.
  bonusEarned() {
    const r = this.run, def = this.level.def;
    return r.won && !r.bonus && !r.mega && !def.free && !def.bonus && def.tour === undefined && !this.customDef && // city stages never detour to a circle stage: those are planned stages of their own
       (r.landmark || r.r * 2 >= (def.goal || 0));
  }
  startBonus() {
    const k = this.run, od = this.level.def, total = this.level.totalThings, task = this.task;
    let T = 0; for (let i = 0; i < TIER_R.length; i++) if (TIER_R[i] <= k.r) T = i;
    // the bonus street belongs to this level: at most one size class above its biggest district, so early levels stay early
    if (!od.mega) T = Math.min(T, Math.max(...this.level.tierLog.map((x) => x[1])));
    const z = (n) => 'zone:' + Math.min(6, T + n), big = ['mascot', 'elephant', 'bus', 'house', 'shop', 'apartment', 'tower', 'mountain'][Math.min(7, T)];
    // mini games, taking turns: each its own street and its own goal, counted live in the goal pill
    const loc = (od.local || []).filter((id) => THINGS[id] && (THINGS[id].cat === 'person' || THINGS[id].cat === 'critter'));
    const huge = ['house', 'shop', 'apartment', 'tower', 'castle', 'mountain', 'mountain'][Math.min(6, T)], fat = ['car', 'bus', 'house', 'apartment', 'tower', 'tower', 'mountain'][Math.min(6, T)];
    const catOf = ['critter', 'person', 'vehicle', 'vehicle', 'building', 'building', 'building'][Math.min(6, T)], CATW = { critter: 'ANIMALS', person: 'PEOPLE', vehicle: 'CARS', building: 'BUILDINGS' };
    const games = [
      { name: 'GLUG RUSH', goal: { kind: 'gulps', need: 60, label: 'Glug 60 things' }, chunks: [z(0), 'turn:L60', z(0), 'crowd:' + big, 'turn:L60', z(1), 'turn:L60', z(1), 'crowd:' + big, 'turn:L60', z(1), 'turn:L50', z(1), 'landmark:' + big] },
      { name: 'GEM FRENZY', goal: { kind: 'gems', need: 60, label: 'Grab 60 crystals' }, chunks: [z(0), 'gemrush', 'turn:L60', 'gemrush', 'turn:R60', 'gemrush', 'turn:L60', 'gemrush', 'landmark:' + big] },
      loc.length ? { name: 'CITY PARADE', goal: { kind: 'ids', ids: loc, need: 15, label: `Glug 15 ${THINGS[loc[0]].icon}${loc[1] ? THINGS[loc[1]].icon : ''}` }, chunks: [z(0), 'crowd:' + loc[0], 'turn:L60', z(0), 'crowd:' + loc[loc.length - 1], 'turn:R60', z(1), 'crowd:' + loc[0], 'turn:L60', z(1), 'crowd:' + big, 'landmark:' + big] } : null,
      { name: 'JUMP JAM', goal: { kind: 'air', need: 6, label: '6 seconds in the air' }, chunks: [z(0), 'ramp', z(0), 'ramp', 'skyway', 'ramp', z(1), 'ramp', z(1), 'landmark:' + big] },
      { name: 'DODGE DASH', rule: 'dodge', goal: { kind: 'finish', need: 1, label: 'Reach the end! Bumps cost 4s' }, chunks: [z(0), 'crowd:' + huge, 'turn:L60', 'crowd:' + huge, z(0), 'turn:R60', 'crowd:' + huge, 'sbend', 'crowd:' + huge, 'landmark:' + big] },
      { name: 'GOLD HUNT', goal: { kind: 'gold', need: 6, label: 'Find 6 gold crystals' }, chunks: [z(0), 'goldhunt', 'turn:L60', 'goldhunt', 'turn:R60', 'goldhunt', 'turn:L60', 'goldhunt', 'landmark:' + big] },
      { name: 'BOOST BLITZ', T: 22, goal: { kind: 'finish', need: 1, label: 'Beat the clock!' }, chunks: [z(0), 'slide', z(0), 'boost', 'turn:L60', 'slide', z(1), 'boost', 'turn:R60', 'slide', 'landmark:' + big] },
      { name: `ONLY ${CATW[catOf]}!`, goal: { kind: 'cat', cat: catOf, need: 20, label: `Glug 20 ${CATW[catOf].toLowerCase()}` }, chunks: [z(0), 'crowd:' + fat, 'turn:L60', z(0), catOf === 'vehicle' ? 'traffic:3' : 'crowd:' + fat, 'turn:R60', z(1), 'crowd:' + fat, 'turn:L60', z(1), 'landmark:' + big] },
    ].filter(Boolean);
    const game = games[(k.index * 3 + (save.bonusN = (save.bonusN || 0) + 1)) % games.length];
    const def = { world: od.world, name: 'BONUS: ' + game.name, bonus: true, start: k.r, goal: od.goal, local: od.local, chunks: game.chunks };
    this.startLevel(k.index, k.attempt, def);
    this.customDef = null; // retry replays the real level, not the bonus
    const r = this.run;
    for (const f of ['r0', 'vol', 'r', 'rShown', 'gulps', 'gems', 'gemN', 'counts', 'eaten', 'ids', 'cats', 'finds', 'biggest', 'biggestR', 'landmark', 'keys', 'bonks', 'falls', 'perfect', 'time', 'tricks', 'combo', 'boxes', 'boxCoins']) r[f] = k[f];
    r.bonus = { T: (game.T || 30) + (this.pw.bonus || 0), def: od, total, said: 99, name: game.name, goal: { ...game.goal, have: 0, done: false }, rule: game.rule, n: 0, r0: k.r }; this.task = task; this.taskSig = '';
    r.base = this.speedFor(r.r); r.edible = new Set(); for (const id of THING_IDS) if (canEat(THINGS[id].r, r.r)) r.edible.add(id);
    setHeroSize(this.gob, r.r); for (const id of Object.keys(r.ids).slice(-40)) addSwallowed(this.gob, id);
    r.s = 2; r.px = this.level.at(2).cx; r.v = r.base * 1.3; r.grounded = false; r.vy = 0; r.invuln = 3;
    r.y = (this.groundAt(2, r.px) ?? 0) + r.r + 20 + Math.min(r.r * 3, 60); // drops in from a super-high jump
    this.phase = 'roll'; this.gob.visible = true; this.shadow.visible = true; this.preview = 99;
    const gp = this.gob.position; this.placeGob(0); this.camPos.set(gp.x, gp.y + r.r * 2 + 4, gp.z + 12 + r.r * 6); this.camLook.copy(gp);
    this.fx.banner(`⭐ ${game.name}! ${r.bonus.T} SECONDS! ⭐`, 'combo'); setTimeout(() => this.run === r && this.fx.banner(game.goal.label.toUpperCase(), 'combo'), 1400); sfx.secret(); sfx.boost(); haptic(80); this.fovKick = 1;
    this.pushHud(true);
  }
  // The bonus stage: a free-roam island in the sky. No road, roll anywhere, glug small things to grow into the big ones.
  startRoam() {
    const r = this.run, od = this.level.def, U = r.r;
    const ok = (id) => THINGS[id] && !THINGS[id].sky, loc = (od.local || []).filter((id) => ok(id) && (THINGS[id].cat === 'person' || THINGS[id].cat === 'critter'));
    const CATW = { critter: 'ANIMALS', person: 'PEOPLE', vehicle: 'CARS' }, catOf = ['critter', 'person', 'vehicle'][(save.bonusN || 0) % 3];
    const near = THING_IDS.filter((id) => ok(id) && THINGS[id].cat === catOf && THINGS[id].tier < 7).sort((a, b) => Math.abs(Math.log(THINGS[a].r / (U * 0.4))) - Math.abs(Math.log(THINGS[b].r / (U * 0.4)))).slice(0, 3);
    const games = [
      { name: 'SKY ISLAND', goal: { kind: 'size', need: 100, to: U * 1.5, label: `Grow to ${sizeLabel(U * 1.5)}` } },
      { name: 'GLUG RUSH', goal: { kind: 'gulps', need: 35, label: 'Glug 35 things' } },
      loc.length ? { name: 'CITY PARADE', force: loc.slice(0, 3), goal: { kind: 'ids', ids: loc, need: 10, label: `Glug 10 ${THINGS[loc[0]].icon}${loc[1] ? THINGS[loc[1]].icon : ''}` } } : null,
      { name: `ONLY ${CATW[catOf]}!`, force: near, goal: { kind: 'cat', cat: catOf, need: 15, label: `Glug 15 ${CATW[catOf].toLowerCase()}` } },
    ].filter(Boolean);
    const game = games[(save.bonusN = (save.bonusN || 0) + 1) % games.length]; persist();
    const total = this.level.totalThings;
    this.level.group.visible = false; if (this.spaceStars) this.spaceStars.removeFromParent();
    for (const it of this.level.items) it.eatT = 0;
    this.roam = new Roam(this, { U, local: od.local || [], ground: (this.level.world && this.level.world.ground2) || 0x7ccf5a, force: game.force || [], seed: r.index * 7 + save.bonusN });
    r.bonus = { T: 60 + (this.pw.bonus || 0), def: od, total, said: 99, name: game.name, goal: { ...game.goal, have: 0, done: false }, n: 0, r0: U, roam: true, cap: 3.3 };
    this.level.totalThings = this.roam.total; this.taskSig = '';
    r.asc = null; r.fly = null; r.v = 0; r.vy = 0; r.steer = 0; r.grounded = false; r.y = U * 9 + 14; r.invuln = 0; r.boostT = 0; r.squash = 0; r.finished = false;
    this.phase = 'roam'; this.timeScale = 1; this.chonkEl.style.display = 'block';
    this.camPos.set(0, r.y + U * 4 + 6, U * 9 + 14); this.camLook.set(0, r.y, 0);
    playSong('awesome_rush'); setMusicIntensity(1);
    this.fx.banner(`⭐ ${game.name}! ${r.bonus.T} SECONDS! ⭐`, 'combo'); setTimeout(() => this.run === r && this.fx.banner('ROLL ANYWHERE!  ' + game.goal.label.toUpperCase(), 'combo'), 1500); setTimeout(() => this.run === r && this.phase === 'roam' && this.fx.banner('DRAG DOWN TO BACK UP', 'combo'), 3400);
    this.emit('roam', { name: game.name });
    this.pushHud(true); this.pushTask();
  }
  finishRun() {
    const r = this.run, L = this.level, def = (r.bonus && r.bonus.def) || L.def, tk = this.task;
    this.phase = 'result';
    const dia = r.r * 2, goal = def.goal || 0;
    const all3 = !tk || tk.done || (r.bonus && r.bonus.hunt), stars = r.landmark && dia >= goal ? (all3 ? 3 : 2) : dia >= goal || r.landmark ? 2 : 1; /* the third star is for doing the stage's mission too: rolling straight on is not enough */
    const clean = !r.bonks && !r.falls;
    const rows = [{ label: 'Finished', value: '🏁', coins: 20 }];
    const add = (label, value, c) => { if (c > 0) rows.push({ label, value: `${value}`, coins: c }); };
    if (r.bonus && !r.bonus.free) { const g = r.bonus.goal; add(r.bonus.name.charAt(0) + r.bonus.name.slice(1).toLowerCase(), `${Math.floor(g.have)}/${g.need}${g.done ? ' ✔' : ''}`, 20 + (g.done ? 60 : Math.round(40 * g.have / g.need))); }
    add('Things glugged', `×${r.gulps}`, Math.round(r.gulps * 0.6));
    rows.push({ label: 'You grew', value: `${sizeLabel(r.r0 || r.r)} → ${sizeLabel(r.r)} (×${Math.max(1, Math.round(r.r / (r.r0 || r.r)))})`, coins: 0 });
    add('Final size', sizeLabel(r.r), Math.min(600, Math.round(dia * 4))); /* a world-sized Chad is not worth millions */
    if (r.biggest) add('Biggest glug', `${THINGS[r.biggest].icon} ${THINGS[r.biggest].name}`, 5);
    add('Goal size', `${goal} m ✔`, goal && dia >= goal ? 20 : 0);
    if (r.landmark) add('Landmark', `${THINGS[r.landmark].icon} glugged!`, 30);
    if (r.mega) add('Swallowed the World', '🌍 MEGA CHAD', 100);
    add('Gems', `💎 ${r.gems}${r.allGems ? ' (all!)' : ''}`, Math.round(r.gems * 0.5) + (r.allGems ? 25 : 0));
    add('New in the Glugpedia', `×${r.finds.length}`, r.finds.length * 5);
    add('Mystery boxes', `🎁 ×${r.boxes || 0}`, r.boxCoins || 0);
    add('Bullseye launch', '🎯', r.perfect ? 10 : 0);
    if (tk && !tk.done && !r.bonus) rows.push({ label: `Missed: ${tk.label}`, value: `${tk.have}/${tk.need}`, coins: 0 }); else add('Mission', '✔', tk && tk.done ? 25 : 0);
    add('No bonks, no falls', '👑', clean ? 15 : 0);
    if (goal && dia > goal) { const m = Math.min(15, 1 + Math.floor((dia / goal - 1) * 2)); if (m > 1) add('Size bonus', `📏 ×${m}`, 20 * (m - 1)); }
    if (!L.def.hunt && !L.def.free && !L.def.bonus) { const bt = save.bestT || (save.bestT = {}), old = bt[r.index]; if (!old || r.time < old) { bt[r.index] = Math.round(r.time * 10) / 10; if (old) add('New best time!', `⏱ ${r.time.toFixed(1)}s`, 30); } }
    if (this.pw.coins) add('Ball power', `+${Math.round((this.pw.coins - 1) * 100)}%`, Math.round(rows.reduce((n, x) => n + x.coins, 0) * (this.pw.coins - 1)));
    { let md = 0; for (const k in save.medals || {}) { let m = save.medals[k]; while (m) { md += m & 1; m >>= 1; } } if (md) add('Medal multiplier', `🏅 ${md} · ×${(1 + Math.min(200, md) / 100).toFixed(2)}`, Math.round(rows.reduce((n, x) => n + x.coins, 0) * Math.min(200, md) / 100)); }
    const coins = rows.reduce((n, x) => n + x.coins, 0);
    const top = Object.entries(r.cats).sort((a, b) => b[1] - a[1])[0];
    const title = r.mega ? 'Gluggable MEGA Chad' : `The ${dia < 10 ? dia.toFixed(1) : Math.round(dia)}-Metre ${CAT_TITLE[top ? top[0] : 'snack']}`;
    save.gulpTotal = (save.gulpTotal || 0) + r.gulps; persist();
    if (save.gulpTotal >= 500) this.emit('secret', 'gulp500');
    if (THING_IDS.every((id) => (save.gulpedia || {})[id])) this.emit('secret', 'all');
    setMusicIntensity(0);
    playSting(stars === 3 ? 'win3' : stars === 2 ? 'win2' : 'win1'); // a landmark sting already playing is left to finish
    this.emit('result', { index: r.index, stars, out: r.gulps, total: L.totalThings + (r.bonus ? r.bonus.total : 0), m: sizeLabel(r.r), coins, keys: r.keys, eaten: { plain: 0, spicy: 0, sweet: 0, frosty: 0 }, power: null,
      name: title, golden: null, perfect: r.perfect, clean, attempt: r.attempt, rows, tricks: 0, walls: 0, pins: 0, time: r.time, par: 0, fast: false, falls: r.falls, escaped: false,
      mission: !!(tk && tk.done), feast: false, gauntlet: 0, rank: this.rankFor(r, stars), air: { loops: r.loops || 0, rails: r.rails || 0, tricks: (r.tricks || 0) + (r.homeN || 0), escapes: r.escapes || 0, lost: !!r.lost, big: r.biggest, bigN: r.biggest ? Math.max(1, Math.round(r.r / THINGS[r.biggest].r)) : 0, street: !L.def.hunt && !L.def.free && !L.def.bonus }, city: { gems: r.gems, bonusDone: !!(r.bonus && r.bonus.goal.done), mega: !!r.mega, size: dia, goal, landmark: r.landmark, landmarkId: L.landmark && L.landmark.id, finds: r.finds, gulps: r.gulps, cats: r.cats, ids: r.ids } });
  }

  // ------------------------------------------------------------------ frame
  update(rawDt, force) {
    if (this.paused && !force) return;
    if (!(rawDt > 0)) rawDt = 0; // a long load can hand the first frame a clock that runs backwards
    this.timeScale = Math.max(0.05, Math.min(1, this.timeScale + rawDt * 2.2));
    const dt = rawDt * this.timeScale;
    const frozen = this.hitStop > 0 && this.mode === 'run'; if (this.hitStop > 0) this.hitStop -= rawDt; // hitstop: the run pauses for a blink
    this.time += dt; const t = this.time;
    if (this.mode === 'stage') {
      const sg = this.stageGob, st = this.stage.userData;
      if (sg) {
        st.squish = Math.max(0, (st.squish || 0) - dt * 2.5); st.roll = (st.roll || 0) + dt * 0.8;
        animateHero(sg, dt, t, { speed: 3, roll: st.roll, cheer: st.squish > 0.2 });
        sg.position.y = 0.62 + Math.abs(Math.sin(t * 2.2)) * 0.06;
        sg.rotation.y = Math.PI + Math.sin(t * 0.6) * 0.4; // the model faces down the road (-z); on the home screen Chad faces the player
      }
      this.emit('stageFrame', { dt, t });
    } else if (this.mode === 'custom') {
      if (this.custom) this.custom.update(dt, t);
    } else if (this.level && !frozen) {
      const sp = this.level.spoon;
      if (this.spoonKick > 0) { this.spoonKick = Math.max(0, this.spoonKick - dt * 4); sp.arm.rotation.x = lerp(-1.0, 0, 1 - this.spoonKick); if (sp.update) sp.update(); }
      if (this.phase === 'aim') { for (const g of this.ghost) g.visible = !!this.lastShot && this.run.attempt > 0 && !this.aim.active; this.updateAim(dt, t); }
      else if (this.phase === 'flight') this.updateFlight(dt, t);
      else if (this.phase === 'roll') this.updateRoll(dt, t);
      else if (this.phase === 'finale') this.updateFinale(dt, t);
      else if (this.phase === 'roam' && this.roam) { if (this.airCls) { this.airCls = false; document.body.classList.remove('air'); } this.roam.update(dt, t); }
      else if (this.phase === 'fail') {
        this.failT += dt; const r = this.run;
        if (this.failKind === 'fall' || this.failKind === 'gap') { r.vy -= G_ROLL * dt; r.y += r.vy * dt; r.s += r.v * 0.5 * dt; this.level.toWorld(r.px, r.y, r.s, this.gob.position); r.roll += dt * 6; animateHero(this.gob, dt, t, { air: true, roll: r.roll }); }
        if (this.respawning && this.failT > 0.7) this.respawn(); else if (this.failT > 1.05) this.restart();
      } else if (this.phase === 'result') animateHero(this.gob, dt, t, { cheer: true, roll: this.run.roll });
      if (this.phase === 'aim' || this.phase === 'flight') for (const it of this.level.items) { if (it.spin && it.alive) it.mesh.rotation.y += dt * 2.2; if (it.live && it.alive && it.s < 40) animateThing(it.mesh, dt, t, false); }
    }
    if (save.settings.calm) { this.fx.shakeAmt = 0; this.fovKick = 0; } // Reduce motion: no shake, no lens lunge
    if (!force && (this.phase === 'roll' || this.phase === 'roam' || this.phase === 'flight')) tlFrame(rawDt, this.lowGfx);
    if (this.phase === 'roll' && !this.lowGfx && !force) { const P = this._perf || (this._perf = { t: 0, n: 0 }); P.t += rawDt; P.n++; // a phone that struggles: drop the grass cover and shadows, keep the game smooth
      if (P.t > 4) { if (P.t / P.n > 0.021) { this.lowGfx = true; this.sun.castShadow = false; this.level.group.traverse((o) => { if (o.userData.cover) o.visible = false; }); } else this._perf = { t: -1e9, n: 1 }; } }
    if (this.lowGfx && this.level && !this.level._lowDone) { this.level._lowDone = true; this.level.group.traverse((o) => { if (o.userData.cover) o.visible = false; }); }
    { const gp = this.gob && this.gob.position, C = this.fx.carry; // the bits fly along with the ball
      if (gp && this.run && this.phase === 'roll' && rawDt > 0 && this._gp) { C.copy(gp).sub(this._gp).multiplyScalar(1 / rawDt).clampLength(0, Math.abs(this.run.v) * 1.3); C.y *= 0.3; } else C.set(0, 0, 0);
      if (gp) (this._gp || (this._gp = gp.clone())).copy(gp); }
    this.fx.update(rawDt);
    this.camera.position.copy(this.camPos).add(this.fx.offset);
    if (this.gob && this.run && this.sun.castShadow) this.followSun(this.run.rShown || 1);
    if (this.skyline) { const L = this.level; this.skyline.position.set(this.camera.position.x, this.roam && this.roam.endless ? this.camera.position.y + 15 : (this.run && L ? L.at(this.run.s).b : 0) + 45, this.camera.position.z); }
    this.camera.lookAt(this.camLook);
    { const on = this.fast && this.mode === 'run' && (this.phase === 'roll' || this.phase === 'roam'); this.fastFov = lerp(this.fastFov || 0, on ? 1 : 0, 1 - Math.exp(-rawDt * 6)); // HOLD: the view stretches wide, so the speed is felt
      if (on && this.run && Math.random() < 0.6) this.fx.burst(this.gob.position, [0xffffff, 0x9ff3ff, 0xffd23f], 2, { speed: 10, size: 0.12 + this.run.rShown * 0.05, grav: 0, up: 0, spread: 0.12, life: 0.35 }); }
    if (this.fovKick > 0 || this.fastFov > 0.01 || this.camera.fov !== 70) { this.fovKick = Math.max(0, (this.fovKick || 0) - rawDt * 2.2); this.camera.fov = 70 + Math.sin(this.fovKick * Math.PI) * 9 + this.fastFov * 14; this.camera.updateProjectionMatrix(); }
    // like tilting a marble board: the view leans into the steer
    const lean = this.mode === 'run' && this.run && this.phase === 'roll' ? this.run.lean || 0 : 0;
    if (this.camera.far !== this._far) { this._far = this.camera.far; this.camera.updateProjectionMatrix(); }
  }
}
