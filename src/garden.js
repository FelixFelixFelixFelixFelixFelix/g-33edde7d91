// The Glug Garden: Chad's home between levels. Hatch little Gluglets, feed them to raise four skills,
// watch them change shape as they grow, pet them, and enter them in sprint races for coins.
// Nothing here ever decays or needs checking on a timer: every visit only ever makes things better.
import * as THREE from '../vendor/three.module.min.js';
import { save, persist } from './save.js';
import { sfx, haptic } from './audio.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/SkeletonUtils.js';
import { makeThing, makeHero, setHeroSize, animateHero } from './city-models.js';
import { BALLS } from './data.js';

// ---- the real 3D Clanker: an animated robot model (CC0, see CREDITS_ASSETS.md), painted in each Clanker's colour,
// with its antenna, sprout, rank star and kind gear fixed to its own head and chest so they move with every animation
let ROBOT = null, robotP = null;
export function loadClanker() { return robotP || (robotP = new GLTFLoader().loadAsync(new URL('../models/clanker/clanker.glb', import.meta.url).href).then((gl) => { gl.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(gl.scene); gl.h = b.max.y - b.min.y || 4.6; ROBOT = gl; return gl; }).catch(() => null)); }
const ONCE = new Set(['Jump', 'Wave', 'Yes', 'No', 'ThumbsUp', 'Punch', 'Death', 'WalkJump']);
function boneOf(m, name) { let b = null; m.traverse((o) => { if (!b && o.isBone && o.name === name) b = o; }); return b; }
// fix a group to a bone so it rides along with the animation; the group is built in plain upright Clanker units
function pin(bone, grp, worldPos) { bone.updateMatrixWorld(true); const q = bone.getWorldQuaternion(new THREE.Quaternion()), sc = bone.getWorldScale(new THREE.Vector3()), par = grp.parent;
  grp.quaternion.copy(q.invert()); grp.scale.setScalar(1 / sc.x); grp.position.copy(bone.worldToLocal(worldPos.clone())); bone.add(grp); return par; }
function makeRobot(p) {
  const root = new THREE.Group(), m = SkeletonUtils.clone(ROBOT.scene), col = HUES[p.hue % HUES.length], kind = p.kind || 'sprout';
  const steel = kind === 'storm' ? 0x8a6a4a : kind === 'ember' ? 0xffc08a : 0xe6ebf2;
  { const want = 'cat_' + CATS[catOf(p)], drop = []; m.traverse((o) => { if (o.name && o.name.startsWith('cat_') && o.name !== want && !o.name.startsWith(want + '_')) drop.push(o); }); for (const o of drop) o.removeFromParent(); }
  m.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; const one = (mt) => { const c = mt.clone(); if (mt.name === 'Main') c.color.setHex(col); else if (mt.name === 'Grey') c.color.setHex(steel); c.metalness = 0.15; c.roughness = 0.55; if (c.emissive && mt.name === 'Main') c.emissive.setHex(col).multiplyScalar(0.18); if (c.emissive && mt.name.startsWith('c_')) { c.metalness = 0; c.roughness = 0.8; c.emissive.copy(c.color).multiplyScalar(0.34); } /* our cats: flat bright colours */ return c; };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  const own = !!boneOf(m, 'HeadTop'), k = 2.4 / ROBOT.h * (own ? 1.05 : 1); m.scale.multiplyScalar(k);  root.add(m); root.updateMatrixWorld(true);
  // head gear: antenna with a glowing tip, the sprout it grew from, a heart sprout with Heart, a propeller for cloud kind
  const head = boneOf(m, 'Head'), torso = boneOf(m, 'Torso') || boneOf(m, 'Abdomen');
  if (head) { let top = 2.4; m.traverse((o) => { if (o.isMesh && o.name === 'Head') { const b = new THREE.Box3().setFromObject(o); top = b.max.y; } });
    const g = new THREE.Group(), mat = (c, basic) => basic ? new THREE.MeshBasicMaterial({ color: c }) : lam(c), box = (c, w, h, d, x, y, z, rz = 0, basic = false) => { const b = new THREE.Mesh(G.box, mat(c, basic)); b.scale.set(w, h, d); b.position.set(x, y, z); b.rotation.z = rz; g.add(b); return b; };
    if (!own) { box(0xb8c2d4, 0.05, 0.42, 0.05, -0.18, 0.2, 0); box(kind === 'storm' ? 0xffe14a : kind === 'ember' ? 0xff6a2a : 0x5ff6ff, 0.16, 0.16, 0.16, -0.18, 0.45, 0, 0.6, true);
    box(0x3f9a3a, 0.05, 0.2, 0.05, 0.14, 0.08, 0); box(0x58c84a, 0.28, 0.05, 0.14, 0.02, 0.2, 0, 0.5); box(0x7ee06a, 0.24, 0.05, 0.13, 0.26, 0.22, 0, -0.4); } /* our own Clankers have their antenna built in, and no sprout */
    if (p.heart > 0) { const hs = 0.12 + p.heart * 0.008; box(0xff5d8f, hs, hs, 0.08, 0.14, 0.38, 0, Math.PI / 4, true); }
    if (kind === 'cloud') { box(0xffffff, 1.1, 0.06, 0.16, 0, 0.62, 0, 0); box(0xffffff, 0.16, 0.06, 1.1, 0, 0.62, 0); box(0xb8c2d4, 0.06, 0.3, 0.06, 0, 0.48, 0); g.userData.prop = true; }
    const hp = new THREE.Vector3(); head.getWorldPosition(hp); hp.y = top - 0.04; { const ht = boneOf(m, 'HeadTop'); if (ht) { ht.getWorldPosition(hp); hp.y -= 0.02; } } pin(head, g, hp); root.userData.gear = g; }
  if (torso) { const st = new THREE.Group(), c = RANK_COL[rankOf(p)]; for (const rz of [0, Math.PI / 4]) { const b = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: c })); b.scale.set(0.2, 0.2, 0.04); b.rotation.z = rz; st.add(b); }
    const tp = new THREE.Vector3(); torso.getWorldPosition(tp); if (own) { tp.z += 0.53 * k; tp.y += 0.30 * k; } else { tp.z += 0.42; tp.y += 0.1; } pin(torso, st, tp); root.userData.star = st; }
  const mixer = new THREE.AnimationMixer(m), acts = {};
  for (const c of ROBOT.animations) { const a = mixer.clipAction(c); if (ONCE.has(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } acts[c.name] = a; }
  let cur = null; const ud = root.userData;
  ud.robot = true; ud.mixer = mixer; ud.base = 'Idle';
  ud.play = (n, fade = 0.2) => { const a = acts[n]; if (!a) return; if (cur === a && !ONCE.has(n)) return; a.reset(); a.setEffectiveTimeScale(n === 'Walking' ? 1.4 : 1); a.play(); if (cur && cur !== a) a.crossFadeFrom(cur, fade, false); cur = a; };
  ud.loop = (n) => { ud.base = n; if (!cur || !ONCE.has(cur.getClip().name) || !cur.isRunning()) ud.play(n); }; // a looping move, unless a one-off move is still playing
  mixer.addEventListener('finished', (e) => { if (e.action.getClip().name !== 'Death') ud.play(ud.base, 0.3); });
  ud.play('Idle'); mixer.update(Math.random() * 3);
  root.scale.setScalar(0.85 + petTotal(p) * 0.008); return root;
}
const anim = (m, n) => m && m.userData.play && m.userData.play(n), base = (m, n) => m && m.userData.loop && m.userData.loop(n);

export const SKILLS = [
  { id: 'zoom', name: 'Zoom', icon: '💨', food: '🌶️', hint: 'top speed in a race' },
  { id: 'hop', name: 'Hop', icon: '🦘', food: '🍄', hint: 'clears hurdles without slowing' },
  { id: 'chomp', name: 'Chomp', icon: '😋', food: '🍩', hint: 'stamina for the last stretch' },
  { id: 'heart', name: 'Heart', icon: '💖', food: '🍓', hint: 'more cheers to spend' },
];
export const MAX_SKILL = 20, MAX_PETS = 8, EGG_COST = 400;
/* seeds: bought at the Clanker Store (or found past a loop out in the levels), planted in a plot, and plucked once they have grown.
   odds = the chance, out of 100, of each rank from E up to S for the Clanker that sprouts */
export const SEEDS = [
  { id: 'sprout', name: 'Sprout Seed', icon: '🌱', coins: 300, odds: [10, 28, 34, 20, 7, 1], hint: 'Any rank, often C or B' },
  { id: 'silver', name: 'Silver Seed', icon: '🌿', tokens: 5, odds: [0, 8, 38, 34, 16, 4], hint: 'Mostly C or B, sometimes A or S' },
  { id: 'gold', name: 'Golden Seed', icon: '🌟', tokens: 15, odds: [0, 0, 8, 40, 36, 16], hint: 'Mostly B or A, good chance of an S' },
];
export const PLOTS = 4, GROW_MS = 6 * 3600e3, FIRST_GROW_MS = 90e3; /* the very first seed grows in a minute and a half, so the idea is clear; after that a seed takes six hours */
const PLOT_X = (i) => -4.5 + i * 3, PLOT_Z = -14, STORE_X = 12, STORE_Z = -17.5;
/* the eleven Clanker types: robot cats, cousins of the studio's Loaf and Bean cats (models/clanker/clanker.glb holds one mesh per type) */
export const CATS = ['siamese', 'calico', 'black', 'white', 'blue', 'apple', 'watermelon', 'punk', 'confetti', 'rainbow', 'dragon'];
function catOf(p) { if (Number.isInteger(p.cat)) return p.cat % CATS.length; const i = (save.garden && save.garden.pets || []).indexOf(p); return (i >= 0 ? i : (p.hue || 0) + 4) % CATS.length; }
const NAMES = ['Loaf', 'Bloop', 'Mochi', 'Pip', 'Wobble', 'Nugget', 'Zuzu', 'Tato', 'Fizz', 'Bean', 'Dumple', 'Skoot', 'Plim'];
const HUES = [0x7fe0ff, 0xffa3d1, 0xffe066, 0xa6f08a, 0xc9a7ff, 0xffb37a];
const TAU = Math.PI * 2;

