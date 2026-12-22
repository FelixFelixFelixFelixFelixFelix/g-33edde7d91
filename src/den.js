// The den's pet side: stamp cards, Gob's wish, the wash, decor, tap secrets, day and night, and faces.
// House rules: no needs meters, nothing decays or gets worse while the player is away, no timers,
// no offers, and every reward is small and certain.
//
// Layout of this file
//   1. Pure logic (state defaults, goal counting, tier claiming, wishes, decor ownership). No DOM and
//      no three.js calls, so it runs headless in Node.
//   2. Prop builders (rugs, lamps, plants) made from the shared toon primitives.
//   3. initDen(): the 3D side, the DOM side, and the game event wiring.
import * as THREE from '../vendor/three.module.min.js';
import { save, persist } from './save.js';
import { sfx, haptic } from './audio.js';
import { geo, mat, makeFood } from './models.js';
import { FLAVORS, WORLDS, getLevel } from './data.js';

// ================================================================ 1. pure logic
const VERSION = 1;
const FLAVS = ['plain', 'spicy', 'sweet', 'frosty'];
const STAT_KEYS = ['plain', 'spicy', 'sweet', 'frosty', 'grumps', 'stars3', 'clean', 'bullseye', 'keys', 'walls', 'big', 'pets', 'party', 'wishes', 'wash', 'runs', 'tricks', 'snap', 'gauntlet'];
const MESS_MAX = 8, MESS_CLEAN = 3, MESS_YUCK = 6;   // splats after a clean run / after touching something yucky
const WISH_TRIES = 3;                                 // runs before Gob quietly changes his mind
const LAMP_HUES = 6;

const num = (v) => { v = +v; return v > 0 && Number.isFinite(v) ? Math.floor(v) : 0; };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const TIER_NAMES = ['Bronze', 'Silver', 'Gold'];
export const TIER_COINS = [50, 100, 200];
const TITLE_AT = 2;   // the title word comes with the silver stamp

// Counted goals for ordinary play. `tiers` are running totals; `best` goals track a single-run record.
export const GOALS = [
  { id: 'plain',    icon: '🍔', say: (n) => `Eat ${n} hearty snacks`,      tiers: [30, 150, 500], title: 'Hearty' },
  { id: 'spicy',    icon: '🌶️', say: (n) => `Eat ${n} spicy snacks`,       tiers: [30, 150, 500], title: 'Spicy' },
  { id: 'sweet',    icon: '🍩', say: (n) => `Eat ${n} sweet snacks`,       tiers: [30, 150, 500], title: 'Sugary' },
  { id: 'frosty',   icon: '🧊', say: (n) => `Eat ${n} frosty snacks`,      tiers: [30, 150, 500], title: 'Frosty' },
  { id: 'grumps',   icon: '😠', say: (n) => `Flatten ${n} Grumps`,         tiers: [10, 50, 200],  title: 'Smashing' },
  { id: 'stars3',   icon: '⭐', say: (n) => `Get 3 stars ${n} times`,       tiers: [3, 12, 40],    title: 'Starry' },
  { id: 'clean',    icon: '👑', say: (n) => `Finish ${n} clean runs`,       tiers: [2, 8, 25],     title: 'Tidy' },
  { id: 'bullseye', icon: '🎯', say: (n) => `Land ${n} bullseye launches`,  tiers: [3, 10, 30],    title: 'Bullseye' },
  { id: 'keys',     icon: '🔑', say: (n) => `Grab ${n} keys`,               tiers: [3, 12, 40],    title: 'Jingly' },
  { id: 'walls',    icon: '🧱', say: (n) => `Bust ${n} walls`,              tiers: [3, 12, 40],    title: 'Wall-Eating' },
  { id: 'big',      icon: '🎈', say: (n) => `Grow to size ${n} in one run`, tiers: [20, 40, 70],   title: 'Enormous', best: true },
  { id: 'pets',     icon: '💗', say: (n) => `Pet Gob ${n} times`,           tiers: [10, 40, 150],  title: 'Cuddly' },
  { id: 'party',    icon: '🎲', say: (n) => `Play ${n} party games`,        tiers: [3, 12, 40],    title: 'Party' },
  { id: 'snap',     icon: '📷', say: (n) => `Go on ${n} Snap rides`,       tiers: [3, 10, 30],    title: 'Snappy' },
  { id: 'gauntlet', icon: '🏰', say: (n) => `Take on ${n} gauntlet forts`, tiers: [4, 16, 48],    title: 'Fearless' },
  { id: 'wishes',   icon: '💭', say: (n) => `Grant ${n} wishes`,            tiers: [3, 12, 40],    title: 'Kind' },
  { id: 'wash',     icon: '🧽', say: (n) => `Give Gob ${n} baths`,          tiers: [2, 8, 25],     title: 'Squeaky' },
];
const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g]));

// Decor: three fixed spots, five variants each. Variant 0 is free and owned from the start.
export const SPOTS = ['rug', 'lamp', 'side'];
export const DECOR = {
  rug:  { name: 'Rug',   icon: '🧶', items: [{ name: 'Woven Mat', cost: 0 }, { name: 'Picnic Blanket', cost: 100 }, { name: 'Donut Rug', cost: 250 }, { name: 'Pizza Rug', cost: 400 }, { name: 'Royal Rug', cost: 600 }] },
  lamp: { name: 'Lamp',  icon: '💡', items: [{ name: 'Mushroom Lamp', cost: 0 }, { name: 'Lantern Post', cost: 150 }, { name: 'Firefly Jar', cost: 300 }, { name: 'Star Lamp', cost: 450 }, { name: 'Planet Lamp', cost: 600 }] },
  side: { name: 'Plant', icon: '🪴', items: [{ name: 'Little Sprout', cost: 0 }, { name: 'Snack Cactus', cost: 150 }, { name: 'Sunflower', cost: 250 }, { name: 'Donut Tree', cost: 400 }, { name: 'Snappy Plant', cost: 600 }] },
};
const FOUND_IDS = ['rug3', 'rug5', 'lamp3', 'lamp5', 'side3', 'side5'];   // tap-count secrets

// Gob's wishes. Each one points at ordinary play and is granted by the same events the goals count.
export const WISHES = {
  eat:      { coins: 30, icon: '',   say: (w) => `I fancy something ${(FLAVORS[w.arg] || FLAVORS.plain).name.toLowerCase()}!`, yay: 'Yum! Thank you!' },
  wall:     { coins: 30, icon: '🧱', say: () => "Let's bust a wall!",          yay: 'CRASH! That was great!' },
  clean:    { coins: 30, icon: '👑', say: () => 'A clean run, please!',        yay: 'So tidy! Thank you!' },
  stars:    { coins: 30, icon: '⭐', say: () => "Let's flatten every Grump!",   yay: 'We got them all!' },
  bullseye: { coins: 30, icon: '🎯', say: () => 'Land me on the bullseye!',    yay: 'Bullseye! Woo!' },
  big:      { coins: 30, icon: '🎈', say: (w) => `I want to be size ${w.n}!`,  yay: "I'm HUGE! Thanks!" },
  key:      { coins: 25, icon: '🔑', say: () => 'Find me a key!',              yay: 'Ooh, a shiny key!' },
  play:     { coins: 20, icon: '🥄', say: () => "Let's go for a roll!",        yay: 'That was fun!' },
  party:    { coins: 20, icon: '🎲', say: () => "Let's play a party game!",    yay: 'Party time! Thanks!' },
  wash:     { coins: 15, icon: '🧽', say: () => 'Bath time, please!',          yay: 'So fresh! Thank you!' },
  pet:      { coins: 10, icon: '💗', say: () => 'Pet me!',                     yay: 'Hee hee! That tickles!' },
};
export function wishText(w) {
  const def = w && WISHES[w.id];
  if (!def) return '';
  const icon = w.id === 'eat' ? (FLAVORS[w.arg] || FLAVORS.plain).icon : def.icon;
  return `${icon} ${def.say(w)}`;
}
const wishKey = (w) => (w ? `${w.id}:${w.arg || ''}` : '');

export function denDefaults() {
  const stats = {}; for (const k of STAT_KEYS) stats[k] = 0;
  const decor = {}; for (const s of SPOTS) decor[s] = { on: 0, own: [0] };
  return {
    v: VERSION, stats, claimed: {}, titles: [], title: '',
    wish: null, lastWish: '', lastRun: null, seen: { walls: false, party: false, tricks: false },
    mess: 0, messSeed: 0, washStep: 0, decor, found: [], lampHue: 0,
  };
}
function fixRun(r) {
  const e = isObj(r.eaten) ? r.eaten : {};
  return { eaten: { plain: num(e.plain), spicy: num(e.spicy), sweet: num(e.sweet), frosty: num(e.frosty) },
    clean: !!r.clean, stars: num(r.stars), perfect: !!r.perfect, walls: num(r.walls), keys: num(r.keys), m: num(r.m), out: num(r.out), used: !!r.used };
}
function fixWish(w) {
  if (!isObj(w) || !WISHES[w.id]) return null;
  if (w.id === 'eat' && !FLAVS.includes(w.arg)) return null;
  return { id: w.id, arg: typeof w.arg === 'string' ? w.arg : '', n: num(w.n), tries: num(w.tries) };
}
// Returns a complete, valid den state. Anything missing or broken is replaced by its default, and the
// same object is returned when one was passed in, so callers can keep a reference to it.
export function fixDen(den) {
  const base = denDefaults();
  if (!isObj(den)) return base;
  const stats = isObj(den.stats) ? den.stats : {};
  for (const k of STAT_KEYS) base.stats[k] = num(stats[k]);
  const claimed = isObj(den.claimed) ? den.claimed : {};
  for (const g of GOALS) { const c = Math.min(3, num(claimed[g.id])); if (c) base.claimed[g.id] = c; }
  if (Array.isArray(den.titles)) for (const id of den.titles) if (GOAL_BY_ID[id] && !base.titles.includes(id) && num(base.claimed[id]) >= TITLE_AT) base.titles.push(id);
  for (const g of GOALS) if (num(base.claimed[g.id]) >= TITLE_AT && !base.titles.includes(g.id)) base.titles.push(g.id);
  base.title = base.titles.includes(den.title) ? den.title : '';
  base.wish = fixWish(den.wish);
  base.lastWish = typeof den.lastWish === 'string' ? den.lastWish : '';
  base.lastRun = isObj(den.lastRun) ? fixRun(den.lastRun) : null;
  const seen = isObj(den.seen) ? den.seen : {};
  for (const k of Object.keys(base.seen)) base.seen[k] = !!seen[k];
  base.mess = Math.min(MESS_MAX, num(den.mess));
  base.messSeed = num(den.messSeed) % 8;
  base.washStep = base.mess > 0 && den.washStep === 1 ? 1 : 0;
  const decor = isObj(den.decor) ? den.decor : {};
  for (const s of SPOTS) {
    const n = DECOR[s].items.length, src = isObj(decor[s]) ? decor[s] : {}, own = [0];
    if (Array.isArray(src.own)) for (const i of src.own) if (Number.isInteger(i) && i > 0 && i < n && !own.includes(i)) own.push(i);
    base.decor[s] = { on: own.includes(src.on) ? src.on : 0, own };
  }
  if (Array.isArray(den.found)) for (const f of den.found) if (FOUND_IDS.includes(f) && !base.found.includes(f)) base.found.push(f);
  base.lampHue = num(den.lampHue) % LAMP_HUES;
  return Object.assign(den, base);
}
// All den state lives under save.den. The save loader merges shallowly and a reset may wipe the key,
// so this is called before every read.
export function ensureDen(saveObj) {
  saveObj.den = fixDen(saveObj.den);
  return saveObj.den;
}

