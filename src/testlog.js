// Tester report: frame rate and errors, kept on this phone only. Nothing is sent anywhere by itself;
// the player taps "Share test report" in Settings and chooses where it goes.
const KEY = 'gulpopolis.testlog.v1', MAX = 60, MAX_ERR = 20;
let log = { runs: [], errs: [] };
try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw); if (o && Array.isArray(o.runs) && Array.isArray(o.errs)) log = o; } } catch (e) { /* no storage: keep it in memory */ }
let cur = null, dirty = 0;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) { /* full or private mode */ } };
const close = (how, extra) => {
  if (!cur) return; const c = cur; cur = null; if (c.n < 30) return; /* too short to mean anything */
  log.runs.push({ lv: c.lv, name: c.name, how, fps: Math.round(c.n / Math.max(0.001, c.t)), slow: Math.round(100 * c.slow / c.n), worst: Math.round(c.worst * 1000), secs: Math.round(c.t), fails: c.fails, low: c.low ? 1 : 0, ...(extra || {}) });
  while (log.runs.length > MAX) log.runs.shift(); store();
};
export function tlStart(lv, name) { close('left'); cur = { lv, name, n: 0, t: 0, slow: 0, worst: 0, fails: 0, low: false }; }
export function tlFrame(dt, low) { if (!cur || !(dt > 0) || dt > 1) return; cur.n++; cur.t += dt; if (dt > 0.034) cur.slow++; if (dt > cur.worst) cur.worst = dt; if (low) cur.low = true; }
export function tlFail() { if (cur) cur.fails++; }
export function tlEnd(how, extra) { close(how, extra); }
function err(msg) { const m = String(msg).slice(0, 200); const last = log.errs[log.errs.length - 1]; if (last && last.m === m) { last.k = (last.k || 1) + 1; } else { log.errs.push({ m, lv: cur ? cur.lv : -1 }); while (log.errs.length > MAX_ERR) log.errs.shift(); } if (++dirty < 40) store(); }
if (typeof window !== 'undefined') {
  window.addEventListener('error', (e) => err(`${e.message || 'error'} @ ${String(e.filename || '').split('/').pop()}:${e.lineno || 0}`));
  window.addEventListener('unhandledrejection', (e) => err(`promise: ${e.reason && e.reason.message ? e.reason.message : e.reason}`));
  window.addEventListener('pagehide', () => close('closed'));
}
export async function tlReport() {
  let ver = '?'; try { const t = await (await fetch('sw.js', { cache: 'no-store' })).text(); const m = t.match(/gluggablechad-(v\d+)/); if (m) ver = m[1]; } catch (e) { /* offline */ }
  const L = [`GLUGGABLE CHAD test report (${ver})`, `Screen ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`, String(navigator.userAgent).replace(/^Mozilla\/5\.0 /, '').slice(0, 110), ''];
  if (!log.runs.length) L.push('No stages played yet.');
  for (const r of log.runs) L.push(`${r.lv + 1} ${r.name}: ${r.how}${r.stars ? ' ' + r.stars + '★' : ''}, ${r.fps} fps, ${r.slow}% slow frames, worst ${r.worst} ms, ${r.secs}s${r.fails ? ', ' + r.fails + ' oops' : ''}${r.low ? ', light graphics' : ''}`);
  L.push('', log.errs.length ? 'Errors:' : 'No errors.'); for (const e of log.errs) L.push(`- ${e.m}${e.k ? ' x' + e.k : ''} (stage ${e.lv + 1})`);
  return L.join('\n');
}
export function tlClear() { log = { runs: [], errs: [] }; cur = null; store(); }