export function gardenState() {
  if (!save.garden || !Array.isArray(save.garden.pets)) save.garden = { pets: [], wins: 0, races: 0 };
  if (!save.garden.pets.length && save.gardenOpen) { const p = newPet(0), ri = Math.random() < 0.5 ? 2 : 3; grant(p, RANK_AT[ri] + Math.floor(Math.random() * 5)); p.born = RANKS[ri]; save.garden.pets.push(p); save.garden.starterUp = 1; } /* the first Clanker is a good one: C or B rank */
  if (save.garden.pets.length && !save.garden.starterUp) { save.garden.starterUp = 1; const p0 = save.garden.pets[0]; if (petTotal(p0) < RANK_AT[2]) grant(p0, RANK_AT[2] + Math.floor(Math.random() * 5) - petTotal(p0)); } /* older saves: the first Clanker is lifted to C rank once */
  if (!save.garden.lift130) { save.garden.lift130 = 1; const to = [3, 2, 4, 3, 2, 4, 3, 2]; save.garden.pets.forEach((p, i) => { const min = RANK_AT[to[i % 8]] + i % 3; if ((p.born === 'D' || p.born === 'E') && petTotal(p) < min) { grant(p, min - petTotal(p)); p.born = RANKS[to[i % 8]]; } }); } /* older saves: seeds used to give D after D, so those Clankers are lifted once to a mix of C, B and A */
  const g = save.garden; if (!g.seeds) g.seeds = { sprout: 0, silver: 0, gold: 0 }; if (!Array.isArray(g.plots)) g.plots = Array(PLOTS).fill(null);
  if (g.eggs > 0) { g.seeds.sprout += g.eggs; g.eggs = 0; } /* seeds found out in the levels land in the seed bag */
  return save.garden;
}
function newPet(i) { const have = new Set((save.garden && save.garden.pets || []).map(catOf)), free = CATS.map((_, k) => k).filter((k) => k > 1 && !have.has(k)), cat = i < 2 && !have.has(i) ? i : free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * CATS.length);
  /* the first two are a nod to Loaf and Bean: a siamese called Loaf and a calico called Bean */
  const used = new Set((save.garden && save.garden.pets || []).map((q) => q.name)), spare = NAMES.filter((n) => !used.has(n)), nm = i === 0 && !used.has('Loaf') ? 'Loaf' : i === 1 && !used.has('Bean') ? 'Bean' : spare.length ? spare[Math.floor(Math.random() * spare.length)] : NAMES[Math.floor(Math.random() * NAMES.length)]; /* no two Clankers share a name */
  return { name: nm, cat, hue: i % HUES.length, zoom: 0, hop: 0, chomp: 0, heart: 0, wins: 0 }; }
/* share out skill points at random */
function grant(p, pts) { const ks = ['zoom', 'hop', 'chomp', 'heart']; let guard = 400; while (pts > 0 && guard-- > 0) { const k = ks[Math.floor(Math.random() * 4)]; if (p[k] < MAX_SKILL) { p[k]++; pts--; } } }
export const feedCost = (pet, skill) => 40 + 30 * pet[skill];
export const petTotal = (p) => p.zoom + p.hop + p.chomp + p.heart;
export function feed(pet, skill) { const c = feedCost(pet, skill); if (pet[skill] >= MAX_SKILL || save.coins < c) return false; save.coins -= c; pet[skill]++; persist(); return true; }
// rank from E up to S, from everything the Gluglet has been fed
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'], RANK_AT = [0, 8, 20, 35, 50, 66];
export const rankOf = (p) => { const t = petTotal(p); let i = 0; while (i < 5 && t >= RANK_AT[i + 1]) i++; return RANKS[i]; };
export const rankIdx = (p) => RANKS.indexOf(rankOf(p));
/* the snack-catch levels: how many snacks must be caught to clear each one (the last needs an S-rank Clanker) */
export const CATCH_GOAL = [10, 14, 21, 28, 34, 38];
/* the dance-off rivals, stage by stage: about how many points each one scores per beat (an E, D, C, B, A, then two S-rank dancers) */
export const DANCE_RIVAL = [36, 48, 62, 80, 110, 150, 185];
export const nextRankAt = (p) => { const i = RANKS.indexOf(rankOf(p)); return i >= 5 ? null : RANK_AT[i + 1]; };
// eggs are found out in the levels (rescue a lost Gluglet) and hatched here
export function hatch() { const g = gardenState(); if (g.pets.length >= MAX_PETS || !(g.eggs > 0)) return null; g.eggs--; const p = newPet(g.pets.length), k = (g.kinds || []).shift(); if (k) { p.kind = k; p.hue = { cloud: 1, ember: 5, storm: 2 }[k] ?? p.hue; } g.pets.push(p); persist(); return p; }
export function buySeed(id) { const sd = SEEDS.find((x) => x.id === id), g = gardenState(); if (!sd) return false; if (sd.coins) { if (save.coins < sd.coins) return false; save.coins -= sd.coins; } else { if ((save.tokens || 0) < sd.tokens) return false; save.tokens -= sd.tokens; } g.seeds[id] = (g.seeds[id] || 0) + 1; persist(); return true; }
export function plantSeed(i, id) { const g = gardenState(); if (g.plots[i] || !(g.seeds[id] > 0)) return false; g.seeds[id]--; g.plots[i] = { seed: id, t: Date.now(), ms: g.planted ? GROW_MS : FIRST_GROW_MS }; g.planted = (g.planted || 0) + 1; persist(); return true; }
export const plotLeft = (pl) => pl ? Math.max(0, pl.t + pl.ms - Date.now()) : 0;
/* pluck a grown seed: a new Clanker, born at a rank rolled from the seed's odds, its first skill points shared out at random */
export function pluck(i) { const g = gardenState(), pl = g.plots[i]; if (!pl || plotLeft(pl) > 0 || g.pets.length >= MAX_PETS) return null; const sd = SEEDS.find((x) => x.id === pl.seed) || SEEDS[0], roll = Math.random() * 100; let acc = 0, ri = 0; for (let k = 0; k < 6; k++) { acc += sd.odds[k]; if (roll < acc) { ri = k; break; } }
  if (RANKS[ri] === g.lastBorn) ri += ri < 5 ? 1 : -1; g.lastBorn = RANKS[ri]; /* two seeds in a row never give the same rank */
  const p = newPet(g.pets.length), kind = (g.kinds || []).shift(); if (kind) { p.kind = kind; p.hue = { cloud: 1, ember: 5, storm: 2 }[kind] ?? p.hue; }
  grant(p, RANK_AT[ri] + (ri ? Math.floor(Math.random() * 4) : 0));
  p.born = RANKS[ri]; g.plots[i] = null; g.pets.push(p); persist(); return p; }
export function stageName(p) { const t = petTotal(p); return t >= 60 ? 'Legend' : t >= 36 ? 'Champ' : t >= 16 ? 'Sprout' : t >= 4 ? 'Nipper' : 'Baby'; }