// ---------------------------------------------------------------- goals
// Adds one 'result' payload to the counters. walls, tricks and time are optional in the payload.
export function countResult(den, r) {
  r = isObj(r) ? r : {};
  const s = den.stats, e = isObj(r.eaten) ? r.eaten : {};
  for (const f of FLAVS) s[f] += num(e[f]);
  s.grumps += num(r.out);
  if (num(r.stars) >= 3) s.stars3 += 1;
  if (r.clean) s.clean += 1;
  if (r.perfect) s.bullseye += 1;
  s.keys += num(r.keys);
  if (r.walls != null) { s.walls += num(r.walls); den.seen.walls = true; }
  if (r.tricks != null) { s.tricks += num(r.tricks); den.seen.tricks = true; }
  s.big = Math.max(s.big, num(r.m));
  s.runs += 1;
  return den;
}
const EVENT_STAT = { pet: 'pets', wall: 'walls', trick: 'tricks', key: 'keys', grump: 'grumps', bath: 'wash', wish: 'wishes' };
// Adds n to one counter by event name ('pet', 'party', 'wash', 'wall'...) or by stat key.
export function bump(den, event, n = 1) {
  const key = EVENT_STAT[event] || event;
  if (!STAT_KEYS.includes(key)) return false;
  n = num(n);
  if (key === 'big') den.stats.big = Math.max(den.stats.big, n); else den.stats[key] += n;
  if (n && key in den.seen) den.seen[key] = true;
  return true;
}
// What a card shows: stamps already earned, the tier being worked on, the counter and whether it can be stamped.
export function goalView(den, goal) {
  const got = Math.min(3, num(den.claimed[goal.id])), done = got >= 3, tier = done ? 2 : got;
  const value = num(den.stats[goal.id]), target = goal.tiers[tier];
  return { got, done, tier, target, value, shown: Math.min(value, target), pct: Math.min(1, value / target), ready: !done && value >= target, coins: TIER_COINS[tier] };
}
export function readyCount(den) {
  let n = 0;
  for (const g of GOALS) if (goalView(den, g).ready) n++;
  return n;
}
// Stamps the next tier of one goal if its counter has reached the target. Returns null when it has not.
export function claimTier(den, id) {
  const goal = GOAL_BY_ID[id];
  if (!goal) return null;
  const v = goalView(den, goal);
  if (!v.ready) return null;
  den.claimed[id] = v.got + 1;
  let title = '';
  if (den.claimed[id] >= TITLE_AT && !den.titles.includes(id)) { den.titles.push(id); title = goal.title; }
  return { id, tier: v.tier, coins: v.coins, title };
}
// The title word for captions: the one the player chose, else the highest stamp (newest wins a tie), else ''.
export function bestTitle(den) {
  const earned = den.titles.filter((id) => GOAL_BY_ID[id]);
  if (!earned.length) return '';
  if (earned.includes(den.title)) return GOAL_BY_ID[den.title].title;
  let best = earned[0];
  for (const id of earned) if (num(den.claimed[id]) >= num(den.claimed[best])) best = id;
  return GOAL_BY_ID[best].title;
}

// ---------------------------------------------------------------- wishes
// What the next level offers, read from its chunk list, so a wish can always be granted on the next PLAY.
export function levelInfo(chunks) {
  const info = { flavors: { plain: false, spicy: false, sweet: false, frosty: false }, wall: false, key: false };
  if (!Array.isArray(chunks)) { info.flavors.plain = true; return info; }
  for (const c of chunks) {
    if (typeof c !== 'string') continue;
    const cut = c.indexOf(':'), kind = cut < 0 ? c : c.slice(0, cut), arg = cut < 0 ? '' : c.slice(cut + 1);
    if (kind === 'wall') info.wall = true;
    else if (kind === 'key') info.key = true;
    else if (kind === 'line' || kind === 'weave' || kind === 'big' || kind === 'gate') for (const f of arg.split('|')) if (f in info.flavors) info.flavors[f] = true;
  }
  return info;
}
function runSummary(r) { return fixRun(isObj(r) ? { ...r, used: false } : {}); }
// kind is 'run' (data = a run summary) or a den event: 'pet', 'wash', 'party'.
export function wishMatches(wish, kind, data) {
  if (!wish) return false;
  const run = kind === 'run' && isObj(data) ? data : null;
  switch (wish.id) {
    case 'eat': return !!run && num(run.eaten && run.eaten[wish.arg]) >= Math.max(1, num(wish.n));
    case 'wall': return !!run && num(run.walls) >= 1;
    case 'clean': return !!run && !!run.clean;
    case 'stars': return !!run && num(run.stars) >= 3;
    case 'bullseye': return !!run && !!run.perfect;
    case 'big': return !!run && num(run.m) >= Math.max(1, num(wish.n));
    case 'key': return !!run && num(run.keys) >= 1;
    case 'play': return !!run;
    case 'pet': case 'wash': case 'party': return kind === wish.id;
    default: return false;
  }
}
// Picks a wish that can be granted right now. ctx comes from levelInfo(); rnd is injectable for tests.
export function pickWish(den, ctx, rnd = Math.random) {
  const make = (id, arg = '', n = 0) => ({ id, arg, n, tries: 0 });
  if (!den.stats.wishes && !den.lastWish) return make('pet');   // the first wish teaches the loop in one tap
  ctx = isObj(ctx) ? ctx : levelInfo(null);
  const fl = isObj(ctx.flavors) ? ctx.flavors : {};
  const pool = [];
  const add = (w, weight) => pool.push({ w, weight });
  for (const f of FLAVS) if (fl[f]) add(make('eat', f, 3), 2);
  if (ctx.wall && den.seen.walls) add(make('wall'), 3);
  add(make('clean'), 2); add(make('stars'), 2); add(make('bullseye'), 2); add(make('play'), 1); add(make('pet'), 1);
  if (den.stats.big >= 8) add(make('big', '', clamp(Math.round(den.stats.big * 0.7), 8, 40)), 1);
  if (ctx.key) add(make('key'), 2);
  if (den.mess > 0) add(make('wash'), 3);
  if (den.seen.party) add(make('party'), 2);
  const fresh = pool.filter((p) => wishKey(p.w) !== den.lastWish);
  const from = fresh.length ? fresh : pool;
  let total = 0; for (const p of from) total += p.weight;
  let roll = clamp(rnd(), 0, 0.999999) * total;
  for (const p of from) { roll -= p.weight; if (roll < 0) return p.w; }
  return from[from.length - 1].w;
}
function grant(den, w, out, instant) {
  const def = WISHES[w.id];
  den.stats.wishes += 1; den.lastWish = wishKey(w);
  out.coins += def.coins;
  out.granted.push({ id: w.id, arg: w.arg, coins: def.coins, instant, ask: wishText(w), yay: def.yay });
}
// "If the player already did the thing, credit it at once": the latest run counts for a newly chosen
// wish, but only once, so one run can never pay out a chain of wishes.
function creditAtOnce(den, ctx, rnd, out) {
  const run = den.lastRun;
  if (!den.wish || !run || run.used || !wishMatches(den.wish, 'run', run)) return;
  run.used = true;
  grant(den, den.wish, out, true);
  den.wish = pickWish(den, ctx, rnd);
}
// Makes sure there is a wish. Returns { granted: [...], coins } like denEvent.
export function ensureWish(den, ctx, rnd = Math.random) {
  const out = { granted: [], coins: 0 };
  if (!den.wish) { den.wish = pickWish(den, ctx, rnd); creditAtOnce(den, ctx, rnd, out); }
  return out;
}
// The one entry point for things that happen: kind 'result' with the run payload, or a den event
// ('pet', 'party', 'wash', a stat key) with { n }. Counts goals, sets the mess, and grants the wish.
// Returns { granted: [{ id, arg, coins, instant, ask, yay }], coins }: the caller pays the coins.
export function denEvent(den, kind, data, ctx, rnd = Math.random) {
  const out = { granted: [], coins: 0 };
  let run = null;
  if (kind === 'result') {
    countResult(den, data);
    run = runSummary(data); den.lastRun = run;
    den.mess = Math.min(MESS_MAX, Math.max(den.mess, run.clean ? MESS_CLEAN : MESS_YUCK));
    den.washStep = 0; den.messSeed = (den.messSeed + 3) % 8;
  } else {
    const n = isObj(data) && data.n != null ? num(data.n) : 1;
    if (!n || !bump(den, kind, n)) return out;
    if ((EVENT_STAT[kind] || kind) === 'wash') { den.mess = 0; den.washStep = 0; }
  }
  if (!den.wish) den.wish = pickWish(den, ctx, rnd);
  const w = den.wish, wk = run ? 'run' : (kind === 'bath' ? 'wash' : kind);
  if (wishMatches(w, wk, run)) {
    if (run) run.used = true;
    grant(den, w, out, false);
    den.wish = pickWish(den, ctx, rnd);
  } else if (run) {
    w.tries = num(w.tries) + 1;
    if (w.tries >= WISH_TRIES) den.wish = pickWish(den, ctx, rnd);
  }
  creditAtOnce(den, ctx, rnd, out);
  return out;
}

// ---------------------------------------------------------------- decor ownership
// Use an owned variant for free, or buy one. Returns { ok, cost, bought } or { ok: false, need }.
export function decorPick(den, spot, i, coins) {
  const def = DECOR[spot], slot = den.decor[spot];
  if (!def || !slot || !def.items[i]) return { ok: false, need: 0 };
  if (slot.own.includes(i)) { slot.on = i; return { ok: true, cost: 0, bought: false }; }
  const cost = def.items[i].cost;
  if (num(coins) < cost) return { ok: false, need: cost - num(coins) };
  slot.own.push(i); slot.on = i;
  return { ok: true, cost, bought: true };
}
export function isNight(date = new Date()) { const h = date.getHours(); return h >= 20 || h < 6; }

// ================================================================ 2. prop builders
// Everything below is built from the shared geo/mat primitives in models.js, which are never disposed.
function P(parent, g, m, sx, sy, sz, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.scale.set(sx, sy, sz); o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function pot(g, r, h, color, rim) {
  P(g, geo.cyl, mat(color), r, h, r, 0, h / 2, 0);
  P(g, geo.cyl, mat(rim), r * 1.15, h * 0.24, r * 1.15, 0, h * 0.9, 0);
  P(g, geo.cyl, mat(0x5a3a22), r * 0.98, 0.04, r * 0.98, 0, h * 1.02 + 0.005, 0);
}
function leaf(g, x, y, tilt, color = 0x4fbf3a) { const l = P(g, geo.sphere, mat(color), 0.2, 0.05, 0.11, x, y, 0); l.rotation.z = tilt; return l; }
function flower(parent, x, y, z, petal, s = 1) {
  const f = new THREE.Group(); f.position.set(x, y, z); f.scale.setScalar(s);
  P(f, geo.sphereLo, mat(0xffd23f), 0.06, 0.06, 0.06);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; P(f, geo.sphereLo, mat(petal), 0.065, 0.065, 0.035, Math.cos(a) * 0.095, Math.sin(a) * 0.095, -0.012); }
  parent.add(f);
  return f;
}
function sunHead(parent, x, y, z, s) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.scale.setScalar(s); h.rotation.x = -0.15;
  P(h, geo.cyl, mat(0x6b3a1e), 0.2, 0.08, 0.2).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; P(h, geo.sphereLo, mat(i % 2 ? 0xffd23f : 0xffe04a), 0.13, 0.065, 0.03, Math.cos(a) * 0.29, Math.sin(a) * 0.29, -0.01).rotation.z = a; }
  parent.add(h);
}

