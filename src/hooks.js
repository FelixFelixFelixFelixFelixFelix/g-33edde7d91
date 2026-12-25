// The come-back hooks: three daily missions and a chest, a play streak with freezes, the C-H-A-D letter
// hunt, one free lucky spin a day, and Chad's rank. Pure logic: no DOM and no three.js, so it runs in Node.
// House rules: nothing is taken away while the player is gone (a missed day only resets the streak count),
// nothing costs real money, and every reward is shown before it is earned.
import { save, persist } from './save.js';

export const WORD = 'CHAD';
export const FREEZE_COST = 300, FREEZE_MAX = 2;
export const RANKS = ['Snack Roller', 'Street Sweeper', 'Park Gobbler', 'Traffic Jammer', 'House Hoover', 'Block Buster', 'Tower Toppler', 'City Swallower', 'World Glugger', 'MEGA Chad'];

// Missions: what to count from a finished run. `max` missions take the best single run, the rest add up.
const POOL = [
  { id: 'gulps', label: (n) => `Glug ${n} things`, need: [250, 400, 600], get: (r) => r.out },
  { id: 'gems', label: (n) => `Grab ${n} crystals`, need: [120, 200, 300], get: (r) => r.city.gems || 0 },
  { id: 'levels', label: (n) => `Finish ${n} levels`, need: [3, 4, 5], get: () => 1 },
  { id: 'stars3', label: (n) => `Get 3 stars ${n} times`, need: [2, 3, 4], get: (r) => (r.stars === 3 ? 1 : 0) },
  { id: 'person', label: (n) => `Glug ${n} people`, need: [25, 40, 60], get: (r) => (r.city.cats || {}).person || 0 },
  { id: 'critter', label: (n) => `Glug ${n} animals`, need: [30, 45, 60], get: (r) => (r.city.cats || {}).critter || 0 },
  { id: 'vehicle', label: (n) => `Glug ${n} cars and trucks`, need: [12, 20, 30], get: (r) => (r.city.cats || {}).vehicle || 0 },
  { id: 'building', label: (n) => `Glug ${n} buildings`, need: [15, 25, 40], get: (r) => (r.city.cats || {}).building || 0 },
  { id: 'landmark', label: (n) => `Glug ${n} landmarks`, need: [2, 3, 3], get: (r) => (r.city.landmark ? 1 : 0) },
  { id: 'minigame', label: (n) => `Win ${n} landmark hunt${n > 1 ? 's' : ''}`, need: [1, 2, 2], get: (r) => (r.city.bonusDone ? 1 : 0) },
  { id: 'size', label: (n) => `Reach ${n} m in one level`, need: [30, 60, 100], max: true, get: (r) => Math.floor(r.city.size || 0) },
  { id: 'finds', label: (n) => `Find ${n} new Glugpedia thing${n > 1 ? 's' : ''}`, need: [1, 2, 3], get: (r) => (r.city.finds || []).length },
];
const MISSION_COINS = [100, 150, 200], CHEST = { coins: 300, keys: 1 }, WORD_PRIZE = { coins: 250, keys: 1 };
export const SPIN = [ // the wheel, in order round the dial; w = how often it lands there
  { icon: '🪙', text: '50', coins: 50, w: 26 }, { icon: '🪙', text: '150', coins: 150, w: 16 }, { icon: '🔑', text: 'Key', keys: 1, w: 12 }, { icon: '🪙', text: '75', coins: 75, w: 22 },
  { icon: '🧊', text: 'Streak saver', freeze: 1, w: 8 }, { icon: '🪙', text: '250', coins: 250, w: 9 }, { icon: '🪙', text: '100', coins: 100, w: 20 }, { icon: '💰', text: '500', coins: 500, w: 3 },
];