const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const G = { ball: new THREE.IcosahedronGeometry(1, 1), cone: new THREE.ConeGeometry(1, 1, 6), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10) };
// A Gluglet: a little fluffy bunny-ball in the same chunky block style as Chad: spiky hair tuft like his,
// big shiny anime eyes, long ears, a gold star on the chest. Ears, tail, mouth and sprout grow with its skills.
const RANK_COL = { E: 0xb8b8c8, D: 0x8fe08a, C: 0x5fc8ff, B: 0xc58aff, A: 0xff8a3c, S: 0xffd23f };
export function makePet(p) {
  if (ROBOT) return makeRobot(p);
  const g = new THREE.Group(), col = HUES[p.hue % HUES.length], c = new THREE.Color(col), light = c.clone().lerp(new THREE.Color(0xffffff), 0.45).getHex(), dark = c.clone().multiplyScalar(0.62).getHex();
  const bx = (color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, basic = false) => { const m = new THREE.Mesh(G.box, basic ? new THREE.MeshBasicMaterial({ color }) : lam(color)); m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const body = bx(col, 1.5, 1.3, 1.4, 0, 0.82, 0); // the round-ish fluffy body
  bx(col, 1.7, 0.9, 1.2, 0, 0.82, 0); bx(col, 1.2, 1.5, 1.2, 0, 0.84, 0); bx(col, 1.2, 0.9, 1.6, 0, 0.82, 0);
  for (const [x, y, z] of [[-0.86, 1.15, 0.2], [0.86, 1.15, 0.2], [-0.9, 0.55, -0.1], [0.9, 0.55, -0.1], [-0.4, 1.55, -0.3], [0.45, 1.52, -0.35], [0, 0.15, 0.55]]) bx(light, 0.36, 0.3, 0.36, x, y, z, 0.3, 0.5, 0.2); // fluff tufts
  bx(0xfff6ea, 1.0, 0.8, 0.2, 0, 0.68, 0.72); // fluffy cream face and belly
  bx(0xfff6ea, 0.8, 0.5, 0.15, 0, 0.32, 0.66);
  for (const sx of [-1, 1]) { // big shiny eyes like Chad's, a pink blush, a long bunny ear
    bx(0x1d1530, 0.3, 0.42, 0.06, sx * 0.3, 0.98, 0.83, 0, 0, 0, true); bx(0x3f7aff, 0.22, 0.2, 0.065, sx * 0.3, 0.91, 0.835, 0, 0, 0, true);
    bx(0xffffff, 0.1, 0.1, 0.07, sx * 0.3 - 0.06, 1.08, 0.84, 0, 0, 0, true); bx(0xffffff, 0.05, 0.05, 0.07, sx * 0.3 + 0.07, 0.86, 0.84, 0, 0, 0, true);
    bx(0xff8fae, 0.2, 0.08, 0.05, sx * 0.52, 0.74, 0.8, 0, 0, 0, true);
    const eh = 0.85 + p.hop * 0.03, ear = new THREE.Group(); ear.position.set(sx * 0.42, 1.45, -0.05); ear.rotation.z = -sx * (0.25 + Math.min(0.35, p.hop * 0.012)); ear.rotation.x = -0.15; g.add(ear);
    const eo = new THREE.Mesh(G.box, lam(col)); eo.scale.set(0.32, eh, 0.18); eo.position.y = eh / 2; ear.add(eo);
    const ei = new THREE.Mesh(G.box, lam(0xffb3c8)); ei.scale.set(0.16, eh * 0.75, 0.05); ei.position.set(0, eh * 0.48, 0.1); ear.add(ei);
    bx(dark, 0.42, 0.24, 0.5, sx * 0.42, 0.12, 0.25); // stubby feet
    bx(col, 0.22, 0.34, 0.26, sx * 0.86, 0.72, 0.3, 0, 0, sx * 0.4); // little arms
  }
  for (const [x, h, rz, z] of [[0, 0.55, 0, 0], [-0.22, 0.42, 0.5, -0.1], [0.22, 0.42, -0.5, -0.1], [0, 0.36, 0, -0.35]]) bx(dark, 0.2, h, 0.2, x, 1.5 + h * 0.4, z, -0.2, 0.78, rz); // spiky tuft, like Chad's hair
  bx(0x7a2340, 0.16 + p.chomp * 0.014, 0.06 + p.chomp * 0.01, 0.05, 0, 0.66, 0.84, 0, 0, 0, true); // mouth: wider with Chomp
  const star = bx(RANK_COL[rankOf(p)], 0.24, 0.24, 0.06, 0, 0.36, 0.76, 0, 0, Math.PI / 4, true); bx(RANK_COL[rankOf(p)], 0.24, 0.24, 0.06, 0, 0.36, 0.765, 0, 0, 0, true); // chest star, coloured by rank
  const tl = 0.32 + p.zoom * 0.025; bx(light, tl, tl, tl, 0, 0.6, -0.8); // fluffy tail: bigger with Zoom
  if (p.heart > 0) { bx(0x58b84a, 0.06, 0.3, 0.06, 0.25, 1.85, 0.1); bx(0xff5d8f, 0.12 + p.heart * 0.008, 0.12 + p.heart * 0.008, 0.08, 0.25, 2.05, 0.1, 0, 0, Math.PI / 4); } // a heart sprout
  // ...and it's a little robot too (a Clanker), grown from a sprout: steel ear caps, bolts, a riveted belly plate, an antenna, and leaves on top
  const steel = 0xb8c2d4, bolt = 0x6f7a8e, kind = p.kind || 'sprout';
  for (const sx of [-1, 1]) { bx(steel, 0.36, 0.22, 0.22, sx * (0.42 + Math.sin(0.25) * 0.5), 1.45 + 0.82 + p.hop * 0.03, -0.05, 0, 0, -sx * 0.3); bx(bolt, 0.16, 0.16, 0.16, sx * 0.86, 1.05, 0, 0, 0, Math.PI / 4); }
  bx(steel, 0.62, 0.36, 0.08, 0, 0.36, 0.72); for (const [x, y] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, 0.22], [0.25, 0.22]]) bx(bolt, 0.06, 0.06, 0.06, x, y, 0.77, 0, 0, 0, true);
  bx(steel, 0.05, 0.55, 0.05, -0.38, 1.85, -0.2); bx(kind === 'storm' ? 0xffe14a : kind === 'ember' ? 0xff6a2a : 0x5ff6ff, 0.16, 0.16, 0.16, -0.38, 2.16, -0.2, 0.5, 0.5, 0, true); // antenna with a glowing tip
  bx(0x58c84a, 0.3, 0.06, 0.16, 0.12, 1.86, -0.05, 0, 0.3, 0.5); bx(0x7ee06a, 0.26, 0.06, 0.14, 0.38, 1.9, -0.05, 0, -0.3, -0.4); bx(0x3f9a3a, 0.06, 0.2, 0.06, 0.25, 1.75, -0.05); // the sprout it grew from
  if (kind === 'ember') for (const sx of [-1, 1]) bx(0xffa53a, 0.3, 0.12, 0.3, sx * 0.42, -0.02, 0.25, 0, 0, 0, true); // jet feet
  if (kind === 'storm') { bx(0x8a6a4a, 1.72, 0.14, 1.44, 0, 1.12, 0); bx(0x8a6a4a, 1.72, 0.14, 1.44, 0, 0.62, 0); } // heavy stripes of armour
  if (kind === 'cloud') { bx(0xffffff, 1.3, 0.08, 0.2, 0, 2.3, 0, 0, 0.6, 0); bx(0xffffff, 1.3, 0.08, 0.2, 0, 2.3, 0, 0, -0.6, 0); bx(steel, 0.08, 0.4, 0.08, 0, 2.1, 0); } // propeller
  g.scale.setScalar(0.8 + petTotal(p) * 0.01); g.userData.body = body; g.userData.star = star; return g;
}