// Rugs lie flat in front of Gob. The group origin is the rug spot, on the grass.
const RUGS = [
  (g) => { // Woven Mat
    P(g, geo.cyl, mat(0xc98f4a), 1.5, 0.03, 1.05, 0, 0.015, 0);
    P(g, geo.cyl, mat(0xf2d49a), 1.3, 0.034, 0.88, 0, 0.018, 0);
    P(g, geo.cyl, mat(0xe0b06a), 0.95, 0.038, 0.6, 0, 0.02, 0);
    P(g, geo.cyl, mat(0xf2d49a), 0.75, 0.042, 0.44, 0, 0.022, 0);
  },
  (g) => { // Picnic Blanket
    const b = new THREE.Group(); b.rotation.y = 0.1; g.add(b);
    P(b, geo.box, mat(0xffffff), 2.62, 0.03, 1.78, 0, 0.015, 0);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) P(b, geo.box, mat(0xff4b4b), 0.42, 0.034, 0.42, (i - 2.5) * 0.42, 0.018, (j - 1.5) * 0.42);
  },
  (g) => { // Donut Rug: Gob stands in the hole
    const o = new THREE.Group(); o.position.z = -0.38; g.add(o);
    P(o, geo.torus, mat(0xe8a552), 1.12, 0.86, 0.1, 0, 0.045, 0).rotation.x = Math.PI / 2;
    P(o, geo.torus, mat(0xff6fc3), 1.06, 0.8, 0.09, 0, 0.07, 0).rotation.x = Math.PI / 2;
    const cols = [0xffe04a, 0x56b6ff, 0xffffff, 0xa6f03c];
    for (let i = 0; i < 14; i++) { const a = i * 0.449 + 0.2, r = 0.9 + (i % 3) * 0.12; P(o, geo.box, mat(cols[i % 4]), 0.13, 0.03, 0.04, Math.cos(a) * r * 1.06, 0.118, Math.sin(a) * r * 0.8).rotation.y = i * 1.9; }
  },
  (g) => { // Pizza Rug
    P(g, geo.cyl, mat(0xe0a050), 1.55, 0.05, 1.1, 0, 0.025, 0);
    P(g, geo.cyl, mat(0xe0402a), 1.38, 0.054, 0.96, 0, 0.028, 0);
    P(g, geo.cyl, mat(0xffd23f), 1.3, 0.058, 0.9, 0, 0.03, 0);
    for (const [x, z] of [[-0.95, 0.15], [-0.5, -0.5], [0.15, 0.6], [0.62, -0.38], [1.0, 0.22], [-0.45, 0.58], [0.7, 0.55], [-0.05, -0.62]]) P(g, geo.cyl, mat(0xc4321f), 0.17, 0.066, 0.13, x, 0.034, z);
    for (const [x, z, r] of [[-0.75, -0.2, 0.4], [0.3, 0.22, 1.2], [0.95, -0.15, 2.2], [-0.2, 0.3, 0.9]]) P(g, geo.sphereLo, mat(0x3fae32), 0.12, 0.012, 0.07, x, 0.064, z).rotation.y = r;
  },
  (g) => { // Royal Rug
    P(g, geo.cyl, mat(0xffd23f), 1.62, 0.03, 1.16, 0, 0.015, 0);
    P(g, geo.cyl, mat(0x7a3fe0), 1.5, 0.036, 1.05, 0, 0.019, 0);
    P(g, geo.cyl, mat(0xff6fc3), 1.2, 0.04, 0.82, 0, 0.021, 0);
    P(g, geo.cyl, mat(0x9b5cff), 1.1, 0.044, 0.74, 0, 0.023, 0);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.08 + i * 0.14); P(g, geo.ico, mat(0xffd23f), 0.09, 0.02, 0.09, Math.cos(a) * 1.35, 0.05, Math.sin(a) * 0.94); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) P(g, geo.box, mat(0xffd23f), 0.16, 0.02, 0.05, s * 1.68, 0.012, (k - 1) * 0.3);
  },
];
function buildCookie(g) { // the rug's 5-tap secret
  const c = new THREE.Group(); c.position.set(1.28, 0.1, 0.8); c.rotation.set(-0.5, 0.3, 0.1);
  P(c, geo.cyl, mat(0xd9a05a), 0.2, 0.06, 0.2);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; P(c, geo.sphereLo, mat(0x5a3a22), 0.035, 0.03, 0.035, Math.cos(a) * 0.11, 0.035, Math.sin(a) * 0.11); }
  P(c, geo.sphereLo, mat(0x5a3a22), 0.035, 0.03, 0.035, 0, 0.035, 0);
  g.add(c);
}

// Lamps stand on the left. `shade` is the lit part: its material carries the lamp colour and the glow.
// userData: glow [x, y] where the light comes from, spin (a group that turns), flies (bobbing parts).
const LAMPS = [
  (g, shade) => { // Mushroom Lamp
    P(g, geo.sphere, mat(0xfff4dc), 0.24, 0.12, 0.24, 0, 0.06, 0);
    P(g, geo.cyl, mat(0xfff4dc), 0.15, 0.6, 0.15, 0, 0.34, 0);
    P(g, geo.cyl, mat(0xf2dcb8), 0.46, 0.14, 0.46, 0, 0.64, 0);
    P(g, geo.sphere, shade, 0.6, 0.38, 0.6, 0, 0.8, 0);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; P(g, geo.sphereLo, mat(0xffffff), 0.09, 0.05, 0.09, Math.cos(a) * 0.36, 1.085, Math.sin(a) * 0.36); }
    P(g, geo.sphereLo, mat(0xffffff), 0.1, 0.05, 0.1, 0, 1.165, 0);
    g.userData.glow = [0, 0.85];
  },
  (g, shade) => { // Lantern Post
    P(g, geo.cyl, mat(0x4a3a78), 0.24, 0.08, 0.24, 0, 0.04, 0);
    P(g, geo.cyl, mat(0x4a3a78), 0.06, 1.5, 0.06, 0, 0.8, 0);
    P(g, geo.sphereLo, mat(0xffd23f), 0.09, 0.09, 0.09, 0, 1.58, 0);
    P(g, geo.box, mat(0x4a3a78), 0.5, 0.07, 0.07, 0.22, 1.46, 0);
    P(g, geo.cyl, mat(0x2b1f45), 0.015, 0.14, 0.015, 0.42, 1.36, 0);
    P(g, geo.cone, mat(0x2b1f45), 0.2, 0.14, 0.2, 0.42, 1.24, 0);
    P(g, geo.box, shade, 0.26, 0.3, 0.26, 0.42, 1.03, 0);
    P(g, geo.box, mat(0x2b1f45), 0.32, 0.05, 0.32, 0.42, 0.86, 0);
    g.userData.glow = [0.42, 1.03];
  },
  (g, shade) => { // Firefly Jar
    P(g, geo.cyl, mat(0x9a6a3a), 0.36, 0.42, 0.36, 0, 0.21, 0);
    P(g, geo.cyl, mat(0xd9b07a), 0.31, 0.03, 0.31, 0, 0.43, 0);
    const flies = [];
    for (let i = 0; i < 5; i++) { const a = i * 2.2, f = P(g, geo.sphereLo, shade, 0.05, 0.05, 0.05, Math.cos(a) * 0.11, 0.56 + i * 0.07, Math.sin(a) * 0.11); f.userData.y0 = f.position.y; flies.push(f); }
    P(g, geo.cyl, mat(0xcdf3ff, { transparent: true, opacity: 0.38, depthWrite: false }), 0.24, 0.52, 0.24, 0, 0.7, 0);
    P(g, geo.cyl, mat(0xe8a552), 0.2, 0.08, 0.2, 0, 1.0, 0);
    g.userData.flies = flies; g.userData.glow = [0, 0.72];
  },
  (g, shade) => { // Star Lamp
    P(g, geo.cyl, mat(0x4a3a78), 0.26, 0.08, 0.26, 0, 0.04, 0);
    P(g, geo.cyl, mat(0xffd23f), 0.05, 1.0, 0.05, 0, 0.56, 0);
    const s = new THREE.Group(); s.position.y = 1.3; g.add(s);
    P(s, geo.sphere, shade, 0.2, 0.2, 0.12);
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * Math.PI * 2; P(s, geo.cone, shade, 0.13, 0.3, 0.09, Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0).rotation.z = a - Math.PI / 2; }
    g.userData.spin = s; g.userData.glow = [0, 1.3];
  },
  (g, shade) => { // Planet Lamp
    P(g, geo.cyl, mat(0x4a3a78), 0.28, 0.08, 0.28, 0, 0.04, 0);
    P(g, geo.cyl, mat(0x4a3a78), 0.05, 0.7, 0.05, 0, 0.42, 0);
    P(g, geo.sphere, shade, 0.36, 0.36, 0.36, 0, 1.1, 0);
    const tiltG = new THREE.Group(); tiltG.position.y = 1.1; tiltG.rotation.z = 0.3; g.add(tiltG);
    const orbit = new THREE.Group(); tiltG.add(orbit);
    P(orbit, geo.torus, mat(0xffd23f), 0.46, 0.46, 0.06).rotation.x = Math.PI / 2;
    P(orbit, geo.sphereLo, mat(0xfff4dc), 0.07, 0.07, 0.07, 0.62, 0.1, 0);
    P(orbit, geo.sphereLo, mat(0xff8ed1), 0.05, 0.05, 0.05, -0.5, -0.06, 0.3);
    g.userData.spin = orbit; g.userData.glow = [0, 1.1];
  },
];

