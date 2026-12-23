// world.js: the ranking boards. Every stage has a board (biggest ball, in metres) and so does each arcade game.
// A board always keeps this phone's own best runs. When WORLD_URL names a running board server (see server/README.md),
// each new best is also sent there and the board shows the world's top ten with this player's place in it.
// Only a nickname, a random player number and the score are sent. Nothing else leaves the phone.
import { save, persist } from './save.js';

/** Address of the board server, or '' while the game is not online. Set it once the server in server/ is running. */
export const WORLD_URL = '';
const url = () => { try { return (WORLD_URL || localStorage.getItem('chad.world.test') || '').replace(/\/+$/, ''); } catch (e) { return WORLD_URL; } };
export const worldOn = () => !!url();

const st = () => { const w = save.world || (save.world = {}); if (!w.id) w.id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); if (!w.name) w.name = 'Chad' + (1000 + Math.floor(Math.random() * 9000)); if (!w.runs) w.runs = {}; if (!w.sent) w.sent = {};
  if (!w.arc) { w.arc = 1; for (const k of ['longjump', 'sumo', 'pinball']) { const old = (save.records && save.records[k]) || []; if (old.length && !w.runs[k]) w.runs[k] = old.slice(0, 5).map((r) => ({ v: r.v, t: 0, d: r.d })); } } /* arcade scores from before the boards existed */
  return w; };
export const cleanName = (n) => String(n || '').replace(/[^A-Za-z0-9 _\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
export const playerName = () => st().name;
export function setPlayerName(n) { const c = cleanName(n); if (c.length < 2) return false; st().name = c; persist(); return true; }
/** board id of a stage */
export const stageBoard = (i) => 'L' + i;

/** this phone's best runs on a board, best first: [{ v, t, d }] */
export const localRuns = (board) => (st().runs[board] || []);
export const localBest = (board) => (localRuns(board)[0] || null);
/** Keep a run in this phone's top five for the board. Returns { place, best: true if it is a new best }. */
export function keepRun(board, v, t) {
  const w = st(), list = w.runs[board] || (w.runs[board] = []), old = list[0] ? list[0].v : -Infinity, e = { v: Math.round(v * 100) / 100, t: t ? Math.round(t * 10) / 10 : 0, d: new Date().toISOString().slice(0, 10) };
  list.push(e); list.sort((a, b) => b.v - a.v || (a.t || 1e9) - (b.t || 1e9)); if (list.length > 5) list.length = 5; persist();
  return { place: list.indexOf(e) + 1, best: e.v > old };
}
const call = async (path, body) => {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
  try { const r = await fetch(url() + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal }); if (!r.ok) return null; return await r.json(); }
  catch (e) { return null; } finally { clearTimeout(tm); }
};
/** Record a run: always on this phone, and on the world board when it is online and this is the player's best there.
    Resolves to { local: { place, best }, world: { place, count, rows } | null }. */
export async function postRun(board, v, t) {
  const local = keepRun(board, v, t); let world = null;
  if (worldOn()) { const w = st(), best = localBest(board); if (best && (w.sent[board] === undefined || best.v > w.sent[board])) { world = await call('/score', { b: board, id: w.id, n: w.name, v: best.v, t: best.t || 0 }); if (world) { w.sent[board] = best.v; persist(); } } }
  return { local, world };
}
/** The world's top ten for a board: { rows: [{ n, v, me }], place, count } or null when offline or unreachable. */
export async function worldTop(board) {
  if (!worldOn()) return null; const w = st(), r = await call(`/top?b=${encodeURIComponent(board)}&id=${w.id}`); if (!r || !Array.isArray(r.rows)) return null;
  return { rows: r.rows.slice(0, 10).map((x) => ({ n: cleanName(x.n) || 'Chad', v: +x.v || 0, me: !!x.me })), place: r.place || 0, count: r.count || r.rows.length };
}
/** Online: send every best this phone holds that the world board has not had yet (a few at a time, politely spaced). */
export async function syncWorld() {
  if (!worldOn()) return 0; const w = st(); let n = 0;
  for (const b of Object.keys(w.runs)) { const best = w.runs[b][0]; if (!best || (w.sent[b] !== undefined && w.sent[b] >= best.v)) continue; if (n >= 40) break;
    const r = await call('/score', { b, id: w.id, n: w.name, v: best.v, t: best.t || 0 }); if (!r) break; w.sent[b] = best.v; n++; persist(); await new Promise((res) => setTimeout(res, 1700)); }
  return n;
}