// The weekly event: a themed week (that kind of thing counts triple) with a prize track that resets every Monday.
export const THEMES = [
  { id: 'critter', name: 'Animal Week', icon: '🐾', what: 'animals' }, { id: 'vehicle', name: 'Traffic Week', icon: '🚗', what: 'cars and trucks' },
  { id: 'person', name: 'People Week', icon: '🧍', what: 'people' }, { id: 'building', name: 'Building Week', icon: '🏠', what: 'buildings' }, { id: 'gems', name: 'Crystal Week', icon: '💎', what: 'crystals' },
];
export const TRACK = [{ at: 300, coins: 150 }, { at: 900, coins: 250 }, { at: 2000, coins: 100, keys: 1 }, { at: 3500, coins: 500 }, { at: 6000, coins: 300, keys: 2 }, { at: 10000, coins: 1500, freeze: 1 }];
const weekOf = (day) => Math.floor((day + 3) / 7); // weeks run Monday to Sunday
export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
const fresh = () => ({ day: 0, missions: [], chest: false, streak: 0, best: 0, lastPlay: 0, freezes: 0, spinDay: 0, letters: 0, words: 0, xp: 0, rank: 0, froze: 0, week: 0, evPts: 0, evClaimed: 0, bestSize: {} });

/** today's state; rolls over to a new set of missions and a new letter hunt when the day changes */
export function hooks(now = today()) {
  const h = save.hooks || (save.hooks = fresh());
  for (const [k, v] of Object.entries(fresh())) if (h[k] === undefined) h[k] = v;
  if (h.day !== now) {
    let seed = (now * 2654435761) >>> 0; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const bag = [...POOL], hard = Math.min(2, Math.floor((save.level || 0) / 12)); // bigger asks once the player is further in
    h.missions = [0, 1, 2].map((i) => { const m = bag.splice(Math.floor(rnd() * bag.length), 1)[0]; return { id: m.id, need: m.need[Math.min(2, Math.max(0, hard + i - 1))], have: 0, done: false, coins: MISSION_COINS[i] }; });
    h.day = now; h.chest = false; h.letters = 0;
  }
  if (h.week !== weekOf(now)) { h.week = weekOf(now); h.evPts = 0; h.evClaimed = 0; }
  return h;
}
export const missionLabel = (m) => { const p = POOL.find((x) => x.id === m.id); return p ? p.label(m.need) : m.id; };
export const rankNeed = (rank) => 200 + rank * 120;
export const rankName = (rank) => RANKS[Math.min(RANKS.length - 1, Math.floor(rank / 3))];
export const streakBonus = (streak) => Math.min(0.5, Math.max(0, streak - 1) * 0.05); // +5% coins per day in a row, up to +50%
/** the letter the next level hides, or null when today's word is done */
export const nextLetter = () => { const h = hooks(); return h.letters < WORD.length ? WORD[h.letters] : null; };
/** this week's event: its theme, points, the prize track and how long is left */
export function event(now = today()) {
  const h = hooks(now), theme = THEMES[h.week % THEMES.length], next = TRACK[h.evClaimed];
  return { theme, pts: h.evPts, claimed: h.evClaimed, next, ready: !!next && h.evPts >= next.at, daysLeft: 7 - ((now + 3) % 7) };
}
/** take the next prize on the event track, if it has been reached */
export function claimEvent() {
  const h = hooks(), p = TRACK[h.evClaimed]; if (!p || h.evPts < p.at) return null;
  h.evClaimed++; save.coins += p.coins || 0; save.keys += p.keys || 0; h.freezes = Math.min(FREEZE_MAX, h.freezes + (p.freeze || 0)); persist(); return p;
}
/** the biggest the ball has ever been at the end of this level, in metres across (0 = never played) */
export const bestSize = (index) => (hooks().bestSize || {})[index] || 0;
const metres = (d) => (d < 10 ? `${d.toFixed(1)} m` : `${Math.round(d)} m`);
/** is something waiting to be claimed? (the badge on the Daily button) */
export function waiting() { const h = hooks(); return h.spinDay !== h.day || (!h.chest && h.missions.every((m) => m.done)) || event().ready; }