// Plants stand on the right. `bloom` is the 5-tap secret: the plant flowers, and stays in flower.
const SIDES = [
  (g, bloom) => { // Little Sprout
    pot(g, 0.3, 0.34, 0xd9683a, 0xc4532b);
    P(g, geo.cyl, mat(0x4fbf3a), 0.035, 0.42, 0.035, 0, 0.56, 0);
    leaf(g, -0.17, 0.76, -0.5); leaf(g, 0.17, 0.8, 0.5, 0x3fae32);
    if (bloom) { flower(g, 0, 0.9, 0.04, 0xff8ed1, 1.5); flower(g, -0.31, 0.88, 0.06, 0xffffff, 1.1); flower(g, 0.31, 0.93, 0.06, 0xc79bff, 1.1); }
    else P(g, geo.sphereLo, mat(0x8fe03a), 0.07, 0.08, 0.07, 0, 0.8, 0);
  },
  (g, bloom) => { // Snack Cactus
    pot(g, 0.32, 0.3, 0x4fc8ff, 0xffffff);
    const green = mat(0x3fae5a);
    P(g, geo.sphere, green, 0.25, 0.5, 0.25, 0, 0.76, 0);
    P(g, geo.sphere, green, 0.16, 0.08, 0.1, -0.26, 0.7, 0); P(g, geo.sphere, green, 0.1, 0.2, 0.1, -0.36, 0.84, 0);
    P(g, geo.sphere, green, 0.16, 0.08, 0.1, 0.26, 0.86, 0); P(g, geo.sphere, green, 0.1, 0.18, 0.1, 0.36, 0.98, 0);
    for (let i = 0; i < 8; i++) {
      const x = ((i % 3) - 1) * 0.1, y = 0.46 + i * 0.085, k = 1 - (x / 0.25) ** 2 - ((y - 0.76) / 0.5) ** 2;
      if (k > 0) P(g, geo.sphereLo, mat(0xfffbe8), 0.022, 0.022, 0.022, x, y, 0.25 * Math.sqrt(k));
    }
    if (bloom) { flower(g, 0, 1.28, 0.05, 0xff6fc3, 1.5); flower(g, -0.36, 1.06, 0.05, 0xff6fc3, 0.9); flower(g, 0.36, 1.18, 0.05, 0xffffff, 0.9); }
  },
  (g, bloom) => { // Sunflower
    pot(g, 0.28, 0.3, 0xd9683a, 0xc4532b);
    P(g, geo.cyl, mat(0x4fbf3a), 0.04, 1.0, 0.04, 0, 0.8, 0);
    leaf(g, -0.18, 0.66, -0.5); leaf(g, 0.18, 0.86, 0.5, 0x3fae32);
    sunHead(g, 0, 1.36, 0.06, 1);
    if (bloom) { sunHead(g, -0.34, 0.78, 0.1, 0.5); sunHead(g, 0.34, 0.98, 0.1, 0.5); }
  },
  (g, bloom) => { // Donut Tree
    P(g, geo.sphere, mat(0x5a3a22), 0.34, 0.08, 0.34, 0, 0.02, 0);
    P(g, geo.cyl, mat(0x9a6a3a), 0.1, 0.8, 0.1, 0, 0.4, 0);
    P(g, geo.sphere, mat(0x3fbf5a), 0.44, 0.4, 0.44, 0, 1.12, 0);
    P(g, geo.sphere, mat(0x4fcf6a), 0.3, 0.28, 0.3, -0.32, 0.98, 0.06);
    P(g, geo.sphere, mat(0x4fcf6a), 0.3, 0.28, 0.3, 0.32, 1.02, -0.02);
    for (const [x, y, z] of [[-0.26, 0.98, 0.36], [0.2, 1.24, 0.38], [0.06, 0.84, 0.4]]) { const d = makeFood('donut'); d.scale.setScalar(0.42); d.position.set(x, y, z); d.rotation.set(Math.PI / 2 - 0.2, 0, 0); g.add(d); }
    if (bloom) for (const [x, y, z] of [[-0.42, 1.2, 0.26], [0.42, 1.24, 0.2], [-0.05, 1.46, 0.24], [0.36, 0.84, 0.3], [-0.5, 0.86, 0.22]]) flower(g, x, y, z, 0xff8ed1, 1.2);
  },
  (g, bloom) => { // Snappy Plant: a friendly chomper. userData.jaw opens and closes.
    pot(g, 0.32, 0.32, 0x9b5cff, 0xffe04a);
    P(g, geo.cyl, mat(0x4fbf3a), 0.06, 0.62, 0.06, 0.03, 0.64, 0).rotation.z = -0.1;
    leaf(g, -0.2, 0.5, -0.4); leaf(g, 0.24, 0.56, 0.4, 0x3fae32);
    const h = new THREE.Group(); h.position.set(0.06, 1.08, 0.04); h.rotation.y = -0.35; g.add(h);
    P(h, geo.sphere, mat(0x3fae32), 0.3, 0.15, 0.28, 0, -0.08, 0);
    P(h, geo.sphere, mat(0x7a1226), 0.25, 0.07, 0.23, 0, 0, 0.02);
    for (let i = 0; i < 3; i++) P(h, geo.cone, mat(0xfffbe8), 0.035, 0.09, 0.035, (i - 1) * 0.13, 0.05, 0.22 - Math.abs(i - 1) * 0.04);
    const jaw = new THREE.Group(); jaw.position.set(0, 0, -0.22); h.add(jaw);
    P(jaw, geo.sphere, mat(0x4fbf3a), 0.3, 0.17, 0.28, 0, 0.1, 0.22);
    for (let i = 0; i < 4; i++) P(jaw, geo.cone, mat(0xfffbe8), 0.035, 0.09, 0.035, (i - 1.5) * 0.11, -0.02, 0.45 - Math.abs(i - 1.5) * 0.03).rotation.z = Math.PI;
    for (const s of [-1, 1]) { P(jaw, geo.sphereLo, mat(0xffffff), 0.07, 0.08, 0.06, s * 0.12, 0.25, 0.3); P(jaw, geo.sphereLo, mat(0x1a1024), 0.035, 0.04, 0.03, s * 0.12, 0.26, 0.35); }
    if (bloom) { flower(jaw, 0, 0.3, 0.2, 0xff8ed1, 1.5); flower(g, -0.27, 0.42, 0.22, 0xffffff, 1.1); flower(g, 0.29, 0.42, 0.22, 0xc79bff, 1.1); }
    g.userData.jaw = jaw;
  },
];
const LAMP_COLS = [0xffe04a, 0xff8ed1, 0x6fd6ff, 0xa6f03c, 0xffa24a, 0xc79bff];
const ANCHOR = { rug: [0, 0, 0.5], lamp: [-1.95, 0, -0.35], side: [1.95, 0, -0.35] };   // clear of Gob (x -1.1..1.1)
const NIGHT = { id: 'den-night', name: 'Den at night', sky: [0x10133c, 0x43347f], fog: 0x2a2560, track: [0xe9e2ff, 0xcfc4f5], edge: 0xffd23f, deco: 'stars', ground: 0x241a52 };

// Faces: mouth open amount, eye height, pupil offsets, pupil size, body tilt and nod, body stretch.
const FACES = [
  { id: 'happy',     icon: '😄', name: 'Happy',     open: 0.8,  eye: 0.6,  px: 0,    py: 0.01,  pupil: 1,    tilt: 0.12,  nod: 0,     sy: 1.03, wink: 0, spin: 0 },
  { id: 'surprised', icon: '😮', name: 'Surprised', open: 1,    eye: 1.25, px: 0,    py: 0.02,  pupil: 0.62, tilt: 0,     nod: -0.08, sy: 1.08, wink: 0, spin: 0 },
  { id: 'sleepy',    icon: '😴', name: 'Sleepy',    open: 0.12, eye: 0.22, px: 0,    py: -0.05, pupil: 1,    tilt: -0.14, nod: 0.14,  sy: 0.95, wink: 0, spin: 0 },
  { id: 'cheeky',    icon: '😜', name: 'Cheeky',    open: 0.55, eye: 1,    px: 0.07, py: 0.03,  pupil: 1,    tilt: 0.2,   nod: 0,     sy: 1,    wink: 1, spin: 0 },
  { id: 'grumpy',    icon: '😠', name: 'Grumpy',    open: 0.02, eye: 0.45, px: 0,    py: -0.04, pupil: 0.85, tilt: 0,     nod: 0.16,  sy: 0.93, wink: 0, spin: 0 },
  { id: 'hungry',    icon: '🤤', name: 'Hungry',    open: 1,    eye: 1.1,  px: 0,    py: 0.06,  pupil: 1.15, tilt: 0.05,  nod: -0.16, sy: 1.04, wink: 0, spin: 0 },
  { id: 'proud',     icon: '😌', name: 'Proud',     open: 0.3,  eye: 0.3,  px: 0,    py: 0.02,  pupil: 1,    tilt: -0.06, nod: -0.22, sy: 1.07, wink: 0, spin: 0 },
  { id: 'dizzy',     icon: '😵', name: 'Dizzy',     open: 0.45, eye: 1.1,  px: 0,    py: 0,     pupil: 0.8,  tilt: 0,     nod: 0,     sy: 1,    wink: 0, spin: 1 },
];
const FACE_SECS = 3.2;
const FOUND_TOAST = {
  lamp3: '🎵 The lamp hums! Keep tapping…', lamp5: '⭐ Den secret! The lamp changed colour',
  side3: '🍃 The plant giggles! Keep tapping…', side5: '⭐ Den secret! The plant is in bloom',
  rug3: '🧶 Something is under the rug…', rug5: '⭐ Den secret! A hidden cookie',
};
// Options for fx.burst, kept as constants so nothing is allocated while the den is on screen.
const DUST = { speed: 3.2, size: 0.24, grav: 3, life: 0.6, up: 0.6 }, DUST_COLS = [0xffffff, 0xe8dcc0, 0xd9f79a];
const SUDS = { speed: 1.6, size: 0.14, grav: -2.5, life: 0.9, up: 0.6 }, SUDS_COLS = [0xffffff, 0xdff6ff];
const DROP = { speed: 1.3, size: 0.1, grav: 16, life: 0.55, up: -0.4 }, DROP_COLS = [0x4fc8ff, 0xbfefff, 0xffffff];
const SPARK = { speed: 5, size: 0.17, grav: -1.5, life: 1.1 }, SPARK_COLS = [0xffffff, 0xffe04a, 0xbfefff];
const PETAL = { speed: 4, size: 0.14, grav: 5, life: 0.9 };
const SPLAT_AT = [[-0.64, 0.02], [0.62, -0.2], [0.04, 0.8], [-0.36, -0.62], [0.44, -0.56], [0.74, 0.3], [-0.66, 0.42], [0.08, -0.72]];
const FOAM_N = 14, SCRUB_LEN = 18, RINSE_SECS = 3.4, WASH_COINS = 5;

