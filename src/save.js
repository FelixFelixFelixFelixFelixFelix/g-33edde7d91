// Player profile, persisted in localStorage.
import { EVOLVE_XP, FORMS, STAGE2, STAGE3, DAILY, SECRETS, BALLS, OUTFITS, citiesCleared } from './data.js';

const KEY = 'gulpopolis.save.v1';
const fresh = () => ({
  coins: 0, tokens: 0, keys: 0, level: 0, stars: {}, splats: 0, runs: 0,
  form: 'gobling', xp: 0, diet: { plain: 0, spicy: 0, sweet: 0, frosty: 0 },
  album: ['gobling'], hats: ['none'], hat: 'none', balls: ['glass'], ball: 'glass', outfits: ['classic'], outfit: 'classic', secrets: [], pets: 0, generation: 1,
  daily: { last: '', streak: 0 }, seenComic: false,
  settings: { sfx: true, music: true, haptics: true, calm: false, musicVol: 1, sfxVol: 1 },
  list: 30, // which level list the star and level numbers refer to
  gulpedia: {}, gulpTotal: 0,
  den: null, // goals, wishes, decor (see den.js); listed here so Reset progress wipes it too
});

export const save = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign(fresh(), upgrade(JSON.parse(raw)));
  } catch (e) { /* private mode or corrupt save: start fresh */ }
  return fresh();
}
// Version 0.3 grew the level list from 22 to 30 and put new levels in between. A save from before that
// has no `list` field: move its stars and its place to where those same levels sit now.
function upgrade(old) {
  if (old.list) return old;
  // Kept inside the function: this runs while the module is still loading, before any later `const` exists.
  const OLD_TO_NEW = [0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 12, 14, 16, 17, null, 19, 20, 21, 23, 26, 28, 29];
  const stars = {};
  for (const [k, v] of Object.entries(old.stars || {})) {
    const i = +k, to = i < 22 ? OLD_TO_NEW[i] : i + 8; // generated levels just shift along
    if (to !== null && to !== undefined) stars[to] = Math.max(stars[to] || 0, v);
  }
  const at = old.level | 0;
  let level = at >= 22 ? at + 8 : OLD_TO_NEW[at];
  if (level === null || level === undefined) level = OLD_TO_NEW[at + 1];
  return { ...old, stars, level, list: 30 };
}
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage unavailable */ }
}
export function resetSave() {
  // everything goes, including things added to the save later on (first city, stories seen, streaks, postcards)
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, fresh());
  persist();
}

export function totalStars() { return Object.values(save.stars).reduce((a, b) => a + b, 0); }

// Growth: returns {evolvedTo} when the creature crosses a threshold.
export function addGrowth(eaten) {
  let gained = 0;
  for (const f of Object.keys(save.diet)) { save.diet[f] += eaten[f] || 0; gained += eaten[f] || 0; }
  const stage = FORMS[save.form].stage;
  if (stage >= 3) { persist(); return { gained, evolvedTo: null }; }
  save.xp += gained;
  let evolvedTo = null;
  if (save.xp >= EVOLVE_XP[stage]) {
    const top = Object.entries(save.diet).sort((a, b) => b[1] - a[1])[0][0];
    evolvedTo = (stage === 1 ? STAGE2 : STAGE3)[top];
    save.form = evolvedTo;
    save.xp = 0;
    save.diet = { plain: 0, spicy: 0, sweet: 0, frosty: 0 };
    if (!save.album.includes(evolvedTo)) save.album.push(evolvedTo);
  }
  persist();
  return { gained, evolvedTo };
}
export function growthInfo() {
  const stage = FORMS[save.form].stage;
  if (stage >= 3) return { pct: 1, max: true };
  return { pct: Math.min(1, save.xp / EVOLVE_XP[stage]), max: false, need: EVOLVE_XP[stage], have: save.xp };
}
export function newEgg() {
  save.form = 'gobling'; save.xp = 0; save.generation += 1;
  save.diet = { plain: 0, spicy: 0, sweet: 0, frosty: 0 };
  persist();
}

export function foundSecret(id) {
  if (save.secrets.includes(id)) return false;
  save.secrets.push(id);
  if (save.secrets.length >= 3 && !save.hats.includes('crown')) save.hats.push('crown');
  if (save.secrets.length >= SECRETS.length && !save.album.includes('goldgob')) save.album.push('goldgob');
  persist();
  return true;
}

/** Hand out every ball the player has earned so far; returns the ones that are new. */
export function syncBalls() {
  const cities = citiesCleared(save.level), gifts = save.daily.streak, fresh = [];
  for (const b of BALLS) {
    if (save.balls.includes(b.id)) continue;
    if ((b.city && cities.includes(b.city)) || (b.gifts && gifts >= b.gifts)) { save.balls.push(b.id); fresh.push(b); }
  }
  if (fresh.length) persist();
  return fresh;
}

/** Hand out every outfit the player has won so far (places finished, Clanker cups); returns the ones that are new. */
export function syncOutfits() {
  const cities = citiesCleared(save.level), cup = (save.garden && save.garden.cup) || 0, fresh = [];
  if (!Array.isArray(save.outfits)) save.outfits = ['classic'];
  for (const o of OUTFITS) {
    if (save.outfits.includes(o.id)) continue;
    if ((o.city && cities.includes(o.city)) || (o.cup && cup >= o.cup)) { save.outfits.push(o.id); fresh.push(o); }
  }
  if (fresh.length) persist();
  return fresh;
}

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function dailyState() {
  const today = dayKey();
  const claimedToday = save.daily.last === today;
  // A missed day pauses the ladder; it never resets. Coming back should feel good, not like a penalty.
  const streak = save.daily.streak;
  return { claimedToday, day: claimedToday ? (streak - 1) % DAILY.length : streak % DAILY.length, streak };
}
export function claimDaily() {
  const st = dailyState();
  if (st.claimedToday) return null;
  const reward = DAILY[st.day];
  save.daily = { last: dayKey(), streak: st.streak + 1 };
  save.coins += reward.coins || 0;
  save.keys += reward.keys || 0;
  if (reward.hat && !save.hats.includes(reward.hat)) save.hats.push(reward.hat);
  persist();
  return reward;
}
