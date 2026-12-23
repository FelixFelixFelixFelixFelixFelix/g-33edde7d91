// All sound is synthesised with WebAudio: no audio files to load.
import { save } from './save.js';

let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
let musicTimer = null, step = 0, nextT = 0, intensity = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); if (cur && cur.el.paused && save.settings.music) cur.el.play().catch(() => {}); return; } // a song that was blocked before the first tap starts now
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.connect(master);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.0; musicGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  initSongs();
  applySettings();
  startMusic();
  // iPhone: sound stops when the app goes to the background and may come back "interrupted"; wake it up again
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { for (const d of decks) d.el.pause(); return; }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (cur && save.settings.music) cur.el.play().catch(() => {});
  });
}
export function applySettings() {
  if (!ctx) return;
  const st = save.settings, mv = st.musicVol ?? 1, sv = st.sfxVol ?? 1; // volume sliders, 0..1 (older saves have none: full)
  sfxGain.gain.value = st.sfx ? sv : 0;
  musicGain.gain.setTargetAtTime(st.music ? (songsOk ? 0.55 : 0.16) * mv : 0, ctx.currentTime, 0.2);
  if (!save.settings.music) for (const d of decks) d.el.pause();
  else if (cur && cur.el.paused && wanted) cur.el.play().catch(() => {});
}

// ------------------------------------------------------------------ the soundtrack (Gluggable Chad's own songs)
// Long songs are level music (one per city, so every city keeps its tune); short ones are win stings.
// They stream from music/*.m4a (AAC, loudness-matched) through two players that crossfade. Never decoded whole into
// memory: three minutes of raw audio is ~60 MB, and memory is what crashes phones.
export const MENU_SONG = 'takeover_jazz';
export const GARDEN_SONG = 'garden_chill'; /* the Garden's own song: slow and soft, made by tools/make_garden_song.py */
export const LEVEL_SONGS = ['level_up', 'corporate_jetpack', 'maxx_steele_mh_december_16_v2', 'corporate_jetpack_1', 'takeover_jazz_1',
  'corporate_jetpack_2', 'maxx_steele_mh_december_16_v2_1', 'corporate_jetpack_3'];
export const STINGS = { landmark: 'glugable_chad', win3: 'all_i_win', win2: 'here_we_go', win1: 'here_we_go_1', bonus: 'awesome_rush' };
let decks = [], cur = null, wanted = null, songsOk = true, stingEl = null, stingGain = null;
const FADE = 1.4;
function initSongs() {
  try {
    for (let i = 0; i < 2; i++) {
      const el = new Audio(); el.preload = 'auto'; el.loop = true; el.crossOrigin = 'anonymous'; el.setAttribute('playsinline', '');
      const g = ctx.createGain(); g.gain.value = 0;
      ctx.createMediaElementSource(el).connect(g); g.connect(musicGain);
      el.addEventListener('error', () => { if (el.src) { songsOk = false; applySettings(); } });
      decks.push({ el, g, name: null });
    }
    stingEl = new Audio(); stingEl.preload = 'auto'; stingEl.setAttribute('playsinline', '');
    stingGain = ctx.createGain(); stingGain.gain.value = 1;
    ctx.createMediaElementSource(stingEl).connect(stingGain); stingGain.connect(musicGain);
    stingEl.addEventListener('ended', () => duck(false));
  } catch (e) { songsOk = false; decks = []; }
  if (wanted) playSong(wanted, true);
}
function duck(on) {
  if (!ctx || !cur) return;
  cur.g.gain.setTargetAtTime(on ? 0.12 : 1, ctx.currentTime, on ? 0.15 : 0.6);
}
/** play a looping song; switching songs crossfades. Same song again: keeps playing from where it is. */
export function playSong(name, force = false) {
  wanted = name;
  if (!ctx || !decks.length) return;
  if (cur && cur.name === name && !force) { if (!cur.el.paused || !save.settings.music) return; }
  if (stingEl && !stingEl.paused) stingEl.pause();
  const next = cur === decks[0] ? decks[1] : decks[0], t = ctx.currentTime;
  if (cur && cur !== next) { const old = cur; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, FADE / 4); setTimeout(() => { if (cur !== old) old.el.pause(); }, FADE * 1000 + 200); }
  if (next.name !== name) { next.el.src = `music/${name}.m4a`; next.name = name; }
  next.el.currentTime = 0; next.el.loop = true;
  next.g.gain.cancelScheduledValues(t); next.g.gain.setValueAtTime(0.0001, t); next.g.gain.setTargetAtTime(1, t, FADE / 4);
  cur = next;
  if (save.settings.music) next.el.play().catch(() => {});
}
/** a short win sting over the song: the song dips while it plays. Won't cut off a sting that is already playing. */
export function playSting(kind, { over = false } = {}) {
  const name = STINGS[kind] || kind;
  if (!ctx || !stingEl || !save.settings.music) return;
  if (!stingEl.paused && !over) return;
  stingEl.src = `music/${name}.m4a`; stingEl.currentTime = 0;
  duck(true);
  stingEl.play().catch(() => duck(false));
}
/** for checking from the console: what is playing */
export const musicState = () => ({ ok: songsOk, ctx: ctx && ctx.state, song: cur && cur.name, playing: !!(cur && !cur.el.paused), t: cur && +cur.el.currentTime.toFixed(1),
  sting: stingEl && !stingEl.paused ? stingEl.src.split('/').pop() : null });