// ================================================================ 3. the den
export function initDen(game, opts = {}) {
  const toast = typeof opts.toast === 'function' ? opts.toast : () => {};
  const refreshHome = typeof opts.refreshHome === 'function' ? opts.refreshHome : () => {};
  const warned = {};
  const oops = (where, err) => { if (!warned[where]) { warned[where] = 1; if (typeof console !== 'undefined') console.warn(`[den] ${where}:`, err); } };
  // Every handler goes through guard(), so one error in here can never stop the game's frame loop.
  const guard = (where, fn) => (a, b) => { try { return fn(a, b); } catch (err) { oops(where, err); return undefined; } };

  let denRef = null;
  const D = () => { if (!denRef || save.den !== denRef) denRef = ensureDen(save); return denRef; };
  const cheers = [];   // granted wishes waiting for their happy bubble on the home screen
  try { D().lastRun = null; } catch (err) { oops('state', err); }   // "you just did that" only counts runs from this session
  const ctxNow = (r) => {
    let i = save.level | 0, chunks = null;
    if (r && +r.index === i && !r.gauntlet) i += 1;   // the frontier level was just beaten and the save may not show it yet
    try { chunks = getLevel(i).chunks; } catch (err) { /* level data unavailable */ }
    return levelInfo(chunks);
  };
  const pay = (out) => { if (!out) return; for (const g of out.granted) { save.coins = (save.coins | 0) + g.coins; cheers.push(g); } };
  const hasDom = typeof document !== 'undefined' && !!document.getElementById;
  const $ = (id) => (hasDom ? document.getElementById(id) : null);
  const app = $('app'), home = $('home');

  // ---------------------------------------------------------------- shared view state
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), ndc = new THREE.Vector2(), caster = new THREE.Raycaster();
  let ready3d = false, boundGob = null, eyeOk = false, boundHat = false;
  const eb = new Float32Array(36);   // per eye mesh: base position xyz, base scale xyz
  let lookX = 0, lookY = 0, tilt = 0, nod = 0;
  let ptrX = 0, ptrY = 0, ptrOn = false;
  let viewW = 375, viewH = 812, gobSX = 187, gobSY = 380, gobCX = 187, gobCY = 400, gobR = 68;
  let layoutDirty = true, frames = 0, petsSeen = save.pets | 0;
  let night = false, asleep = false, skyDark = false, lowView = false, lookLow = 0.35;
  let face = null, faceT = 0;
  let washing = false, foamBusy = false;
  const wash = { step: 1, prog: 0, pct: -1, down: false, done: false, busy: false, x: 0, y: 0, acc: 0, foam: 0, ticks: 0 };
  let tapSpot = '', tapN = 0, tapAt = 0;
  let glowNow = 0, glowTo = 0;
  let bubbleText = '', bubbleCls = '', bubbleTimer = 0, cheerBusy = false;

  // ---------------------------------------------------------------- 3D: props, mess, sky
  const root = new THREE.Group(); root.name = 'den';
  const spots = {};
  for (const s of SPOTS) {
    const g = new THREE.Group(); g.position.set(ANCHOR[s][0], ANCHOR[s][1], ANCHOR[s][2]); root.add(g);
    spots[s] = { root: g, item: null, key: '', bounce: 0, wobble: 0, spin: null, jaw: null, flies: null, flat: s === 'rug' };
  }
  const sky = new THREE.Group(); sky.visible = false; root.add(sky);
  const stars = [], starSize = [], splats = [], foam = [];
  let glow = null, lampLit = null, lampDim = null;

  function build3d() {
    const ramp = mat(0xffffff).gradientMap;
    // Mess: a pool of eight splats, each with its own material so it can fade on its own. They are
    // made once and re-parented to every new stage Gob, so nothing here is ever thrown away.
    SPLAT_AT.forEach(([x, y], i) => {
      const m = new THREE.MeshToonMaterial({ color: i % 2 ? 0x7d8f2f : 0x6b4a2a, gradientMap: ramp, transparent: true });
      const g = new THREE.Group(), z = Math.sqrt(Math.max(0.01, 1 - x * x - y * y));
      g.position.set(x, y, z).multiplyScalar(1.03); g.lookAt(x * 2, y * 2, z * 2);
      P(g, geo.sphereLo, m, 0.2, 0.16, 0.05); P(g, geo.sphereLo, m, 0.09, 0.08, 0.04, 0.2, 0.1, 0);
      P(g, geo.sphereLo, m, 0.07, 0.07, 0.04, -0.15, -0.16, 0); P(g, geo.sphereLo, m, 0.05, 0.05, 0.03, 0.07, -0.24, 0);
      splats.push({ g, m, x, y, dirt: 0, on: false });
    });
    const foamMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
    for (let i = 0; i < FOAM_N; i++) { const m = new THREE.Mesh(geo.sphereLo, foamMat); m.visible = false; foam.push({ m, s: 0, to: 0, size: 0.17 + (i % 4) * 0.03 }); }
    // Night sky: stars and a moon far behind the platform, shown only when it is dark.
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false });
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 28; i++) { const s = 0.07 + rnd() * 0.09; stars.push(P(sky, geo.ico, starMat, s, s, s, (rnd() - 0.5) * 34, 2.6 + rnd() * 12, -11 - rnd() * 6)); starSize.push(s); }
    const moon = new THREE.Group(); moon.position.set(6.4, 7.2, -15); sky.add(moon);
    P(moon, geo.sphere, mat(0xfff3c4, { emissive: 0x9a8a4a }), 1.1, 1.1, 1.1);
    P(moon, geo.sphereLo, mat(0xe8d9a0, { emissive: 0x7a6a3a }), 0.26, 0.26, 0.1, -0.3, 0.3, 1.0);
    P(moon, geo.sphereLo, mat(0xe8d9a0, { emissive: 0x7a6a3a }), 0.16, 0.16, 0.08, 0.36, -0.2, 0.98);
    // Lamp light: one soft sprite, tinted to the lamp colour.
    lampLit = LAMP_COLS.map((c) => new THREE.Color(c).multiplyScalar(0.6).getHex());
    lampDim = LAMP_COLS.map((c) => new THREE.Color(c).multiplyScalar(0.22).getHex());
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g2 = c.getContext('2d');
    if (g2) {
      const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      glow.scale.set(2.8, 2.8, 1); root.add(glow);
    }
    ready3d = true;
  }
  const lampLevel = () => (asleep ? 1 : night ? 2 : 0);   // 0 off, 1 night-light, 2 glowing
  function spotKey(spot, idx) {
    const d = D();
    if (spot === 'lamp') return `${idx}|${d.lampHue}|${lampLevel()}`;
    return `${idx}|${d.found.includes(`${spot}5`) ? 1 : 0}`;
  }
  // how: 0 = quietly, 1 = with a bounce, 2 = a new arrival (dust puff and a bounce)
  function buildSpot(spot, idx, how) {
    if (!ready3d) return;
    const st = spots[spot], d = D(), key = spotKey(spot, idx);
    if (st.key !== key) {
      if (st.item) st.root.remove(st.item);   // shared geometry and materials: nothing to dispose
      const g = new THREE.Group();
      if (spot === 'lamp') {
        const lvl = lampLevel(), col = LAMP_COLS[d.lampHue % LAMP_HUES];
        (LAMPS[idx] || LAMPS[0])(g, lvl ? mat(col, { emissive: (lvl === 2 ? lampLit : lampDim)[d.lampHue % LAMP_HUES] }) : mat(col));
        if (glow) { const at = g.userData.glow || [0, 0.8]; glow.position.set(ANCHOR.lamp[0] + at[0], at[1], ANCHOR.lamp[2] + 0.1); glow.material.color.setHex(col); }
        glowTo = lvl === 2 ? 0.75 : lvl === 1 ? 0.32 : 0;
      } else if (spot === 'side') (SIDES[idx] || SIDES[0])(g, d.found.includes('side5'));
      else { (RUGS[idx] || RUGS[0])(g); if (d.found.includes('rug5')) buildCookie(g); }
      st.root.add(g); st.item = g; st.key = key;
      st.spin = g.userData.spin || null; st.jaw = g.userData.jaw || null; st.flies = g.userData.flies || null;
    }
    if (how) st.bounce = 1;
    if (how === 2 && game.fx) game.fx.burst(tmp.set(ANCHOR[spot][0], 0.25, ANCHOR[spot][2] + 0.3), DUST_COLS, spot === 'rug' ? 16 : 12, DUST);
  }
  function syncProps() { const d = D(); for (const s of SPOTS) buildSpot(s, d.decor[s].on, 0); }
  function applySky() {
    const dark = night || asleep;
    sky.visible = dark;
    if (dark !== skyDark && typeof game.setWorld === 'function') { skyDark = dark; game.setWorld(dark ? NIGHT : WORLDS[0]); }
  }
  function paintSplat(s) { s.m.opacity = s.dirt; s.g.scale.setScalar(0.55 + 0.45 * s.dirt); s.g.visible = s.dirt > 0.02; }
  function placeFoam(i, x, y) {
    const r2 = x * x + y * y;
    if (r2 > 0.85) { const k = Math.sqrt(0.85 / r2); x *= k; y *= k; }
    const f = foam[i];
    f.m.position.set(x, y, Math.sqrt(1 - x * x - y * y)).multiplyScalar(1.02);
    f.to = 1; foamBusy = true;
  }
  function presetFoam(from) { for (let i = from; i < FOAM_N; i++) { const a = i * 2.4, r = 0.2 + 0.68 * Math.sqrt(i / FOAM_N); placeFoam(i, Math.cos(a) * r, Math.sin(a) * r * 0.9 + 0.05); } }
  function stepFoam(dt) {
    foamBusy = false;
    for (let i = 0; i < FOAM_N; i++) {
      const f = foam[i];
      if (f.s === f.to) continue;
      f.s += (f.to - f.s) * Math.min(1, dt * 10);
      if (Math.abs(f.to - f.s) < 0.01) f.s = f.to; else foamBusy = true;
      f.m.visible = f.s > 0.01; f.m.scale.setScalar(Math.max(0.001, f.s * f.size));
    }
  }
  // The stage Gob is rebuilt every time the den appears, so mess and foam are put back on the new one.
  function attachMess(body) {
    const d = D();
    for (const s of splats) { s.on = false; s.dirt = 0; s.g.removeFromParent(); }
    for (const f of foam) { f.s = f.to = 0; f.m.visible = false; body.add(f.m); }
    foamBusy = false;
    if (d.mess > 0 && d.washStep === 0) {
      for (let k = 0; k < Math.min(d.mess, splats.length); k++) { const s = splats[(d.messSeed + k * 3) % splats.length]; s.on = true; s.dirt = 1; paintSplat(s); body.add(s.g); }
    } else if (d.mess > 0) {   // scrubbed but not rinsed yet: Gob waits in his foam
      presetFoam(0);
      for (const f of foam) { f.s = 1; f.m.visible = true; f.m.scale.setScalar(f.size); }
      foamBusy = false;
    }
  }
  function bindGob(gob) {
    boundGob = gob; eyeOk = false; boundHat = false;
    const u = gob && gob.userData;
    if (!u || !u.body) return;
    boundHat = !!u.hat;
    const c = u.eyes && u.eyes.children;
    if (c && c.length >= 6) {
      for (let i = 0; i < 6; i++) { const o = i * 6, m = c[i]; eb[o] = m.position.x; eb[o + 1] = m.position.y; eb[o + 2] = m.position.z; eb[o + 3] = m.scale.x; eb[o + 4] = m.scale.y; eb[o + 5] = m.scale.z; }
      eyeOk = true;
    }
    lookX = lookY = tilt = nod = 0;
    if (ready3d) attachMess(u.body);
  }
  function animSpot(st, dt, t) {
    let sc = 1, rz = 0, ry = 0, sq = 0;
    if (st.bounce > 0) { st.bounce = Math.max(0, st.bounce - dt * 1.8); const k = 1 - st.bounce; sc = Math.min(1, k * 5) * (1 + 0.28 * Math.sin(k * 10) * (1 - k)); }
    if (st.wobble > 0) {
      st.wobble = Math.max(0, st.wobble - dt * 1.6); const w = st.wobble;
      if (st.flat) { ry = Math.sin(w * 22) * 0.07 * w; sc *= 1 + Math.sin(w * 26) * 0.05 * w; } else { rz = Math.sin(w * 24) * 0.2 * w; sq = Math.sin(w * 30) * 0.08 * w; }
    }
    const r = st.root;
    r.scale.set(sc * (1 - sq), sc * (1 + sq), sc * (1 - sq)); r.rotation.z = rz; r.rotation.y = ry;
    if (st.spin) st.spin.rotation.y += dt * 0.9;
    if (st.jaw) { const c = Math.sin(t * 1.1); st.jaw.rotation.x = -(0.1 + (c > 0.9 ? (c - 0.9) * 5 : 0) + st.wobble * 0.5); }
    if (st.flies) for (let i = 0; i < st.flies.length; i++) { const f = st.flies[i]; f.position.y = f.userData.y0 + Math.sin(t * 2.1 + i * 1.9) * 0.035; }
  }

  // ---------------------------------------------------------------- DOM
  let dock = null, goalsBtn = null, badge = null, decorBtn = null, facesBtn = null, washBtn = null, bubble = null, bubbleTxt = null, card = null;
  let cardsEl = null, cardsList = null, cardsSub = null, decorEl = null, decorRows = null, decorHunt = null, facesEl = null;
  let washEl = null, wPad = null, wTool = null, wTitle = null, wStep1 = null, wStep2 = null, wBar = null, wHint = null, wExit = null;
  const viewIdx = { rug: 0, lamp: 0, side: 0 };   // which variant each Decor row is showing

  function section(id, cls, html) {
    let el = $(id);
    if (!el) { el = document.createElement('section'); el.id = id; app.appendChild(el); }
    el.className = cls; el.innerHTML = html;
    return el;
  }
  function roundBtn(open, icon, label) {
    const b = document.createElement('button');
    b.className = 'round'; b.dataset.open = open;
    b.innerHTML = `<span>${icon}</span><small>${label}</small>`;
    return b;
  }
  const coinChip = '<div class="chip"><span>🪙</span><b class="den-coins">0</b></div>';
  const showCoins = (el) => { if (el) for (const b of el.querySelectorAll('.den-coins')) b.textContent = save.coins | 0; };

  function buildDom() {
    if (!app) return;
    dock = $('dock2');
    if (!dock && home) { const hb = home.querySelector('.home-bottom'); if (hb) { dock = document.createElement('div'); dock.className = 'dock'; dock.id = 'dock2'; hb.insertBefore(dock, hb.firstChild); } }
    if (dock) {
      goalsBtn = roundBtn('den-cards', '📋', 'Goals');
      badge = document.createElement('i'); badge.className = 'badge den-badge'; badge.textContent = '!'; badge.style.display = 'none'; goalsBtn.appendChild(badge);
      decorBtn = roundBtn('den-decor', '🛋️', 'Decor');
      facesBtn = roundBtn('den-faces', '😜', 'Faces');
      washBtn = roundBtn('den-wash', '🧽', 'Wash'); washBtn.style.display = 'none';
      dock.append(goalsBtn, decorBtn, facesBtn, washBtn);
      goalsBtn.addEventListener('click', guard('open goals', () => drawCards()));
      decorBtn.addEventListener('click', guard('open decor', openDecor));
      facesBtn.addEventListener('click', guard('open faces', openFaces));
      washBtn.addEventListener('click', guard('open wash', startWash));
    }
    if (home) {
      bubble = document.createElement('div'); bubble.className = 'den-bubble'; bubble.id = 'den-bubble';
      bubble.setAttribute('aria-live', 'polite');
      bubbleTxt = document.createElement('span'); bubble.appendChild(bubbleTxt);
      home.appendChild(bubble);
      card = home.querySelector('.growth');
    }

    cardsEl = section('den-cards', 'screen modal', `<div class="sheet tall"><div class="sheet-head"><h2>Goals</h2>${coinChip}<button class="x" data-close aria-label="Close">✕</button></div><p class="sub den-sub"></p><div class="list den-list"></div></div>`);
    cardsList = cardsEl.querySelector('.den-list'); cardsSub = cardsEl.querySelector('.den-sub');
    cardsList.addEventListener('click', guard('goals', (e) => {
      const c = e.target.closest('[data-claim]'); if (c) { claim(c.dataset.claim); return; }
      const t = e.target.closest('[data-title]'); if (t) { const d = D(); d.title = d.title === t.dataset.title ? '' : t.dataset.title; persist(); drawCards(); }
    }));

    decorEl = section('den-decor', 'screen modal den-low', `<div class="sheet den-sheet"><div class="sheet-head"><h2>Decor</h2>${coinChip}<button class="x" data-close aria-label="Close">✕</button></div><div class="den-spots"></div><p class="sub den-hunt"></p></div>`);
    decorRows = decorEl.querySelector('.den-spots'); decorHunt = decorEl.querySelector('.den-hunt');
    decorRows.addEventListener('click', guard('decor', (e) => {
      const row = e.target.closest('[data-spot]'); if (!row) return;
      const spot = row.dataset.spot, n = DECOR[spot].items.length;
      const arrow = e.target.closest('[data-dir]');
      if (arrow) { viewIdx[spot] = (viewIdx[spot] + (+arrow.dataset.dir) + n) % n; buildSpot(spot, viewIdx[spot], 1); sfx.tick(); drawDecor(); return; }
      if (e.target.closest('[data-act]')) pickDecor(spot);
    }));

    facesEl = section('den-faces', 'screen modal den-low', `<div class="sheet den-sheet"><div class="sheet-head"><h2>Faces</h2><button class="x" data-close aria-label="Close">✕</button></div><div class="den-faces">${FACES.map((f) => `<button class="round den-face" data-face="${f.id}"><span>${f.icon}</span><small>${f.name}</small></button>`).join('')}</div></div>`);
    facesEl.addEventListener('click', guard('faces', (e) => {
      const b = e.target.closest('[data-face]'); if (!b) return;
      face = FACES.find((f) => f.id === b.dataset.face) || null; faceT = FACE_SECS;
      for (const o of facesEl.querySelectorAll('.den-face')) o.classList.toggle('den-on', o === b);
      sfx.squeak(); haptic(10);
    }));

    washEl = section('den-wash', 'screen den-wash', `<div class="den-pad"></div>
      <div class="den-wash-top"><div class="ribbon den-wash-title"></div><div class="den-steps"><span class="den-step">1 · Scrub</span><span class="den-step">2 · Rinse</span></div><div class="bar den-wash-bar"><i></i></div></div>
      <div class="den-tool den-idle">🧽</div>
      <div class="den-wash-bottom"><div class="den-wash-hint"></div><button class="btn small den-wash-exit" data-close>Later</button></div>`);
    wPad = washEl.querySelector('.den-pad'); wTool = washEl.querySelector('.den-tool'); wTitle = washEl.querySelector('.den-wash-title');
    [wStep1, wStep2] = washEl.querySelectorAll('.den-step'); wBar = washEl.querySelector('.den-wash-bar i');
    wHint = washEl.querySelector('.den-wash-hint'); wExit = washEl.querySelector('.den-wash-exit');
    wPad.addEventListener('pointerdown', guard('wash down', (e) => {
      if (wash.done || wash.busy) return;
      try { wPad.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      wash.down = true; wash.x = e.clientX; wash.y = e.clientY;
      wTool.classList.add('den-down'); wTool.classList.remove('den-idle'); moveTool();
      e.preventDefault();
    }));
    wPad.addEventListener('pointermove', guard('wash move', (e) => {
      if (!wash.down || wash.done || wash.busy) return;
      const dist = Math.min(gobR, Math.hypot(e.clientX - wash.x, e.clientY - wash.y));
      wash.x = e.clientX; wash.y = e.clientY; moveTool();
      if (wash.step === 1) scrub(dist);
    }));
    const lift = () => { wash.down = false; if (wTool) wTool.classList.remove('den-down'); };
    wPad.addEventListener('pointerup', lift); wPad.addEventListener('pointercancel', lift);

    // The pointer, for Gob's eyes. Touch counts only while the finger is down; the mouse while it is over the page.
    const seen = (e) => { ptrX = e.clientX; ptrY = e.clientY; ptrOn = true; };
    window.addEventListener('pointermove', seen, { passive: true });
    window.addEventListener('pointerdown', seen, { passive: true });
    const gone = (e) => { if (!e || e.pointerType !== 'mouse') ptrOn = false; };
    window.addEventListener('pointerup', gone, { passive: true });
    window.addEventListener('pointercancel', gone, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { ptrOn = false; });
    window.addEventListener('blur', () => { ptrOn = false; });
    window.addEventListener('resize', () => { layoutDirty = true; frames = 0; });
  }

  const homeOnly = () => !!home && home.classList.contains('on') && !washing && document.querySelectorAll('.screen.on').length === 1;
  function updateBadge() { if (badge) badge.style.display = readyCount(D()) ? 'grid' : 'none'; }

  // ---------------------------------------------------------------- Gob's speech bubble and wish
  function setBubble(text, cls) {
    if (!bubble) return;
    if (!text) { bubble.className = 'den-bubble'; bubbleText = ''; bubbleCls = ''; return; }
    if (text === bubbleText && cls === bubbleCls) { if (!bubble.classList.contains('den-show')) bubble.classList.add('den-show'); return; }
    bubbleText = text; bubbleCls = cls;
    bubbleTxt.textContent = text;
    bubble.className = `den-bubble ${cls}`; void bubble.offsetWidth; bubble.classList.add('den-show');
    layoutDirty = true;
  }
  function playCheer() {
    const g = cheers.shift();
    if (!g) { cheerBusy = false; showWish(); return; }
    cheerBusy = true;
    const yay = () => {
      setBubble(`${g.instant ? 'You just did that!' : g.yay}  +${g.coins} 🪙`, 'den-happy');
      if (typeof game.stageConfetti === 'function') game.stageConfetti();
      if (game.stage) game.stage.userData.squish = 1;
      sfx.coin(); haptic(20); refreshHome();
      bubbleTimer = setTimeout(guard('cheer', playCheer), 2600);
    };
    // A wish that was already done is shown first, so the thank-you makes sense.
    if (g.instant) { setBubble(g.ask, ''); bubbleTimer = setTimeout(guard('cheer', yay), 1500); } else yay();
  }
  function showWish() {
    if (!bubble || !homeOnly()) return;
    if (asleep) { cheerBusy = false; setBubble('z z z', 'den-zzz'); return; }
    if (lowView) { setBubble('', ''); return; }
    if (cheerBusy) return;
    const d = D(), out = ensureWish(d, ctxNow());
    if (out.granted.length) { pay(out); persist(); }
    if (cheers.length) { playCheer(); return; }
    setBubble(wishText(d.wish), '');
  }
  function syncHome() {
    const d = D();
    updateBadge();
    if (washBtn) {
      washBtn.style.display = d.mess > 0 ? '' : 'none';
      washBtn.firstChild.textContent = d.washStep ? '🚿' : '🧽'; washBtn.lastChild.textContent = d.washStep ? 'Rinse' : 'Wash';
    }
    showWish();
    layoutDirty = true;
  }
  // Where things are on screen. Runs when something changed, never every frame.
  function layout() {
    layoutDirty = false;
    const cam = game.camera;
    if (!cam) return;
    viewW = game.w || window.innerWidth; viewH = game.h || window.innerHeight;
    const sx = (v) => (v.x * 0.5 + 0.5) * viewW, sy = (v) => (-v.y * 0.5 + 0.5) * viewH;
    tmp.set(0, 1.45, 0).project(cam); gobSX = sx(tmp); gobSY = sy(tmp);
    tmp.set(0, 1, 0).project(cam); gobCX = sx(tmp); gobCY = sy(tmp);
    tmp.set(1, 1, 0).project(cam); gobR = Math.max(24, Math.abs(sx(tmp) - gobCX));
    if (!bubble || !bubbleText) return;
    const bh = bubble.offsetHeight + 12, bw = bubble.offsetWidth;
    const top = (card ? card.getBoundingClientRect().bottom : 60) + 8;
    tmp.set(0, boundHat ? 3.05 : 2.6, 0).project(cam);
    let x = sx(tmp), y = sy(tmp) - bh, side = false;
    if (y < top) {
      tmp.set(1.2, 1.9, 0).project(cam);
      const rx = sx(tmp) + 16;
      if (viewW - rx - 10 >= Math.max(150, bw)) { side = true; x = rx; y = Math.max(top + bh / 2, sy(tmp)); } else y = top;   // no room beside Gob: sit just under the card
    }
    if (!side) x = clamp(x, bw / 2 + 8, viewW - bw / 2 - 8);
    bubble.classList.toggle('den-side', side);
    bubble.style.left = `${Math.round(x)}px`; bubble.style.top = `${Math.round(y)}px`;
  }

  // ---------------------------------------------------------------- stamp cards
  function drawCards() {
    if (!cardsList) return;
    const d = D();
    showCoins(cardsEl);
    const word = bestTitle(d);
    cardsSub.textContent = word ? `You are the ${word} Gob. Tap a title to wear it.` : 'Just play. Fill a card, stamp it, get coins. No rush!';
    let html = '';
    for (const g of GOALS) {
      const v = goalView(d, g);
      let stamps = '';
      for (let i = 0; i < 3; i++) stamps += `<i class="den-stamp den-t${i}${i < v.got ? ' on' : ''}" title="${TIER_NAMES[i]}">★</i>`;
      const title = d.titles.includes(g.id) ? `<button class="den-title${d.title === g.id ? ' on' : ''}" data-title="${g.id}">“${g.title}”</button>` : '';
      const act = v.done ? '<span class="den-reward">All stamped!</span>'
        : v.ready ? `<button class="btn small primary den-claim" data-claim="${g.id}">Stamp! +${v.coins}</button>`
          : `<span class="den-reward">${TIER_NAMES[v.tier]} · 🪙 ${v.coins}${v.tier === TITLE_AT - 1 ? ` + “${g.title}”` : ''}</span>`;
      html += `<div class="item den-card${v.ready ? ' den-ready' : ''}${v.done ? ' den-done' : ''}" data-goal="${g.id}"><span class="big">${g.icon}</span><div class="den-card-main"><b>${g.say(v.target)}</b>`
        + `<div class="den-row"><div class="bar thin den-bar"><i style="width:${Math.round(v.pct * 100)}%"></i></div><span class="den-count">${v.done ? 'Done!' : `${v.shown}/${v.target}`}</span></div>`
        + `<div class="den-row"><span class="den-stamps">${stamps}</span>${title}${act}</div></div></div>`;
    }
    cardsList.innerHTML = html;
  }
  function claim(id) {
    const d = D(), r = claimTier(d, id);
    if (!r) return;
    save.coins = (save.coins | 0) + r.coins; persist();
    const keep = cardsList.scrollTop;
    drawCards(); cardsList.scrollTop = keep;
    const cardEl = cardsList.querySelector(`[data-goal="${id}"]`);
    if (cardEl) { cardEl.classList.add('den-thud'); const st = cardEl.querySelector(`.den-t${r.tier}`); if (st) st.classList.add('den-slam'); }
    setTimeout(() => { sfx.impact(0.5); haptic(45); }, 260);   // the stamp lands
    setTimeout(() => sfx.coin(), 480);
    if (r.title) setTimeout(() => toast(`🏷️ New title: the ${r.title} Gob!`), 700);
    updateBadge();
  }

  // ---------------------------------------------------------------- decor
  function openDecor() {
    const d = D();
    for (const s of SPOTS) viewIdx[s] = d.decor[s].on;
    if (asleep) setAsleep(false, true);
    lowView = true; setBubble('', '');
    if (app) app.classList.add('den-lowview');
    drawDecor();
  }
  function drawDecor() {
    if (!decorRows) return;
    const d = D();
    showCoins(decorEl);
    let html = '';
    for (const s of SPOTS) {
      const def = DECOR[s], i = viewIdx[s], it = def.items[i], slot = d.decor[s], on = slot.on === i, own = slot.own.includes(i);
      const act = on ? '<button class="btn small den-act" data-act disabled>✓</button>' : own ? '<button class="btn small den-act" data-act>Use</button>' : `<button class="btn small primary den-act" data-act>🪙 ${it.cost}</button>`;
      html += `<div class="den-spot" data-spot="${s}"><button class="den-arrow" data-dir="-1" aria-label="Previous ${def.name}">◀</button>`
        + `<div class="den-spot-mid"><b>${def.icon} ${it.name}</b><small>${i + 1} of ${def.items.length} · ${on ? 'In the den' : own ? 'Yours' : 'Trying it on'}</small></div>`
        + `<button class="den-arrow" data-dir="1" aria-label="Next ${def.name}">▶</button>${act}</div>`;
    }
    decorRows.innerHTML = html;
    const n = d.found.filter((f) => f.endsWith('5')).length;
    decorHunt.textContent = n >= SPOTS.length ? '⭐ You found every den secret!' : `🔎 Den secrets: ${n} of ${SPOTS.length}. Try tapping things!`;
  }
  function pickDecor(spot) {
    const d = D(), i = viewIdx[spot], was = d.decor[spot].on;
    if (was === i) return;
    const r = decorPick(d, spot, i, save.coins);
    if (!r.ok) { sfx.deny(); toast(`Need ${r.need} more coins`); return; }
    if (r.bought) { save.coins = (save.coins | 0) - r.cost; sfx.buy(); haptic(40); } else { sfx.jump(); haptic(15); }
    persist();
    buildSpot(spot, i, 2);
    drawDecor();
  }
  function openFaces() {
    if (asleep) setAsleep(false, true);
    lowView = true; setBubble('', '');
    if (app) app.classList.add('den-lowview');
    if (facesEl) for (const o of facesEl.querySelectorAll('.den-face')) o.classList.remove('den-on');
  }

  // ---------------------------------------------------------------- tap secrets and sleep
  function setAsleep(v, quiet) {
    if (asleep === v) return;
    asleep = v;
    if (v) face = null;
    applySky(); buildSpot('lamp', D().decor.lamp.on, 0);
    if (!quiet) { if (v) sfx.tick(); else sfx.squeak(); }
    cheerBusy = false; clearTimeout(bubbleTimer);
    showWish();
  }
  // Which prop a tap (0..1 screen fractions) lands on: 'lamp', 'side', 'rug' or null. Gob wins over the rug.
  function propAt(p) {
    if (!ready3d || !p || !game.camera) return null;
    ndc.set(p.x * 2 - 1, 1 - p.y * 2); caster.setFromCamera(ndc, game.camera);
    const r = caster.ray;
    for (const s of ['lamp', 'side']) {
      const a = ANCHOR[s];
      if (r.distanceSqToSegment(tmp.set(a[0], 0.3, a[2]), tmp2.set(a[0], 1.4, a[2])) < 0.36) return s;
    }
    if (r.distanceSqToPoint(tmp.set(0, 1.05, 0)) < 1.05) return null;
    if (r.direction.y < -0.0001) {
      const k = (0.03 - r.origin.y) / r.direction.y, x = r.origin.x + r.direction.x * k, z = r.origin.z + r.direction.z * k - ANCHOR.rug[2];
      if (k > 0 && (x / 1.75) * (x / 1.75) + (z / 1.3) * (z / 1.3) < 1) return 'rug';
    }
    return null;
  }
  function discover(id) {
    const d = D();
    if (d.found.includes(id)) return false;
    d.found.push(id); persist(); toast(FOUND_TOAST[id] || '⭐ Den secret found!');
    return true;
  }
  function tapProp(spot) {
    const d = D(), now = Date.now(), st = spots[spot];
    tapN = spot === tapSpot && now - tapAt < 1500 ? tapN + 1 : 1; tapSpot = spot; tapAt = now;
    st.wobble = 1; haptic(8);
    if (tapN >= 5) {   // the lasting change
      tapN = 0;
      if (spot === 'lamp') { d.lampHue = (d.lampHue + 1) % LAMP_HUES; if (asleep) setAsleep(false, true); }
      if (!discover(`${spot}5`)) persist();
      sfx.secret(); haptic(40);
      buildSpot(spot, d.decor[spot].on, 1);
      if (game.fx) game.fx.burst(tmp.set(ANCHOR[spot][0], spot === 'rug' ? 0.3 : 1.1, ANCHOR[spot][2] + 0.4), spot === 'lamp' ? LAMP_COLS : SPARK_COLS, 18, PETAL);
      return;
    }
    if (tapN === 3) { if (spot === 'lamp') sfx.gate(); else if (spot === 'side') sfx.rush(); else sfx.prank(); discover(`${spot}3`); }
    else if (spot !== 'lamp') sfx.squeak();
    if (spot === 'lamp') setAsleep(!asleep, tapN === 3);
  }
  function petted(n) {
    if (asleep) setAsleep(false, true);
    track('pet', n);
  }

  // ---------------------------------------------------------------- wash mode
  function moveTool() { if (wTool) wTool.style.transform = `translate3d(${Math.round(wash.x)}px,${Math.round(wash.y)}px,0)`; }
  function setBar(p) { const pct = Math.round(p * 100); if (pct !== wash.pct && wBar) { wash.pct = pct; wBar.style.width = `${pct}%`; } }
  function drawWash() {
    if (!washEl) return;
    const s = wash.step, done = wash.done;
    wTitle.textContent = done ? 'SQUEAKY CLEAN!' : s === 1 ? 'SCRUB-A-DUB!' : 'RINSE TIME!';
    wStep1.className = `den-step${s === 1 && !done ? ' on' : ' done'}`;
    wStep2.className = `den-step${done ? ' done' : s === 2 ? ' on' : ''}`;
    wHint.textContent = done ? '' : s === 1 ? 'Rub the sponge on Gob!' : 'Hold the shower over Gob!';
    wTool.textContent = s === 1 ? '🧽' : '🚿'; wTool.style.display = done ? 'none' : '';
    wExit.textContent = done ? 'Yay!' : 'Later'; wExit.className = done ? 'btn primary den-wash-exit' : 'btn small den-wash-exit';
    wash.pct = -1; setBar(wash.prog);
  }
  function startWash() {
    const d = D();
    if (!washEl) return;
    if (d.mess <= 0) {   // nothing to wash: never leave the empty wash screen up
      setTimeout(guard('wash close', () => { if (washEl.classList.contains('on') && !washing && wExit) wExit.click(); }), 0);
      return;
    }
    if (asleep) setAsleep(false, true);
    face = null; washing = true;
    wash.step = d.washStep ? 2 : 1; wash.prog = 0; wash.down = false; wash.done = false; wash.busy = false; wash.acc = 0; wash.foam = 0; wash.ticks = 0;
    if (app) app.classList.add('den-washing');
    layout();
    wash.x = viewW / 2; wash.y = Math.min(viewH - 150, gobCY + gobR * 2.3); moveTool(); wTool.classList.add('den-idle'); wTool.classList.remove('den-down');
    drawWash();
  }
  function washCoin(label) {
    save.coins = (save.coins | 0) + WASH_COINS;
    sfx.coin(); haptic(25);
    if (typeof game.petStage === 'function') game.petStage();
    if (game.fx) game.fx.pop(label, tmp.set(0, 2.3, 0.5), 'big gold');
  }
  function scrub(dist) {
    const dx = wash.x - gobCX, dy = wash.y - gobCY;
    if (dx * dx + dy * dy > gobR * gobR * 1.45) return;   // the sponge is off Gob
    const nx = clamp(dx / gobR, -0.95, 0.95), ny = clamp(-dy / gobR, -0.95, 0.95);
    wash.prog = Math.min(1, wash.prog + dist / (gobR * SCRUB_LEN));
    wash.acc += dist;
    if (wash.acc > gobR * 0.9) {
      wash.acc = 0;
      if (wash.foam < FOAM_N) placeFoam(wash.foam++, nx, ny);
      if (game.fx) game.fx.burst(tmp.set(nx, 1 + ny, 0.95), SUDS_COLS, 2, SUDS);
      if (wash.ticks++ % 2 === 0) { sfx.squeak(); haptic(6); }
      if (game.stage) game.stage.userData.squish = Math.max(game.stage.userData.squish || 0, 0.45);
    }
    const cap = (1 - wash.prog) * 1.5;
    for (const s of splats) {
      if (!s.on) continue;
      const ex = nx - s.x, ey = ny - s.y;
      if (ex * ex + ey * ey < 0.3) s.dirt -= dist / (gobR * 3);
      s.dirt = clamp(Math.min(s.dirt, cap), 0, 1); paintSplat(s);
    }
    setBar(wash.prog);
    if (wash.prog >= 1) scrubDone();
  }
  function scrubDone() {
    const d = D();
    wash.busy = true; wash.down = false;
    for (const s of splats) { s.dirt = 0; paintSplat(s); }
    presetFoam(wash.foam); wash.foam = FOAM_N;
    d.washStep = 1; washCoin(`+${WASH_COINS} 🪙`); persist();
    if (wStep1) wStep1.className = 'den-step done';
    setTimeout(guard('wash step', () => {
      if (!washing) return;
      wash.step = 2; wash.prog = 0; wash.busy = false; wash.acc = 0; wash.ticks = 0;
      wash.x = viewW / 2; wash.y = Math.max(120, gobCY - gobR * 2.4); moveTool();
      wTool.classList.add('den-idle'); wTool.classList.remove('den-down');
      drawWash();
    }), 800);
  }
  function rinse(dt) {
    wash.prog = Math.min(1, wash.prog + dt / RINSE_SECS);
    wash.acc += dt;
    if (wash.acc > 0.06) {
      wash.acc = 0;
      tmp.set(clamp((wash.x - gobCX) / gobR, -1.2, 1.2), 1 + clamp((gobCY - wash.y) / gobR, 0.2, 3.2), 0.8);
      if (game.fx) game.fx.burst(tmp, DROP_COLS, 2, DROP);
      if (wash.ticks++ % 3 === 0) sfx.tick();
    }
    const keep = Math.ceil((1 - wash.prog) * FOAM_N);
    for (let i = keep; i < FOAM_N; i++) if (foam[i].to) { foam[i].to = 0; foamBusy = true; }
    if (game.stage) game.stage.userData.squish = Math.max(game.stage.userData.squish || 0, 0.2);
    setBar(wash.prog);
    if (wash.prog >= 1) washDone();
  }
  function washDone() {
    wash.done = true; wash.down = false;
    washCoin(`+${WASH_COINS} 🪙`);
    track('wash', 1);   // clears the mess, counts the bath, may grant "Bath time, please!"
    sfx.perfect();
    if (game.fx) game.fx.burst(tmp.set(0, 1.3, 0.6), SPARK_COLS, 30, SPARK);
    face = FACES[6]; faceT = FACE_SECS;   // proud
    drawWash();
  }

  // ---------------------------------------------------------------- game events
  function onShown() {
    denRef = ensureDen(save);
    washing = false; lowView = false; face = null; frames = 0; layoutDirty = true;
    clearTimeout(bubbleTimer); cheerBusy = false;
    if (app) app.classList.remove('den-washing', 'den-lowview');
    if (ready3d) {
      if (game.stage && root.parent !== game.stage) game.stage.add(root);
      if (game.camLook) lookLow = game.camLook.y - 0.8;
      bindGob(game.stageGob);
      night = isNight(); skyDark = false;   // showStage has just put the day sky back
      syncProps(); applySky();
    }
    if (hasDom) setTimeout(guard('home', syncHome), 0);   // the home screen is switched on right after this event
  }
  function onFrame(e) {
    const gob = game.stageGob;
    if (!ready3d || !gob) return;
    if (gob !== boundGob) bindGob(gob);
    const u = gob.userData, body = u.body, dt = e.dt, t = e.t;
    if (!body) return;

    const pets = save.pets | 0;   // ui.js counts pets in the save; watching it needs no extra wiring
    if (pets !== petsSeen) { const n = pets - petsSeen; petsSeen = pets; if (n > 0) petted(n); }
    if (frames < 9) frames++;
    if (layoutDirty && frames > 2) layout();
    if (lowView && game.camLook) game.camLook.y += (lookLow - game.camLook.y) * Math.min(1, dt * 7);

    animSpot(spots.rug, dt, t); animSpot(spots.lamp, dt, t); animSpot(spots.side, dt, t);
    if (sky.visible) for (let i = 0; i < stars.length; i++) stars[i].scale.setScalar(starSize[i] * (1 + 0.35 * Math.sin(t * 2.3 + i * 1.7)));
    if (glow) { glowNow += (glowTo - glowNow) * Math.min(1, dt * 5); glow.material.opacity = glowNow * (0.9 + 0.1 * Math.sin(t * 3.1)); glow.visible = glowNow > 0.01; }
    if (foamBusy) stepFoam(dt);

    // Gob. The game's idle animation has already run this frame, so everything here is set outright
    // from stored base values and never accumulated.
    let tiltTo = 0, nodTo = 0, lx = 0, ly = 0, pupilK = 1, winkK = 1, spin = 0, follow = true;
    if (washing) {
      gob.rotation.y = 0; gob.position.y = 1;
      if (wash.down && !wash.done && !wash.busy) {
        const over = Math.abs(wash.x - gobCX) < gobR * 1.3 && wash.y < gobCY + gobR * 0.7 && wash.y > gobCY - gobR * 3.6;
        if (over && wash.step === 2) rinse(dt);
        if (over) { u.eyes.scale.y = wash.step === 2 ? 0.3 : 0.6; u.open = 0.7; }
      }
    } else if (asleep) {
      follow = false;
      const br = Math.sin(t * 1.4) * 0.03;   // slow breathing
      gob.position.y = 0.96; gob.rotation.y = 0.2;
      body.scale.set(1.04 - br, 0.92 + br, 1.04 - br);
      u.eyes.scale.y = 0.07; u.open = 0.08; u.mouth.scale.y = 0.06 + (0.08 + br) * 0.42;
      tiltTo = 0.07;
    }
    if (face) {
      faceT -= dt;
      if (faceT <= 0) face = null;
      else {
        const F = face, k = Math.min(1, (FACE_SECS - faceT) * 6, faceT * 3);
        follow = false;
        u.open = F.open; u.mouth.scale.y = 0.06 + (0.25 + (F.open - 0.25) * k) * 0.42;
        u.eyes.scale.y = 1 + (F.eye - 1) * k;
        body.scale.y *= 1 + (F.sy - 1) * k;
        gob.rotation.y *= 1 - k;
        tiltTo = F.tilt * k + (F.spin ? Math.sin(t * 7) * 0.2 * k : 0); nodTo = F.nod * k;
        lx = F.px * k; ly = F.py * k; pupilK = 1 + (F.pupil - 1) * k; winkK = 1 - F.wink * 0.88 * k; spin = F.spin * k;
      }
    }
    const ease = Math.min(1, dt * 9);
    tilt += (tiltTo - tilt) * ease; nod += (nodTo - nod) * ease;
    body.rotation.z = tilt; body.rotation.x = nod;

    // Eyes follow the finger, and drift back when it leaves.
    let tx = 0, ty = 0;
    if (follow && ptrOn) { tx = clamp((ptrX - gobSX) / (viewW * 0.3), -1, 1) * 0.085; ty = clamp((gobSY - ptrY) / (viewH * 0.2), -1, 1) * 0.07; }
    const ek = Math.min(1, dt * (follow && ptrOn ? 12 : 4));
    lookX += (tx - lookX) * ek; lookY += (ty - lookY) * ek;
    if (eyeOk) {
      const c = u.eyes.children;
      for (let i = 0; i < 2; i++) {
        const o = i * 18, white = c[i * 3], pupil = c[i * 3 + 1], glint = c[i * 3 + 2], wk = i === 0 ? winkK : 1;
        let ox = lookX + lx, oy = lookY + ly;
        if (spin) { const a = t * 9 + i * Math.PI; ox = Math.cos(a) * 0.07 * spin; oy = Math.sin(a) * 0.06 * spin; }
        white.scale.y = eb[o + 4] * wk;
        pupil.position.x = eb[o + 6] + ox; pupil.position.y = eb[o + 7] + oy;
        pupil.scale.set(eb[o + 9] * pupilK, eb[o + 10] * pupilK * wk, eb[o + 11]);
        glint.position.x = eb[o + 12] + ox * 1.1; glint.position.y = eb[o + 13] + oy * 1.1; glint.scale.y = eb[o + 16] * wk;
      }
    }
  }
  function onTap(p) {
    if (!homeOnly()) return;
    const spot = propAt(p);
    if (spot) tapProp(spot);
  }
  function onResult(r) {
    asleep = false;
    const out = denEvent(D(), 'result', r, ctxNow(r));
    pay(out); persist();
  }
  function track(event, n = 1) {
    const out = denEvent(D(), event, { n }, ctxNow());
    pay(out); persist();
    if (hasDom) { updateBadge(); if (out.granted.length && homeOnly()) showWish(); }
  }

  try {
    if (hasDom && app) { build3d(); buildDom(); }
  } catch (err) { oops('init', err); }
  if (game && typeof game.on === 'function') {
    game.on('stageShown', guard('stageShown', onShown));
    game.on('stageFrame', (e) => { try { onFrame(e); } catch (err) { oops('stageFrame', err); } });
    game.on('stageTap', guard('stageTap', onTap));
    game.on('result', guard('result', onResult));
  }
  if (game && game.stage && game.stageGob && game.mode === 'stage') guard('first show', onShown)();   // the den may already be showing

  return {
    // Count something the result payload does not carry: den.track('party'), den.track('pet', 2)...
    track: guard('track', track),
    // Best earned title word for captions, or ''.
    titleWord: () => { try { return bestTitle(D()); } catch (err) { oops('titleWord', err); return ''; } },
    // 'lamp' | 'side' | 'rug' | null for a stageTap payload, so the pet handler can skip taps on props.
    propAt: guard('propAt', propAt),
    isAsleep: () => asleep,
    refresh: guard('refresh', () => { if (hasDom) syncHome(); }),
  };
}