/** A level was finished: count the streak, missions and rank. Returns extra result rows; their coins are already banked. */
export function onResult(r, now = today()) {
  const h = hooks(now), rows = [], city = r.city || {}; r = { ...r, city };
  // the streak: one more day in a row; a missed day burns a freeze if there is one
  if (h.lastPlay !== now) {
    const gap = h.lastPlay ? now - h.lastPlay - 1 : 0;
    if (!h.lastPlay || gap < 0) h.streak = 1;
    else if (gap === 0) h.streak++;
    else if (h.freezes >= gap) { h.freezes -= gap; h.streak++; h.froze = gap; }
    else h.streak = 1;
    h.lastPlay = now; h.best = Math.max(h.best, h.streak);
    if (h.streak > 1) rows.push({ label: `🔥 ${h.streak} days in a row!`, value: h.froze ? '🧊 saved' : '', coins: 0 });
  }
  const bonus = Math.round((r.coins || 0) * streakBonus(h.streak));
  if (bonus > 0) rows.push({ label: `Streak bonus 🔥${h.streak}`, value: `+${Math.round(streakBonus(h.streak) * 100)}%`, coins: bonus });
  for (const m of h.missions) {
    if (m.done) continue;
    const p = POOL.find((x) => x.id === m.id); if (!p) continue;
    const got = p.get(r) || 0;
    m.have = Math.min(m.need, p.max ? Math.max(m.have, got) : m.have + got);
    if (m.have >= m.need) { m.done = true; rows.push({ label: `Daily mission: ${p.label(m.need)}`, value: '✔', coins: m.coins }); }
    else if (got > 0) rows.push({ label: `Mission: ${p.label(m.need)}`, value: `${m.have}/${m.need}`, coins: 0 });
  }
  // beat your best: every level remembers the biggest you have ever finished it
  { const size = city.size || 0, prev = h.bestSize[r.index] || 0;
    if (size > prev * 1.001) { h.bestSize[r.index] = Math.round(size * 100) / 100; if (prev) rows.push({ label: `NEW RECORD! ${metres(size)} (was ${metres(prev)})`, value: '🏆', coins: 25 }); } }
  // the weekly event: every glug is a point, and this week's kind of thing counts triple
  { const th = THEMES[h.week % THEMES.length], themed = th.id === 'gems' ? (city.gems || 0) : ((city.cats || {})[th.id] || 0), pts = (r.out || 0) + themed * 2, was = h.evPts;
    h.evPts += pts;
    if (pts > 0) rows.push({ label: `${th.icon} ${th.name}`, value: `+${pts} pts`, coins: 0 });
    const nx = TRACK[h.evClaimed]; if (nx && was < nx.at && h.evPts >= nx.at) rows.push({ label: `${th.icon} Event prize ready!`, value: '🎁 Daily', coins: 0 }); }
  // Chad's rank: every thing glugged is a point
  h.xp += r.out || 0;
  while (h.xp >= rankNeed(h.rank)) {
    h.xp -= rankNeed(h.rank); h.rank++;
    const key = h.rank % 5 === 0;
    if (key) save.keys += 1;
    rows.push({ label: `RANK UP! ${h.rank + 1} · ${rankName(h.rank)}`, value: key ? '🔑 +1' : '⬆', coins: 80 + h.rank * 15 });
  }
  save.coins += rows.reduce((n, x) => n + x.coins, 0);
  persist();
  return rows;
}
/** the chest for finishing all three missions */
export function claimChest() {
  const h = hooks(); if (h.chest || !h.missions.every((m) => m.done)) return null;
  h.chest = true; save.coins += CHEST.coins; save.keys += CHEST.keys; persist(); return CHEST;
}
/** a letter was picked up in a level; returns { letter, done, prize } */
export function gotLetter() {
  const h = hooks(); if (h.letters >= WORD.length) return null;
  const letter = WORD[h.letters++], done = h.letters >= WORD.length;
  if (done) { h.words++; save.coins += WORD_PRIZE.coins; save.keys += WORD_PRIZE.keys; }
  persist();
  return { letter, done, prize: done ? WORD_PRIZE : null, have: h.letters };
}
/** the free spin: returns { index, prize } or null when today's is used */
export function spin(rnd = Math.random) {
  const h = hooks(); if (h.spinDay === h.day) return null;
  let roll = rnd() * SPIN.reduce((n, s) => n + s.w, 0), index = 0;
  for (let i = 0; i < SPIN.length; i++) { roll -= SPIN[i].w; if (roll <= 0) { index = i; break; } }
  let prize = SPIN[index];
  if (prize.freeze && h.freezes >= FREEZE_MAX) { index = 1; prize = SPIN[1]; } // already holding the most freezes: coins instead
  h.spinDay = h.day; save.coins += prize.coins || 0; save.keys += prize.keys || 0; h.freezes += prize.freeze || 0;
  persist();
  return { index, prize };
}
export function buyFreeze() {
  const h = hooks(); if (h.freezes >= FREEZE_MAX || save.coins < FREEZE_COST) return false;
  save.coins -= FREEZE_COST; h.freezes++; persist(); return true;
}