export const songForWorld =(w) => LEVEL_SONGS[((w | 0) % LEVEL_SONGS.length + LEVEL_SONGS.length) % LEVEL_SONGS.length];
export function haptic(ms = 12) {
  // In the phone app, use the phone's own tap engine: iPhones have no navigator.vibrate.
  const cap = window.Capacitor;
  if (cap && cap.nativePromise && cap.isNativePlatform && cap.isNativePlatform()) {
    if (!save.settings.haptics) return;
    // gentler: small things (every gulp) only tick now and then, nothing is HEAVY, and taps are spaced out
    const now = performance.now();
    if (ms <= 15) { if (now - (haptic._t || 0) < 220) return; } else if (now - (haptic._t || 0) < 90) return;
    haptic._t = now;
    try {
      const style = ms <= 40 ? 'LIGHT' : 'MEDIUM';
      const p = cap.nativePromise('Haptics', 'impact', { style });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* plugin missing */ }
    return;
  }
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (save.settings.haptics && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* unsupported */ } }
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, attack = 0.005, when = 0, dest = null } = {}) {
  if (!ctx || !isFinite(freq) || !isFinite(dur)) return; // a bad note must never stop the game
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfxGain);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.3, freq = 1200, q = 1, type = 'bandpass', slide = 0, when = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxGain);
  s.start(t); s.stop(t + dur + 0.02);
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (semi) => 440 * Math.pow(2, (semi - 9) / 12); // semitones above middle C