const CHAD_K = 4.8;
export const HOLD = { f: 1.0, y: 1.05, k: 0.7 }; /* where a carried Clanker sits: this far in front of Chad, this high off the grass */
export class Garden {
  // onChange(): the panel should redraw (coins or pets changed)   onRaceEnd(place, prize)
  constructor({ onChange, onRaceEnd } = {}) { this.onChange = onChange || (() => {}); this.onRaceEnd = onRaceEnd || (() => {}); this.sel = 0; this.race = null; }
  start(g) {
    this.g = g; const grp = this.group = new THREE.Group(); g.scene.add(grp);
    this.old = { bg: g.scene.background, fogN: g.scene.fog && g.scene.fog.near, fogF: g.scene.fog && g.scene.fog.far, fogC: g.scene.fog && g.scene.fog.color.getHex() };
    g.scene.background = new THREE.Color(0x9fe3ff); if (g.scene.fog) { g.scene.fog.color.set(0x9fe3ff); g.scene.fog.near = 90; g.scene.fog.far = 260; }
    if (g.shadow) g.shadow.visible = false;
    const prop = (id, r, x, z, ry = 0) => { try { const m = makeThing(id); m.scale.setScalar(r); m.position.set(x, 0, z); m.rotation.y = ry; grp.add(m); return m; } catch (e) { return null; } };
    const bx = (c, w, h, d, x, y, z, basic = false, to = grp) => { const m = new THREE.Mesh(G.box, basic ? new THREE.MeshBasicMaterial({ color: c }) : lam(c)); m.scale.set(w, h, d); m.position.set(x, y, z); to.add(m); return m; };
    /* a square island in stepped layers, like everything else in the game: a checkered lawn on top, earth and rock underneath */
    { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { x.fillStyle = (a + b) % 2 ? '#7ed957' : '#8fe36a'; x.fillRect(a * 8, b * 8, 8, 8); }
      const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.5, 1.375); tex.colorSpace = THREE.SRGBColorSpace;
      const top = new THREE.Mesh(G.box, new THREE.MeshLambertMaterial({ map: tex })); top.scale.set(48, 1, 44); top.position.set(0, -0.5, -2); grp.add(top); }
    bx(0xb9824a, 48.6, 1.2, 44.6, 0, -0.75, -2); bx(0x8a5a36, 46, 1.4, 42, 0, -1.9, -2); bx(0x6f6a72, 42, 1.6, 38, 0, -3.2, -2); bx(0x4cc3f0, 420, 0.2, 420, 0, -3.5, 0);
    for (const [x, z, w, d] of [[-60, -70, 14, 8], [48, -90, 18, 9], [-20, -110, 22, 10], [80, -40, 12, 7]]) { bx(0xffffff, w, 3, d, x, 26, z, true); bx(0xffffff, w * 0.6, 3, d * 0.7, x + 2, 28.5, z, true); } /* blocky clouds */
    bx(0xf4e3b1, 3, 0.06, 13, 0, 0.03, -5); bx(0xf4e3b1, 15, 0.06, 2.6, 7, 0.03, -11.2); /* sandy paths: lane to the plots, and across to the store */
    /* a white picket fence round the back and sides */
    for (let x = -23; x <= 23.01; x += 2.875) bx(0xfff6ea, 0.5, 1.5, 0.5, x, 0.75, -23.3);
    for (const h of [0.55, 1.1]) { bx(0xfff6ea, 46.5, 0.22, 0.2, 0, h, -23.3); for (const sx of [-1, 1]) bx(0xfff6ea, 0.2, 0.22, 42.6, sx * 23.3, h, -2); }
    for (const sx of [-1, 1]) for (let z = -20.3; z <= 19; z += 3.02) bx(0xfff6ea, 0.5, 1.5, 0.5, sx * 23.3, 0.75, z);
    /* the pond: a square stone basin with lily pads */
    bx(0x8f9aa8, 9, 0.3, 7, -15, 0.15, -17); bx(0x5fd0ff, 8, 0.32, 6, -15, 0.16, -17); bx(0x8fe4ff, 2.2, 0.33, 0.5, -16, 0.165, -18.4); bx(0x8fe4ff, 1.4, 0.33, 0.4, -13.2, 0.165, -15.6);
    for (const [x, z, k] of [[-16.6, -16.2, 1], [-13.4, -18.2, 0.8], [-14.6, -15.2, 0.7]]) { bx(0x3fae5a, k, 0.06, k, x, 0.36, z); if (k > 0.75) bx(0xff8fc8, 0.3, 0.2, 0.3, x, 0.5, z); }
    for (const [x, z, k] of [[-21, -21, 2.6], [-8, -21.3, 2.2], [6, -21.3, 2.4], [21, -21, 2.8], [-21, -10, 2.3], [21, -11, 2.2], [-21, 4, 2.5], [21, 3, 2.3], [-21, 16, 2.6], [21, 16, 2.4]]) prop('tree', k, x, z, x + z);
    for (let x = -19, k = 0; x <= 19; x += 2.6, k++) { if (Math.abs(x + 8) < 1.6 || Math.abs(x - 6) < 1.6) continue; prop(k % 2 ? 'tulip' : 'flower', 0.6 + (k % 3) * 0.2, x, -22, k); }
    for (let x = -18, k = 0; x <= 18; x += 3, k++) prop(k % 2 ? 'flower' : 'tulip', 0.6 + (k % 3) * 0.2, x, 17.6, k);
    prop('house', 2.6, 19, -6, -0.9); prop('bench', 1, -5, -8.5, 0.3); prop('lamppost', 1.3, 4.5, -8.6); prop('lamppost', 1.3, -10, -3);
    /* the workshop, where Clankers get tuned: box walls, a stepped roof and a turning gear made of crossed bars */
    { const w = new THREE.Group(); w.position.set(-17, 0, -5); w.rotation.y = 0.5; grp.add(w); const wb = (c, a, b, d, x, y, z, basic) => bx(c, a, b, d, x, y, z, basic, w);
      wb(0x8a95a8, 4, 2.6, 3, 0, 1.3, 0); wb(0x6f7a8e, 4.3, 0.3, 3.3, 0, 0.15, 0); wb(0xff7a3c, 4.6, 0.5, 3.6, 0, 2.85, 0); wb(0xf2622a, 3.6, 0.5, 2.6, 0, 3.35, 0); wb(0xd9501e, 2.4, 0.5, 1.6, 0, 3.85, 0); wb(0x6f7a8e, 0.6, 1.4, 0.6, 1.2, 4.2, -0.5);
      wb(0x3a2f2a, 1.1, 1.7, 0.1, -1.1, 0.85, 1.52); wb(0x5ff6ff, 0.9, 0.7, 0.1, 1.1, 1.6, 1.52, true);
      const gear = this.gear = new THREE.Group(); gear.position.set(0, 2.2, 1.62); w.add(gear); for (let q = 0; q < 4; q++) { const b = bx(0xffd23f, 1.7, 0.36, 0.2, 0, 0, 0, false, gear); b.rotation.z = q * Math.PI / 4; } bx(0xc98a14, 0.5, 0.5, 0.26, 0, 0, 0, false, gear); }
    /* the Clanker Store: a box-built stall with a striped awning, a counter and a sign. Seeds are sold here */
    { const st = this.store = new THREE.Group(); st.position.set(STORE_X, 0, STORE_Z); grp.add(st); const sb = (c, a, b, d, x, y, z, basic) => bx(c, a, b, d, x, y, z, basic, st);
      sb(0xe0c9a0, 8.4, 0.4, 4.9, 0, 0.2, 0); sb(0xfff0d0, 8, 3.8, 4.5, 0, 2.1, 0); sb(0x3a2f2a, 5.2, 2.1, 0.1, 0, 2.55, 2.27); sb(0x7a5230, 5.6, 1.2, 0.9, 0, 0.6, 2.75); sb(0xb9824a, 6, 0.2, 1.3, 0, 1.3, 2.75);
      for (let q = 0; q < 9; q++) { const c = q % 2 ? 0xffffff : 0xff4f6e, x = -3.92 + q * 0.98; sb(c, 0.98, 0.3, 1.3, x, 3.95, 2.9); sb(c, 0.98, 0.3, 1.2, x, 3.65, 4.0); sb(c, 0.98, 0.5, 0.2, x, 3.3, 4.55); }
      sb(0x5fc8ff, 8.6, 0.5, 5.1, 0, 4.25, 0); sb(0x4aa8e0, 7.4, 0.5, 3.9, 0, 4.75, 0); sb(0x3a8cc8, 5.8, 0.5, 2.5, 0, 5.25, 0);
      for (const [x, c] of [[-2, 0x8fe36a], [-0.7, 0xdfe6f0], [0.6, 0xffd23f], [1.9, 0xff8fc8]]) { sb(0xb9824a, 0.7, 0.4, 0.7, x, 1.6, 2.75); sb(c, 0.34, 0.34, 0.34, x, 1.97, 2.75, true); } /* seed pots on the counter */
      sb(0x3a2f2a, 7, 1.7, 0.25, 0, 6.5, 0.6); for (const sx of [-1, 1]) sb(0x7a5230, 0.3, 1.2, 0.3, sx * 2.8, 5.6, 0.6);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#3a2f2a'; x.fillRect(0, 0, 512, 128); x.font = '64px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd23f'; x.fillText('CLANKER STORE', 256, 68);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.5), new THREE.MeshBasicMaterial({ map: tex })); sign.position.set(0, 6.5, 0.74); st.add(sign); }
    /* four garden plots: plant a seed, come back when it has grown, pluck a new Clanker */
    this.plotM = []; for (let q = 0; q < PLOTS; q++) { bx(0x7a5230, 2.6, 0.3, 2.6, PLOT_X(q), 0.15, PLOT_Z); bx(0x4e3423, 2.2, 0.34, 2.2, PLOT_X(q), 0.17, PLOT_Z); const pg = new THREE.Group(); pg.position.set(PLOT_X(q), 0.34, PLOT_Z); grp.add(pg); this.plotM.push(pg); }
    this.drawPlots();
    /* the square marker under whatever Chad is standing next to */
    { const mk = this.mark = new THREE.Group(); for (const [w, d, x, z] of [[1, 0.12, 0, 0.5], [1, 0.12, 0, -0.5], [0.12, 1, 0.5, 0], [0.12, 1, -0.5, 0]]) bx(0xffd23f, w, 0.06, d, x, 0, z, true, mk); mk.visible = false; grp.add(mk); }
    /* Chad on foot: the same Chad as on the ball, with the ball put away */
    { const h = this.chad = makeHero(save.hat || 'none'); setHeroSize(h, 1); this.chadFeet(); h.scale.setScalar(CHAD_K); h.position.set(0, 0, -5); h.rotation.y = Math.PI; grp.add(h); }
    this.joy = { x: 0, y: 0 }; this.joy0 = null; this.hold = null; this.ctx = null; this.ctxKey = ''; this.plotT = 0;
    // the race stadium: stands full of fans along the back of the lane, flags, and a big finish arch. Shown only for a race
    { const st = this.stadium = new THREE.Group(); st.visible = false; grp.add(st);
      for (let r = 0; r < 3; r++) { const step = new THREE.Mesh(G.box, lam([0xff6fc3, 0x5fc8ff, 0xffd23f][r])); step.scale.set(36, 0.8, 1.4); step.position.set(0, 0.4 + r * 0.8, 1.2 - r * 1.4); st.add(step);
        for (let x = -16; x <= 16; x += 1.6) { const f = prop(['person', 'kid', 'person'][(x + r) & 1 ? 0 : 1], 0.55, x + (r % 2) * 0.8, 1.2 - r * 1.4); if (f) { f.position.y = 0.8 + r * 0.8; f.removeFromParent(); st.add(f); f.userData.fan = Math.random() * 6; f.userData.y0 = 0.8 + r * 0.8; } } }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.4, 8, 24, Math.PI), lam(0xff3e6e)); arch.position.set(15, 0, 7); arch.rotation.y = Math.PI / 2; st.add(arch);
      for (let i = 0; i < 8; i++) { const fl = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: [0xff3e6e, 0xffd23f, 0x5ff6ff, 0x8aff6a][i % 4] })); fl.scale.set(0.9, 0.6, 0.05); fl.position.set(-14 + i * 4, 4.2, 1.6); st.add(fl); const pole = new THREE.Mesh(G.cyl, lam(0xffffff)); pole.scale.set(0.05, 4.4, 0.05); pole.position.set(-14.45 + i * 4, 2.2, 1.6); st.add(pole); } }
    // the karate ring: a raised mat with corner posts and ropes. Shown only for a fight
    { const dj = this.dojo = new THREE.Group(); dj.visible = false; grp.add(dj); const mat = new THREE.Mesh(G.box, lam(0xd83a3a)); mat.scale.set(11, 0.6, 8); mat.position.set(0, 0.3, 7); dj.add(mat); const inner = new THREE.Mesh(G.box, lam(0xfff6ea)); inner.scale.set(8, 0.62, 5.4); inner.position.set(0, 0.31, 7); dj.add(inner);
      for (const x of [-5.3, 5.3]) for (const z of [3.2, 10.8]) { const post = new THREE.Mesh(G.cyl, lam(0xffd23f)); post.scale.set(0.25, 2.6, 0.25); post.position.set(x, 1.6, z); dj.add(post); }
      for (const h of [1.6, 2.4]) { for (const z of [3.2, 10.8]) { const r = new THREE.Mesh(G.box, lam(0xffffff)); r.scale.set(10.6, 0.08, 0.08); r.position.set(0, h, z); dj.add(r); } for (const x of [-5.3, 5.3]) { const r = new THREE.Mesh(G.box, lam(0xffffff)); r.scale.set(0.08, 0.08, 7.6); r.position.set(x, h, 7); dj.add(r); } } }
    // the dance floor: light-up tiles, a mirror ball, sweeping spotlights and the ring the notes drop onto. Shown only for a dance-off
    { const dc = this.disco = new THREE.Group(); dc.visible = false; grp.add(dc); this.discoTiles = [];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const tl = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((i * 4 + j) * 0.07 % 1, 0.8, 0.55) })); tl.scale.set(1.95, 0.12, 1.45); tl.position.set(-5 + i * 2, 0.06, 4.8 + j * 1.5); dc.add(tl); this.discoTiles.push(tl); }
      const mb = this.mball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 0.9, roughness: 0.2, flatShading: true })); mb.position.set(0, 8.5, 6.5); dc.add(mb);
      const str = new THREE.Mesh(G.cyl, lam(0x444444)); str.scale.set(0.05, 4, 0.05); str.position.set(0, 11, 6.5); dc.add(str);
      this.discoSpots = [0xff6fc3, 0x5ff6ff, 0xffd23f].map((c, i) => { const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 12, 12, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); cone.geometry.translate(0, -6, 0); const pv = new THREE.Group(); pv.position.set(-6 + i * 6, 11, 5); pv.add(cone); dc.add(pv); return pv; });
      const ring = this.ringM = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.1, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffffff })); ring.position.set(0, 1.1, 8.2); dc.add(ring); }
    // the race lane, across the middle of the island
    { const lane = new THREE.Mesh(G.box, lam(0xf4e3b1)); lane.scale.set(34, 0.06, 9); lane.position.set(0, 0.03, 7); grp.add(lane);
      for (const x of [-15, 15]) { const f = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ color: x < 0 ? 0xffffff : 0xff3e6e })); f.scale.set(0.4, 0.07, 9); f.position.set(x, 0.07, 7); grp.add(f); }
      this.hurdles = [-6, 2, 9].map((x) => { const h = new THREE.Mesh(G.box, lam(0xffffff)); h.scale.set(0.25, 0.7, 9); h.position.set(x, 0.35, 7); h.visible = false; grp.add(h); return h; }); }
    this.build(); loadClanker().then((ok) => { if (ok && this.group && this.group.parent && !this.busy()) this.build(); });
    this.camT = new THREE.Vector3(0, 11, 19); this.look = new THREE.Vector3(0, 1, 2); g.camPos.copy(this.camT); g.camLook.copy(this.look);
  }
  /* keep the ball out of sight and Chad's feet on the grass (his real model swaps in a moment after the game starts, so this is done every frame) */
  chadFeet() { const u = this.chad.userData; for (const k of ['orb', 'rim', 'glint', 'halos']) if (u[k]) u[k].visible = false; u.rider.position.y = 0; }
  drawPlots() { const g = gardenState(); this.plotSig = g.plots.map((pl) => !pl ? 'x' : plotLeft(pl) <= 0 ? 'R' : Math.floor((1 - plotLeft(pl) / pl.ms) * 4)).join('');
    this.plotM.forEach((pg, i) => { while (pg.children.length) pg.remove(pg.children[0]); const pl = g.plots[i]; if (!pl) return; const k = 1 - plotLeft(pl) / pl.ms, ready = k >= 1, h = 0.3 + 1.3 * k, b = (c, w, hh, d, x, y, z, basic) => { const m = new THREE.Mesh(G.box, basic ? new THREE.MeshBasicMaterial({ color: c }) : lam(c)); m.scale.set(w, hh, d); m.position.set(x, y, z); pg.add(m); return m; };
      b(0x3f9a3a, 0.18, h, 0.18, 0, h / 2, 0); if (k > 0.2) b(0x58c84a, 0.6, 0.1, 0.3, 0.3, h * 0.45, 0); if (k > 0.45) b(0x7ee06a, 0.6, 0.1, 0.3, -0.3, h * 0.65, 0); if (k > 0.7) b(0x58c84a, 0.3, 0.1, 0.6, 0, h * 0.85, 0.3);
      const col = { sprout: 0x8fe36a, silver: 0xdfe6f0, gold: 0xffd23f }[pl.seed] || 0x8fe36a, pod = b(col, ready ? 0.7 : 0.2 + 0.3 * k, ready ? 0.7 : 0.2 + 0.3 * k, ready ? 0.7 : 0.2 + 0.3 * k, 0, h + (ready ? 0.45 : 0.15), 0, ready); if (ready) { pod.userData.pod = h + 0.45; for (const sx of [-1, 1]) b(0xffffff, 0.14, 0.14, 0.14, sx * 0.6, h + 0.9, 0, true); } }); }
  /* ---- Chad's hands: pick a Clanker up, carry it, put it down, throw it, pet it */
  near() { const c = this.ctx; return c && (c.type === 'pet' || c.type === 'hold') ? this.pets[c.i] : null; }
  hearts(a, n = 6) { const g = this.g; if (g.fx && a) g.fx.burst(g.tmp.set(a.m.position.x, a.m.position.y + 2, a.m.position.z), [0xff5d8f, 0xffa3d1, 0xffffff], n, { speed: 2.5, size: 0.2, grav: -2, life: 0.9 }); }
  bond(a, n = 1) { a.bondN = (a.bondN || 0) + n; if (a.bondN <= 4) { a.p.bond = Math.min(40, (a.p.bond || 0) + n); persist(); } } /* each visit only the first few cuddles count, so there is nothing to grind */
  pickUp() { const a = this.near(); if (!a || this.hold || this.busy()) return; this.hold = a; a.held = true; a.fly = null; a.s0 = a.m.scale.x; a.m.scale.setScalar(a.s0 * HOLD.k); /* small enough to sit in his arms */ anim(a.m, 'Wave'); sfx.pop && sfx.pop(); haptic(15); this.bond(a); this.setCtx(); }
  putDown() { const a = this.hold, c = this.chad; if (!a) return; this.hold = null; a.held = false; if (a.s0) a.m.scale.setScalar(a.s0); const th = c.rotation.y; a.m.position.set(c.position.x - Math.sin(th) * 1.8, 0, c.position.z - Math.cos(th) * 1.8); a.tx = a.m.position.x; a.tz = a.m.position.z; a.wait = 2.5; anim(a.m, 'Yes'); sfx.tick && sfx.tick(); this.setCtx(); }
  throwPet() { const a = this.hold, c = this.chad; if (!a) return; this.hold = null; a.held = false; if (a.s0) a.m.scale.setScalar(a.s0); const th = c.rotation.y; a.fly = { vx: -Math.sin(th) * 9, vz: -Math.cos(th) * 9, vy: 9, n: 0 }; anim(a.m, 'Jump'); sfx.jump && sfx.jump(); haptic(25); this.setCtx(); }
  petIt() { const a = this.near(); if (!a || this.busy()) return; anim(a.m, ['Yes', 'ThumbsUp', 'Wave'][Math.floor(Math.random() * 3)]); a.hop = 0.6; this.hearts(a); this.bond(a); sfx.squeak ? sfx.squeak() : sfx.pop && sfx.pop(); haptic(12); this.onChange(); }
  act() { if (this.hold) this.throwPet(); else if (this.ctx && this.ctx.type === 'pet') this.petIt(); }
  setCtx() { const c = this.chad; let ctx = null;
    if (this.hold) ctx = { type: 'hold', i: this.pets.indexOf(this.hold) };
    else if (c) { let bd = 2.9, bi = -1; this.pets.forEach((a, i) => { if (a.fly) return; const d = Math.hypot(a.m.position.x - c.position.x, a.m.position.z - c.position.z); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0) ctx = { type: 'pet', i: bi }; else { for (let i = 0; i < PLOTS; i++) if (Math.hypot(PLOT_X(i) - c.position.x, PLOT_Z + 0.6 - c.position.z) < 2) ctx = { type: 'plot', i }; if (!ctx && Math.hypot(STORE_X - c.position.x, STORE_Z + 5 - c.position.z) < 4.2) ctx = { type: 'store' }; } }
    const key = ctx ? ctx.type + (ctx.i ?? '') : ''; this.ctx = ctx; if (key !== this.ctxKey) { this.ctxKey = key; if (ctx && ctx.i != null && ctx.type !== 'plot') this.sel = ctx.i; if (!ctx || ctx.type !== 'store') this.storeOpen = false; this.onChange(); } }
  build() {
    this.hold = null;
    if (!this.keeper && ROBOT) { const k = this.keeper = makePet({ name: 'Keeper', cat: 9, hue: 3, zoom: 6, hop: 6, chomp: 6, heart: 8, wins: 0 }); k.position.set(STORE_X, 0.4, STORE_Z + 1.4); this.group.add(k); base(k, 'Idle'); }
    if (this.pets) for (const p of this.pets) p.m.removeFromParent();
    this.pets = gardenState().pets.map((p, i) => { const m = makePet(p), a = i / MAX_PETS * TAU; if (i === 0) m.position.set(2.3, 0, -5.6); /* the first one waits right beside Chad, in view */ else m.position.set(Math.cos(a) * 6, 0, Math.sin(a) * 4 - 3); this.group.add(m); return { p, m, tx: m.position.x, tz: m.position.z, wait: Math.random() * 2, hop: 0 }; });
    this.sel = Math.min(this.sel, this.pets.length - 1);
  }
  select(i) { this.sel = i; const a = this.pets[i], c = this.chad; if (a) { a.hop = 0.6; anim(a.m, 'Wave'); if (c && !a.held && !a.fly && !this.busy()) { a.tx = c.position.x + 1.6; a.tz = c.position.z + 0.4; a.wait = 5; } } } /* picked from the tabs: it comes running over to Chad */
  emote(n) { const a = this.pets[this.sel]; if (a) anim(a.m, n); }
  refresh(i = this.sel) { const a = this.pets[i]; if (!a) return; const pos = a.m.position.clone(), ry = a.m.rotation.y; a.m.removeFromParent(); a.m = makePet(a.p); a.m.position.copy(pos); a.m.rotation.y = ry; this.group.add(a.m); a.hop = 0.5; anim(a.m, ['Yes', 'ThumbsUp', 'Jump'][Math.floor(Math.random() * 3)]); }
  pointer(kind, e) {
    if (this.catchG) { const C = this.catchG; /* drag anywhere: the Clanker runs with your finger. Let go and it helps itself again */
      if (kind === 'down') { C.d0 = { x: e.clientX, at: C.x }; C.hand = 1.2; } else if (kind === 'move' && C.d0) { C.hand = 1.2; C.tx = Math.max(-6, Math.min(6, C.d0.at + (e.clientX - C.d0.x) / (this.g.w || innerWidth) * 11)); } else if (kind === 'up') C.d0 = null; return; }
    if (kind === 'down' && this.race) { const R = this.race; if (R.t > 0 && !R.runners[0].done && R.cheers > 0 && R.burst <= 0.2) { R.cheers--; R.burst = 0.9; sfx.boost && sfx.boost(); haptic(15); this.onChange(); } return; }
    if (kind === 'down' && this.fight) { const F = this.fight; if (!F.over && F.t > 0) { F.pow = Math.min(1, (F.pow || 0) + 0.09); sfx.tick(); haptic(6); this.onChange(); } return; }
    if (kind === 'down' && this.dance) { const D = this.dance, n = D.notes.find((q) => !q.done && !q.tap && Math.abs(q.t - D.t) < 0.24); if (n) { n.tap = true; sfx.tick(); haptic(10); } return; }
    if (this.busy()) return; /* the Clanker games play themselves: how well it does comes from its rank and skills */
    /* walking: drag anywhere like a joystick; a quick tap throws what Chad is carrying, or pets the Clanker next to him */
    if (kind === 'down') { this.joy0 = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; this.joy = { x: 0, y: 0 }; }
    else if (kind === 'move' && this.joy0) { const dx = e.clientX - this.joy0.x, dy = e.clientY - this.joy0.y, d = Math.hypot(dx, dy); this.joy0.far = Math.max(this.joy0.far, d); const k = d < 10 ? 0 : Math.min(1, d / 60) / d; this.joy = { x: dx * k, y: dy * k }; }
    else if (kind === 'up') { const j = this.joy0; this.joy0 = null; this.joy = { x: 0, y: 0 }; if (j && j.far < 10 && performance.now() - j.t < 320) this.act(); } }
  // ---- the sprint: four runners, three hurdles, and a handful of cheers to spend
  startRace() {
    const me = this.pets[this.sel]; if (!me || this.race) return;
    const cup = Math.min(4, gardenState().cup || 0), mk = (k) => { const t = 10 + cup * 12 + k * 4, q = t / 4; /* even the first cup is run by trained D-rank Clankers: a baby that has never been fed cannot win it */ return { name: ['Rocky', 'Dash', 'Turbo'][k], hue: (me.p.hue + k + 1) % HUES.length, zoom: Math.min(20, Math.round(q * 1.3)), hop: Math.min(20, Math.round(q * 0.9)), chomp: Math.min(20, Math.round(q)), heart: Math.min(20, Math.round(q * 0.8)), wins: 0 }; };
    const runners = [{ a: me, p: me.p, mine: true }, ...[0, 1, 2].map((k) => { const p = mk(k), m = makePet(p); this.group.add(m); return { a: { p, m }, p, rival: true }; })];
    runners.forEach((r, i) => { r.x = -15; r.z = 3.6 + i * 2.2; r.v = 0; r.done = 0; r.form = 0.975 + Math.random() * 0.05; r.a.m.position.set(r.x, 0, r.z); r.a.m.rotation.y = Math.PI / 2; });
    for (const h of this.hurdles) h.visible = true; this.stadium.visible = true; for (const r of runners) base(r.a.m, 'Idle');
    this.race = { cup, runners, t: -2.2, cheers: 4 + Math.floor(me.p.heart / 4) + Math.min(2, Math.floor((me.p.bond || 0) / 10)), burst: 0, placed: 0, said: 4 }; this.onChange();
  }
  // ---- karate: the pets fight by themselves; stats decide it, and a well-timed cheer doubles the next hit
  startFight() {
    const me = this.pets[this.sel]; if (!me || this.race || this.fight) return;
    const gd = gardenState(), b = gd.belt || 0, q = 1 + b * 1.5, op = { name: ['Biff', 'Chopsy', 'Kiko', 'Thud', 'Sensei Glug'][b % 5], hue: (me.p.hue + 2 + b) % HUES.length, zoom: Math.min(20, Math.round(q)), hop: Math.min(20, Math.round(q * 0.8)), chomp: Math.min(20, Math.round(q * 1.1)), heart: Math.min(20, Math.round(q)), wins: 0 };
    const om = makePet(op); this.group.add(om);
    const mk = (p, m, x) => { m.position.set(x, 0, 7); m.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; return { p, m, x0: x, hp: 30 + p.heart * 4 + p.chomp * 2, max: 30 + p.heart * 4 + p.chomp * 2, t: 0.6 + Math.random() * 0.5, lunge: 0, hopT: 0 }; };
    this.dojo.visible = true; this.fight = { a: mk(me.p, me.m, -2.6), b: mk(op, om, 2.6), cheers: 0, x2: 0, t: -1.5, belt: b, over: 0 }; this.onChange();
  }
  updateFight(dt, t) {
    const F = this.fight; F.t += dt; if (F.x2 > 0) { F.x2 = Math.max(0, F.x2 - dt); if (!F.x2) this.onChange(); }
    for (const [me, him, mine] of [[F.a, F.b, true], [F.b, F.a, false]]) {
      me.lunge = Math.max(0, me.lunge - dt * 4); me.hopT = Math.max(0, me.hopT - dt * 3);
      me.m.position.x = me.x0 + (me.x0 < 0 ? 1 : -1) * Math.sin(me.lunge * Math.PI) * 2.2; me.m.position.y = 0.62 + Math.sin(me.hopT * Math.PI) * 1.2 + (F.over ? 0 : Math.abs(Math.sin(t * 7 + me.x0)) * 0.1);
      if (F.t < 0 || F.over) continue;
      me.t -= dt; if (me.t > 0) continue; me.t = Math.max(0.4, 0.95 - me.p.zoom * 0.028) * (0.85 + Math.random() * 0.3); me.lunge = 1; anim(me.m, 'Punch');
      if (Math.random() < Math.min(0.5, him.p.hop * 0.025)) { him.hopT = 1; anim(him.m, 'Jump'); continue; }
      let dmg = (9 + me.p.chomp * 1.1) * (1 + 0.06 * rankIdx(me.p)); const crit = Math.random() < 0.08 + me.p.heart * 0.015; const big = mine && (F.pow || 0) >= 0.99; if (big) F.pow = 0; if (crit || big) { dmg *= 2; if (mine) { F.x2 = 0.7; sfx.boost && sfx.boost(); } } /* a big hit now and then: more Heart, more of them */ him.hp = Math.max(0, him.hp - dmg); sfx.bonk && sfx.bonk(); haptic(12); this.onChange();
      if (him.hp <= 0) { F.over = 2.2; F.won = mine; if (him.m.userData.robot) anim(him.m, 'Death'); else him.m.rotation.z = 1.4; base(me.m, 'Dance'); const gd = gardenState(); F.prize = mine ? 100 + 40 * F.belt : 20; save.coins += F.prize; if (mine) { gd.belt = F.belt + 1; me.p.wins++; sfx.win && sfx.win(); } persist(); this.onChange(); }
    }
    this.camT.set(0, 5, innerWidth < innerHeight ? 19.5 : 14.5); this.look.set(0, 1.4, 7);
    if (F.over && (F.over -= dt) <= 0) { this.dojo.visible = false; F.b.m.removeFromParent(); this.fight = null; this.build(); this.onRaceEnd(F.won ? 1 : 2, F.prize); this.onChange(); }
  }
  busy() { return !!(this.race || this.fight || this.dance || this.catchG); }
  // ---- dance-off: notes drop onto the glowing ring; tap as each one lands. Your Clanker dances on every hit, the rival dances too, best score wins
  startDance() {
    const me = this.pets[this.sel]; if (!me || this.busy()) return;
    const gd = gardenState(), lv = gd.dance || 0, op = { name: ['Boogie', 'Shimmy', 'Disco Dee', 'Moonbot', 'DJ Volt'][lv % 5], hue: (me.p.hue + 3 + lv) % HUES.length, zoom: 3, hop: 3, chomp: 3, heart: 3, stage: Math.min(3, lv), wins: 0 }, om = makePet(op); this.group.add(om);
    me.m.position.set(-3, 0.3, 6.5); me.m.rotation.y = 0.35; om.position.set(3, 0.3, 6.5); om.rotation.y = -0.35; base(me.m, 'Idle'); base(om, 'Idle');
    const notes = []; let tt = 0, gap = 0.72; for (let k = 0; k < 26; k++) { tt += gap; gap = Math.max(0.42, gap - 0.012); notes.push({ t: tt, done: 0 }); if (k % 7 === 5) { tt += 0.3; notes.push({ t: tt, done: 0 }); } }
    const ballG = new THREE.SphereGeometry(0.42, 14, 10), cols = [0xff3e6e, 0x5ff6ff, 0xffd23f, 0x8aff6a, 0xc58aff];
    for (const [i, n] of notes.entries()) { n.m = new THREE.Mesh(ballG, new THREE.MeshBasicMaterial({ color: cols[i % cols.length] })); n.m.visible = false; this.disco.add(n.m); }
    this.disco.visible = true;
    this.dance = { me, om, op, notes, t: -2.4, said: 4, score: 0, rs: 0, combo: 0, best: 0, judge: '', jt: 0, lv, over: 0, skill: Math.min(0.92, 0.5 + lv * 0.07), rpts: DANCE_RIVAL[Math.min(DANCE_RIVAL.length - 1, lv)], hit: 0.42 + 0.1 * rankIdx(me.p), perfect: Math.min(0.9, 0.3 + me.p.hop * 0.03) }; /* the Clanker dances by itself: rank decides how many beats it lands, Hop how clean they are */
    this.onChange();
  }
  flash(seed) { for (const [i, tl] of this.discoTiles.entries()) tl.material.color.setHSL(((seed * 0.37 + i * 0.13) % 1), 0.85, 0.6); }
  updateDance(dt, t) {
    const D = this.dance; D.t += dt; D.jt = Math.max(0, D.jt - dt);
    const n0 = Math.ceil(-D.t); if (D.t < 0 && n0 < D.said) { D.said = n0; sfx.tick && sfx.tick(); this.count = n0; this.onChange(); } else if (D.t >= 0 && D.said > 0) { D.said = 0; this.count = 0; sfx.go && sfx.go(); base(D.me.m, 'Dance'); base(D.om, 'Dance'); this.onChange(); }
    for (const n of D.notes) {
      const dtn = n.t - D.t; if (!n.done) { n.m.visible = dtn < 2 && dtn > -0.3; const k = Math.max(0, dtn) / 2; n.m.position.set(Math.sin(n.t * 3) * 0.6 * k, 1.1 + k * 7, 8.2); n.m.scale.setScalar(1 + Math.max(0, 0.2 - Math.abs(dtn)) * 2); }
      if (!n.done && dtn <= -0.12) { /* a touch late still counts */ n.m.visible = false; D.jt = 0.6;
        if (n.tap || Math.random() < D.hit) { n.done = 1; D.combo++; const perfect = n.tap || Math.random() < D.perfect;
          if (perfect) { D.score += 100 + 10 * Math.min(D.combo, 20); D.judge = D.combo >= 5 ? `PERFECT ×${D.combo}!` : 'PERFECT!'; sfx.coin ? sfx.coin() : sfx.tick(); haptic(10); anim(D.me.m, ['Jump', 'ThumbsUp', 'Wave', 'Yes'][D.combo % 4]); this.flash(n.t); }
          else { D.score += 50 + 5 * Math.min(D.combo, 20); D.judge = 'GOOD'; sfx.tick(); }
          D.best = Math.max(D.best, D.combo); }
        else { n.done = 2; D.combo = 0; D.judge = 'MISS'; if (Math.random() < 0.35) anim(D.me.m, 'No'); }
        this.onChange(); }
      if (!n.r && dtn <= 0) { n.r = 1; const hit = Math.random() < D.skill; if (hit) { D.rs += Math.round(D.rpts / D.skill * (0.6 + Math.random() * 0.8)); if (Math.random() < 0.3) anim(D.om, ['Jump', 'Wave', 'Yes'][Math.floor(Math.random() * 3)]); } this.onChange(); }
    }
    this.ringM.material.color.setHSL((t * 0.2) % 1, 0.9, 0.6); this.ringM.scale.setScalar(1 + Math.max(0, 0.15 - Math.min(...D.notes.filter((n) => !n.done).map((n) => Math.abs(n.t - D.t)), 9)) * 2);
    this.mball.rotation.y += dt * 1.5; for (const [i, sp] of this.discoSpots.entries()) { sp.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.5; sp.rotation.x = Math.cos(t * 1.1 + i) * 0.3; }
    if (D.t > 0) { const beat = Math.abs(Math.sin(t * 5.2)); for (const [i, tl] of this.discoTiles.entries()) tl.position.y = 0.06 + ((i + Math.floor(t * 2.6)) % 3 === 0 ? beat * 0.06 : 0); }
    this.camT.set(0, 4, innerWidth < innerHeight ? 20 : 16); this.look.set(0, 2.2, 7);
    if (!D.over && D.notes.every((n) => n.done && n.r)) { D.over = 2.6; D.won = D.score >= D.rs; const gd = gardenState(); D.prize = D.won ? 90 + 35 * D.lv : 20; save.coins += D.prize; if (D.won) { gd.dance = D.lv + 1; D.me.p.wins++; base(D.me.m, 'Dance'); base(D.om, 'Idle'); anim(D.om, 'No'); sfx.win && sfx.win(); } else { base(D.om, 'Dance'); base(D.me.m, 'Idle'); anim(D.me.m, 'No'); } persist(); this.onChange(); }
    if (D.over && (D.over -= dt) <= 0) { for (const n of D.notes) n.m.removeFromParent(); D.om.removeFromParent(); this.disco.visible = false; this.dance = null; this.build(); this.onRaceEnd(D.won ? 1 : 2, D.prize); this.onChange(); }
  }
  // ---- snack catch: snacks rain down, drag your Clanker under them; rusty bolts knock off a heart. Every 5 snacks is a 🍪 to feed with
  startCatch() {
    const me = this.pets[this.sel]; if (!me || this.busy()) return;
    me.m.position.set(0, 0.06, 8); me.m.rotation.y = 0; base(me.m, 'Idle'); this.stadium.visible = true;
    const lv = Math.min(CATCH_GOAL.length - 1, gardenState().catchLv || 0), ri = rankIdx(me.p);
    this.catchG = { me, t: -2.4, said: 4, x: 0, tx: 0, items: [], next: 0, got: 0, hearts: 3, T: 32, over: 0, judge: '', jt: 0, lv, goal: CATCH_GOAL[lv], ri, aiT: 0, speed: [3.6, 4.6, 5.8, 7, 8.4, 10][ri] + me.p.zoom * 0.2, err: [2.6, 2.1, 1.6, 1.15, 0.75, 0.4][ri], think: [0.8, 0.62, 0.48, 0.36, 0.26, 0.18][ri], aware: [0, 0.2, 0.45, 0.65, 0.82, 0.96][ri] }; this.onChange();
  }
  updateCatch(dt, t) {
    const C = this.catchG; C.t += dt; C.jt = Math.max(0, C.jt - dt);
    const n0 = Math.ceil(-C.t); if (C.t < 0 && n0 < C.said) { C.said = n0; sfx.tick && sfx.tick(); this.count = n0; this.onChange(); } else if (C.t >= 0 && C.said > 0) { C.said = 0; this.count = 0; sfx.go && sfx.go(); this.onChange(); }
    if (C.d0) C.hand = 1.2; C.hand = Math.max(0, (C.hand || 0) - dt);
    if (C.t >= 0 && !C.over && !C.hand && (C.aiT -= dt) <= 0) { C.aiT = C.think; /* the Clanker chases the snacks by itself: a better rank is faster, aims truer and spots the rusty bolts */
      let best = null, bs = 1e9; for (const it of C.items) { if (it.gone || it.bad || it.m.position.y < 2.2) continue; const tFall = (it.m.position.y - 1.6) / it.v, need = Math.abs(it.m.position.x - C.x) - 1.0; if (need > C.speed * tFall) continue; if (tFall < bs) { bs = tFall; best = it; } }
      if (best) { if (best.aim === undefined) best.aim = (Math.random() - 0.5) * C.err * 2; C.tx = Math.max(-6, Math.min(6, best.m.position.x + best.aim)); }
      for (const it of C.items) { if (it.gone || !it.bad || it.m.position.y > 6.5 || it.m.position.y < 0.8) continue; if (it.seen === undefined) it.seen = Math.random() < C.aware; if (it.seen && Math.abs(it.m.position.x - C.tx) < 1.7) { const side = C.x >= it.m.position.x ? 1 : -1; C.tx = Math.max(-6, Math.min(6, it.m.position.x + side * 2.3)); if (Math.abs(C.tx - it.m.position.x) < 1.7) C.tx = it.m.position.x - side * 2.3; } } }
    const me = C.me.m, dx = C.tx - C.x, sp = C.hand ? Math.max(13, C.speed) : C.speed; C.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); me.position.x = C.x; me.rotation.y = Math.abs(dx) > 0.3 ? Math.sign(dx) * 1.2 : me.rotation.y * 0.85; if (!C.over) base(me, Math.abs(dx) > 0.3 ? 'Running' : 'Idle');
    if (C.t >= 0 && !C.over) {
      C.next -= dt; if (C.next <= 0) { const prog = Math.min(1, C.t / C.T), bad = Math.random() < 0.16 + prog * 0.14;
        let m; if (bad) { m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: 0x6a5a4e, emissive: 0x401000, flatShading: true })); }
        else { const id = ['donut', 'apple', 'pizza', 'burger', 'cake', 'hotdog', 'taco', 'candy', 'pretzel', 'croissant'][Math.floor(Math.random() * 10)]; try { m = makeThing(id); const bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3()), big = Math.max(sz.x, sz.y, sz.z) || 1; m.scale.setScalar(1.25 / big); } catch (er) { m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffb020 })); } }
        m.position.set((Math.random() * 2 - 1) * 6, 11, 8); this.group.add(m); C.items.push({ m, bad, v: 3.2 + prog * 4 + Math.random() * 1.5, spin: Math.random() * 4 - 2 }); C.next = Math.max(0.28, 0.75 - prog * 0.45) * (0.7 + Math.random() * 0.6); }
      if (C.t > C.T || C.hearts <= 0) { C.over = 2.6; const gd = gardenState(), sn = Math.floor(C.got / 5); C.won = C.got >= C.goal; C.prize = C.got * 4 + (C.won ? 50 + 30 * C.lv : 0); if (C.won) { gd.catchLv = Math.max(gd.catchLv || 0, C.lv + 1); C.me.p.wins++; } C.snacks = sn; save.coins += C.prize; gd.snacks = (gd.snacks || 0) + sn; gd.catchBest = Math.max(gd.catchBest || 0, C.got); persist(); base(me, C.won ? 'Dance' : 'Idle'); if (!C.won) anim(me, 'No'); else sfx.win && sfx.win(); this.onChange(); }
    }
    for (const it of C.items) { if (it.gone) continue; it.m.position.y -= it.v * dt; it.m.rotation.y += it.spin * dt; it.m.rotation.x += it.spin * 0.5 * dt;
      if (!C.over && it.m.position.y < 2.4 && it.m.position.y > 0.6 && Math.abs(it.m.position.x - C.x) < 1.25) { it.gone = 1; it.m.removeFromParent();
        if (it.bad) { C.hearts--; C.judge = '💥 OUCH!'; anim(me, 'No'); sfx.bonk && sfx.bonk(); haptic(30); } else { C.got++; C.judge = C.got % 5 === 0 ? '🍪 +1 SNACK!' : `+${C.got}`; anim(me, 'Yes'); sfx.gulp ? sfx.gulp() : sfx.tick(); haptic(10); }
        C.jt = 0.6; this.onChange(); }
      else if (it.m.position.y < -1) { it.gone = 1; it.m.removeFromParent(); } }
    C.items = C.items.filter((it) => !it.gone);
    this.camT.set(Math.abs(C.x) > 1 ? C.x * 0.85 : 0, 4.4, 18.5); this.look.set(this.camT.x, 3.4, 7); // the view follows the Clanker, so it never runs off a phone screen
    if (C.over && (C.over -= dt) <= 0) { for (const it of C.items) it.m.removeFromParent(); this.stadium.visible = false; this.catchG = null; this.build(); this.onRaceEnd(C.won ? 1 : 2, C.prize); this.onChange(); }
  }
  update(dt, t) {
    const g = this.g, R = this.race;
    if (this.chad) this.chad.visible = !this.busy(); if (this.mark && this.busy()) this.mark.visible = false; if (this.busy() && this.hold) { this.hold.held = false; if (this.hold.s0) this.hold.m.scale.setScalar(this.hold.s0); this.hold = null; }
    if (this.dance) { this.updateDance(dt, t); }
    else if (this.catchG) { this.updateCatch(dt, t); }
    else if (this.fight) { this.updateFight(dt, t); }
    else if (R) {
      R.t += dt; const n = Math.ceil(-R.t); if (R.t < 0 && n < R.said) { R.said = n; sfx.tick && sfx.tick(); this.count = n; this.onChange(); } else if (R.t >= 0 && R.said > 0) { R.said = 0; this.count = 0; sfx.go && sfx.go(); this.onChange(); }
      R.burst = Math.max(0, R.burst - dt);
      { const m0 = R.runners[0]; /* the crowd cheers by itself when your Clanker is not out in front: a short sprint, as many times as its Heart allows */
        if (R.t > 0.8 && !m0.done && R.cheers > 0 && R.burst <= 0 && R.runners.some((q) => q !== m0 && !q.done && q.x > m0.x - 0.6) && Math.random() < dt * 0.9) { R.cheers--; R.burst = 0.9; sfx.boost && sfx.boost(); haptic(12); this.onChange(); } }
      for (const r of R.runners) {
        if (r.done) { if (r.a.m.userData.robot) base(r.a.m, r.done === 1 ? 'Dance' : 'Idle'); else r.a.m.position.y = Math.abs(Math.sin(t * 8)) * 0.3; continue; }
        if (R.t < 0) continue;
        const p = r.p, prog = (r.x + 15) / 30, tired = prog > 0.55 ? Math.max(0.6, 1 - (prog - 0.55) * (1.1 - p.chomp * 0.05)) : 1;
        let top = (5.2 + (p.zoom * 0.6 + petTotal(p) * 0.1) * 0.2) * (1 + 0.04 * RANKS.indexOf(rankOf(p))) * tired * (r.form || 1) * (0.96 + 0.08 * Math.sin(t * 3 + r.z * 5)); /* speed: Zoom first, then everything it has been fed, then its rank */ if (r.mine && R.burst > 0) top *= 1.25;
        const near = this.hurdles.find((h) => Math.abs(h.position.x - r.x) < 1.1); if (near) top *= 0.5 + Math.min(0.5, p.hop * 0.03);
        r.v += (top - r.v) * Math.min(1, dt * 4); r.x += r.v * dt; base(r.a.m, 'Running');
        r.a.m.position.set(r.x, near ? 0.9 * Math.sin(Math.max(0, Math.min(1, (r.x - near.position.x + 1.1) / 2.2)) * Math.PI) : Math.abs(Math.sin(t * 14 + r.z)) * 0.18, r.z);
        if (r.x >= 15) { r.done = ++R.placed; if (r.mine) this.finish(r.done); }
      }
      this.camT.set(R.runners[0].x * 0.6, 7, 22); this.look.set(R.runners[0].x * 0.8, 1, 7);
      if (R.over && (R.over -= dt) <= 0) this.endRace();
    } else {
      const c = this.chad, jy = this.joy || { x: 0, y: 0 }, sp = Math.hypot(jy.x, jy.y), cl = (v, a, b) => Math.max(a, Math.min(b, v));
      if (sp > 0.05) { c.position.x = cl(c.position.x + jy.x * 8 * dt, -22, 22); c.position.z = cl(c.position.z + jy.y * 8 * dt, -22, 18); const want = Math.atan2(-jy.x, -jy.y); c.rotation.y += Math.atan2(Math.sin(want - c.rotation.y), Math.cos(want - c.rotation.y)) * Math.min(1, dt * 12); }
      animateHero(c, dt, t, { speed: sp * 5, carry: !!this.hold }); this.chadFeet();
      this.camT.set(c.position.x * 0.92, 9.5, c.position.z + 13); this.look.set(c.position.x, -1.2, c.position.z + 2.2);
      this.pets.forEach((a, i) => {
        const rb = a.m.userData.robot;
        if (a.held) { const th = c.rotation.y, bob = Math.sin(t * 2.4) * 0.05 + Math.abs(Math.sin(c.userData.phase || 0)) * 0.08 * Math.min(1, sp * 2); /* cradled against his chest, in his arms, looking the way he walks */ a.m.position.set(c.position.x - Math.sin(th) * HOLD.f, HOLD.y + bob, c.position.z - Math.cos(th) * HOLD.f); a.m.rotation.y = th + Math.PI; if (rb) base(a.m, 'Idle'); return; }
        if (a.fly) { const f = a.fly; f.vy -= 20 * dt; a.m.position.x = cl(a.m.position.x + f.vx * dt, -22, 22); a.m.position.z = cl(a.m.position.z + f.vz * dt, -22, 18); a.m.position.y += f.vy * dt; a.m.rotation.y += dt * 9;
          if (a.m.position.y <= 0) { a.m.position.y = 0; if (f.n++ < 1 && f.vy < -3) { f.vy = -f.vy * 0.42; f.vx *= 0.5; f.vz *= 0.5; sfx.land ? sfx.land() : sfx.pop && sfx.pop(); } else { a.fly = null; a.tx = a.m.position.x; a.tz = a.m.position.z; a.wait = 2.5; a.hop = 0.5; anim(a.m, 'Yes'); this.hearts(a, 8); this.bond(a); this.onChange(); } } return; }
        a.wait -= dt; if (a.wait <= 0) { a.wait = 1.5 + Math.random() * 3; const an = Math.random() * TAU; if (Math.random() < 0.3 + Math.min(0.4, (a.p.bond || 0) * 0.02)) { a.tx = c.position.x + Math.cos(an) * 2.4; a.tz = c.position.z + Math.sin(an) * 2.4; } /* the more it likes Chad, the more it follows him about */ else { const d = 2 + Math.random() * 9; a.tx = Math.cos(an) * d; a.tz = Math.sin(an) * d * 0.6 - 4; } }
        const dx = a.tx - a.m.position.x, dz = a.tz - a.m.position.z, d = Math.hypot(dx, dz), spd = 1.6 + a.p.zoom * 0.08;
        if (d > 0.2) { a.m.position.x += dx / d * spd * dt; a.m.position.z += dz / d * spd * dt; a.m.rotation.y = Math.atan2(dx, dz); }
        { /* nobody stands inside anybody: Clankers ease apart from each other and from Chad, then settle where they end up */ let pushed = false; const sep = (ox, oz, min) => { const od = Math.hypot(ox, oz); if (od >= min) return; const pu = Math.min(min - od, dt * 3), ux = od > 0.01 ? ox / od : Math.cos(i * 2.4), uz = od > 0.01 ? oz / od : Math.sin(i * 2.4); a.m.position.x = cl(a.m.position.x + ux * pu, -22, 22); a.m.position.z = cl(a.m.position.z + uz * pu, -22, 18); pushed = true; };
          for (const o of this.pets) { if (o === a || o.held || o.fly) continue; sep(a.m.position.x - o.m.position.x, a.m.position.z - o.m.position.z, 0.5 + 0.75 * (a.m.scale.x + o.m.scale.x)); }
          sep(a.m.position.x - c.position.x, a.m.position.z - c.position.z, 1.7); sep(a.m.position.x - c.position.x, a.m.position.z - (c.position.z + 2.4), 2.3); /* and they keep out of the spot between Chad and the camera, so he is never hidden */ if (pushed && d < 1.9) { a.tx = a.m.position.x; a.tz = a.m.position.z; } }
        a.hop = Math.max(0, a.hop - dt * 1.6); if (rb) base(a.m, d > 0.2 ? 'Walking' : 'Idle');
        a.m.position.y = (d > 0.2 && !rb ? Math.abs(Math.sin(t * 9 + i)) * 0.16 : 0) + Math.sin(a.hop * Math.PI) * (rb ? 0.6 : 1.4);
        if (d <= 0.2 && Math.hypot(c.position.x - a.m.position.x, c.position.z - a.m.position.z) < 5) { const want = Math.atan2(c.position.x - a.m.position.x, c.position.z - a.m.position.z); a.m.rotation.y += Math.atan2(Math.sin(want - a.m.rotation.y), Math.cos(want - a.m.rotation.y)) * Math.min(1, dt * 3); } /* it turns to look at Chad when he is close */
      });
      this.setCtx();
      { const x = this.ctx, mk = this.mark; mk.visible = !!x && x.type !== 'hold'; if (mk.visible) { const tp = x.type === 'pet' ? this.pets[x.i].m.position : null; mk.position.set(tp ? tp.x : x.type === 'plot' ? PLOT_X(x.i) : STORE_X, 0.08, tp ? tp.z : x.type === 'plot' ? PLOT_Z : STORE_Z + 4.2); mk.scale.setScalar(x.type === 'pet' ? 2.2 : x.type === 'plot' ? 2.9 : 3.4); mk.rotation.y = x.type === 'pet' ? t * 1.5 : 0; } }
      if ((this.plotT -= dt) <= 0) { this.plotT = 1; const g2 = gardenState(), sig = g2.plots.map((pl) => !pl ? 'x' : plotLeft(pl) <= 0 ? 'R' : Math.floor((1 - plotLeft(pl) / pl.ms) * 4)).join(''); if (sig !== this.plotSig) { this.drawPlots(); this.onChange(); } else if (this.ctx && this.ctx.type === 'plot' && g2.plots[this.ctx.i]) this.onChange(); /* the countdown ticks while Chad stands at the plot */ }
      for (const pg of this.plotM) for (const m of pg.children) if (m.userData.pod) { m.position.y = m.userData.pod + Math.sin(t * 3) * 0.12; m.rotation.y = t * 1.2; }
      if (this.ring) this.ring.visible = false;
    }
    this.group.traverse((o) => { const u = o.userData; if (u.mixer) u.mixer.update(dt); if (u.prop) o.rotation.y += dt * 14; if (u.fan !== undefined && this.stadium.visible) o.position.y = u.y0 + Math.abs(Math.sin(t * 7 + u.fan)) * 0.35; });
    if (this.gear) this.gear.rotation.z += dt * 1.2;
    g.camPos.lerp(this.camT, 1 - Math.exp(-dt * 3)); g.camLook.lerp(this.look, 1 - Math.exp(-dt * 4));
  }
  finish(place) {
    const R = this.race, prize = [150, 70, 30, 10][place - 1] * (1 + R.cup), gd = gardenState(); gd.races++; if (place === 1) { gd.wins++; if (R.cup < 4 && (gd.cup || 0) === R.cup) { gd.cup = R.cup + 1; R.newCup = true; } R.runners[0].p.wins++; sfx.win && sfx.win(); }
    R.tokens = place === 1 ? 2 + R.cup : 0; save.tokens = (save.tokens || 0) + R.tokens; /* winning pays into the main game too: tokens every time, and a ball for Chad the first time each cup is won */
    if (R.newCup) { const nb = BALLS.find((b) => b.cup === gd.cup && !(save.balls || []).includes(b.id)); if (nb) { save.balls.push(nb.id); save.ballsNew = true; R.ball = nb.name; } }
    save.coins += prize; persist(); R.over = 2.4; R.place = place; R.prize = prize; this.onChange();
  }
  endRace() { const R = this.race; if (!R) return; for (const r of R.runners) if (r.rival) r.a.m.removeFromParent(); for (const h of this.hurdles) h.visible = false; this.race = null; this.stadium.visible = false; this.build(); this.onRaceEnd(R.place, R.prize, R.tokens, R.ball); this.onChange(); }
  /* leave a Clanker game half way: nothing won, nothing lost */
  quit() {
    if (this.catchG) { for (const it of this.catchG.items) it.m.removeFromParent(); this.catchG = null; }
    this.race = this.fight = this.dance = null; this.count = 0;
  }
  dispose(g) {
    this.group.removeFromParent();
    g.scene.background = this.old.bg; if (g.scene.fog && this.old.fogN != null) { g.scene.fog.near = this.old.fogN; g.scene.fog.far = this.old.fogF; g.scene.fog.color.setHex(this.old.fogC); }
  }
}