export const sfx = {
  // combo = how many bites in a row: the pitch climbs a pentatonic ladder.
  eat(combo = 0) { const n = SCALE[Math.min(combo, SCALE.length - 1)]; tone(hz(n + 12), 0.09, { type: 'triangle', vol: 0.28, slide: 1.5 }); noise(0.05, { vol: 0.12, freq: 2600 }); },
  bigEat() { tone(hz(12), 0.12, { type: 'square', vol: 0.16, slide: 2 }); tone(hz(19), 0.18, { type: 'triangle', vol: 0.25, when: 0.06, slide: 1.3 }); },
  yuck() { tone(180, 0.28, { type: 'sawtooth', vol: 0.2, slide: 0.5 }); },
  bonk() { tone(120, 0.18, { type: 'square', vol: 0.3, slide: 0.4 }); noise(0.12, { vol: 0.3, freq: 500 }); },
  gate() { [0, 4, 7, 12].forEach((n, i) => tone(hz(n + 12), 0.1, { type: 'triangle', vol: 0.22, when: i * 0.05 })); },
  boost() { noise(0.5, { vol: 0.25, freq: 500, slide: 8, q: 2 }); tone(300, 0.4, { type: 'sawtooth', vol: 0.1, slide: 3 }); },
  jump() { tone(260, 0.25, { type: 'sine', vol: 0.25, slide: 2.4 }); },
  land() { noise(0.12, { vol: 0.28, freq: 260, type: 'lowpass' }); },
  stretch(p) { tone(140 + p * 260, 0.05, { type: 'triangle', vol: 0.07 }); },
  fling() { noise(0.45, { vol: 0.35, freq: 400, slide: 6, q: 1.5 }); tone(200, 0.35, { type: 'sawtooth', vol: 0.14, slide: 3.5 }); },
  perfect() { [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(n + 12), 0.14, { type: 'square', vol: 0.13, when: i * 0.045 })); },
  key() { tone(hz(24), 0.1, { type: 'square', vol: 0.15 }); tone(hz(31), 0.25, { type: 'square', vol: 0.15, when: 0.09 }); },
  gem(n = 0) { const k = SCALE[Math.min(n, SCALE.length - 1)]; tone(hz(k + 24), 0.06, { type: 'sine', vol: 0.2 }); tone(hz(k + 31), 0.1, { type: 'triangle', vol: 0.12, when: 0.03 }); },
  coin() { tone(hz(28), 0.07, { type: 'square', vol: 0.1 }); tone(hz(33), 0.14, { type: 'square', vol: 0.1, when: 0.05 }); },
  wallBreak() { noise(0.4, { vol: 0.5, freq: 900, slide: 0.2, type: 'lowpass' }); tone(90, 0.3, { type: 'square', vol: 0.3, slide: 0.5 }); },
  prank() { tone(600, 0.1, { type: 'square', vol: 0.15, slide: 0.6 }); tone(300, 0.2, { type: 'square', vol: 0.15, when: 0.1, slide: 0.5 }); },
  spotted() { tone(880, 0.08, { type: 'square', vol: 0.2 }); tone(880, 0.08, { type: 'square', vol: 0.2, when: 0.12 }); },
  splat() { noise(0.3, { vol: 0.5, freq: 700, slide: 0.2, type: 'lowpass' }); [0, -1, -2, -5].forEach((n, i) => tone(hz(n), 0.22, { type: 'sawtooth', vol: 0.14, when: 0.1 + i * 0.16, slide: 0.94 })); },
  fall() { tone(700, 0.6, { type: 'sine', vol: 0.25, slide: 0.15 }); },
  impact(p = 1) { noise(0.35, { vol: Math.min(0.7, 0.3 + p * 0.3), freq: 300, type: 'lowpass', slide: 0.3 }); tone(70, 0.3, { type: 'sine', vol: 0.5, slide: 0.5 }); },
  boom() { noise(0.8, { vol: 0.8, freq: 800, type: 'lowpass', slide: 0.08 }); tone(55, 0.7, { type: 'sine', vol: 0.7, slide: 0.4 }); },
  freeze() { [36, 43, 48, 55].forEach((n, i) => tone(hz(n), 0.4, { type: 'sine', vol: 0.1, when: i * 0.03 })); noise(0.5, { vol: 0.2, freq: 6000, q: 4 }); },
  shatter() { noise(0.35, { vol: 0.45, freq: 5000, q: 0.7, slide: 0.4 }); },
  rush() { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(hz(n + 12), 0.08, { type: 'square', vol: 0.1, when: i * 0.03 })); },
  bleh() { tone(160, 0.5, { type: 'sawtooth', vol: 0.25, slide: 0.4 }); noise(0.4, { vol: 0.2, freq: 300 }); },
  grump() { tone(420, 0.16, { type: 'square', vol: 0.12, slide: 0.5 }); },
  star(i = 0) { i = Math.max(0, Math.min(2, i | 0)); tone(hz(12 + [0, 4, 7][i]), 0.3, { type: 'triangle', vol: 0.3 }); tone(hz(24 + [0, 4, 7][i]), 0.4, { type: 'sine', vol: 0.15, when: 0.03 }); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(hz(n + 12), 0.16, { type: 'square', vol: 0.12, when: i * 0.09 })); },
  evolve() { for (let i = 0; i < 14; i++) tone(hz(i * 2), 0.18, { type: 'triangle', vol: 0.14, when: i * 0.07 }); tone(hz(36), 0.9, { type: 'sine', vol: 0.25, when: 1.0 }); },
  click() { tone(660, 0.05, { type: 'triangle', vol: 0.18, slide: 1.3 }); },
  deny() { tone(200, 0.12, { type: 'square', vol: 0.15 }); },
  buy() { tone(hz(19), 0.08, { type: 'square', vol: 0.14 }); tone(hz(24), 0.08, { type: 'square', vol: 0.14, when: 0.07 }); tone(hz(31), 0.2, { type: 'square', vol: 0.14, when: 0.14 }); },
  squeak() { tone(700 + Math.random() * 300, 0.12, { type: 'sine', vol: 0.2, slide: 1.6 }); },
  secret() { [12, 16, 19, 24, 28, 31, 36].forEach((n, i) => tone(hz(n), 0.3, { type: 'sine', vol: 0.16, when: i * 0.08 })); },
  tick() { tone(1200, 0.03, { type: 'square', vol: 0.06 }); },
};

// A small looping tune: bass + plucked arpeggio + hat. Intensity 0 = menu, 1 = in a run, 2 = danger (chase, wall ahead while too small).
const PROG = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]]; // C  Am  F  G
export function setMusicIntensity(v) { intensity = v; }
function startMusic() {
  if (musicTimer) return;
  nextT = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (songsOk) { nextT = ctx.currentTime + 0.1; return; } // the synth tune is only a fallback if the songs can't load
    const spb = intensity > 1.5 ? 0.112 : intensity > 0.5 ? 0.125 : 0.15; // seconds per 16th
    while (nextT < ctx.currentTime + 0.25) {
      const bar = Math.floor(step / 16) % 4, s = step % 16, ch = PROG[bar];
      const when = nextT - ctx.currentTime;
      if (s % 4 === 0) tone(hz(ch[0] - 24), spb * 3.5, { type: 'triangle', vol: 0.5, when, dest: musicGain });
      if (s % 2 === 0) { const n = ch[(s / 2) % 3] + (s % 8 === 6 ? 12 : 0); tone(hz(n), spb * 1.6, { type: 'square', vol: 0.12, when, dest: musicGain }); }
      if (intensity > 0.5 && s % 4 === 2) tone(hz(ch[2] + 12), spb, { type: 'sine', vol: 0.16, when, dest: musicGain });
      if (s === 14) tone(hz(ch[1] + 12), spb * 2, { type: 'triangle', vol: 0.14, when, dest: musicGain });
      if (intensity > 1.5 && s % 2 === 1) tone(hz(ch[0] - 12 + (s % 8 === 7 ? 1 : 0)), spb * 0.8, { type: 'sawtooth', vol: 0.09, when, dest: musicGain }); // danger pulse
      nextT += spb; step++;
    }
  }, 60);
}
