// PARTY MODE: 2-4 players on one device, one big button each.
//
// Layout of this file
//   1. Small helpers (maths, ranking, zones)
//   2. Drawing helpers (Gobs, Grumps, snacks)
//   3. Six mini-games. Each is an object { id, name, rule, verb, bg, init(state), update(dt), draw(ctx), result() }
//      plus optional hud(i), padState(i) and demo(ctx, t). (verb = word on the buttons, bg = cloth colour.) Rules never touch the DOM or the canvas, so a
//      round can run headless: see makeRoundState() and stepRound().
//   4. The shell: setup, card draw, mission card, 3-2-1-GO, play, standings, podium.
//
// Everything is drawn with 2D canvas and DOM. No network, no assets, no libraries.
import { FLAVORS } from './data.js';

// ------------------------------------------------------------------ 1. helpers
const TAU = Math.PI * 2;
const INK = '#2b1f45';
const PAPER = '#fffaf0';
const FONT = "'Lilita One', 'Fredoka', system-ui, sans-serif";
export const FW = 360, FH = 460;   // logical play field; the shell scales it to fit the screen
const POINTS = [3, 2, 1, 0];       // points by place; tied players share the higher value

// P1 bottom-left, P2 bottom-right, P3 top-left, P4 top-right. Each owns one flavour colour and one snack.
export const PLAYERS = [
  { name: 'P1', flavor: 'plain',  snack: 'bun',    corner: 'bl' },
  { name: 'P2', flavor: 'spicy',  snack: 'pepper', corner: 'br' },
  { name: 'P3', flavor: 'sweet',  snack: 'donut',  corner: 'tl' },
  { name: 'P4', flavor: 'frosty', snack: 'pop',    corner: 'tr' },
].map((p, i) => ({ ...p, i, color: FLAVORS[p.flavor].css }));
const SNACKS = ['bun', 'pepper', 'donut', 'pop'];
const SOCK = FLAVORS.yuck.css;
const KEYS = { KeyA: 0, KeyL: 1, KeyQ: 2, KeyP: 3 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const tri = (x) => { const f = x - Math.floor(x); return f < 0.5 ? f * 2 : 2 - f * 2; };   // 0..1..0 sweep
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Small seeded random number maker, so a round can be replayed exactly in tests.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The rules talk to the outside world only through this sink (sound, buzz, shake, puffs, floating words).
const NO_FX = { sfx() {}, haptic() {}, shake() {}, puff() {}, float() {} };

// Everything a mini-game needs for one round. input.pressed / released count edges since the last step.
export function makeRoundState(n, opts = {}) {
  return {
    n, t: 0, at: 0, dur: 30, done: false,
    players: PLAYERS.slice(0, n),
    input: { down: Array(n).fill(false), pressed: Array(n).fill(0), released: Array(n).fill(0) },
    rng: opts.rng || makeRng(opts.seed == null ? 1 : opts.seed),
    fx: opts.fx || NO_FX,
  };
}

// Advance one round by dt seconds. The timer always ends the round, even if nobody touches anything.
export function stepRound(game, s, dt) {
  if (s.done) return;
  s.t += dt;
  game.update(dt);
  if (s.t >= s.dur) s.done = true;
  for (let i = 0; i < s.n; i++) { s.input.pressed[i] = 0; s.input.released[i] = 0; }
}

// keys[i] is a list of numbers for player i, lower is better, compared left to right.
// Returns places starting at 1. Equal keys share a place (1, 1, 3, 4).
export function placesFrom(keys) {
  const worse = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] - b[k]; return 0; };
  return keys.map((mine) => 1 + keys.filter((other) => worse(other, mine) < 0).length);
}
export const pointsFor = (place) => POINTS[place - 1] || 0;

// Each player's own patch of the field. With 2 players the two bottom players get a full-height half each;
// with 3 or 4 the field is cut into quarters and the top two are turned to face the far side of the phone.
// Inside a zone, local +y always points toward that player's edge of the screen.
function zonesFor(n) {
  if (n === 2) return [{ cx: 90, cy: 230, w: 180, h: 460, flip: false }, { cx: 270, cy: 230, w: 180, h: 460, flip: false }];
  return [
    { cx: 90, cy: 345, w: 180, h: 230, flip: false }, { cx: 270, cy: 345, w: 180, h: 230, flip: false },
    { cx: 90, cy: 115, w: 180, h: 230, flip: true },  { cx: 270, cy: 115, w: 180, h: 230, flip: true },
  ].slice(0, n);
}
const worldX = (z, lx) => (z.flip ? z.cx - lx : z.cx + lx);
const worldY = (z, ly) => (z.flip ? z.cy - ly : z.cy + ly);

// ------------------------------------------------------------------ 2. drawing helpers
const shadeCache = new Map();
// amt > 0 mixes toward white, amt < 0 toward black.
function shade(hex, amt) {
  const key = hex + amt;
  let v = shadeCache.get(key);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16), to = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const ch = (c) => Math.round(c + (to - c) * p);
  v = `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  shadeCache.set(key, v);
  return v;
}
function disc(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function oval(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU); }
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function label(ctx, text, x, y, px, fill, lw) {
  ctx.font = `${px}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const w = lw == null ? px * 0.3 : lw;
  if (w > 0) { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.strokeText(text, x, y); }
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
// Text that reads the right way up for a player on the far side.
function labelFor(ctx, flip, text, x, y, px, fill, lw) {
  if (!flip) { label(ctx, text, x, y, px, fill, lw); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI); label(ctx, text, 0, 0, px, fill, lw); ctx.restore();
}
function zoneBegin(ctx, z) { ctx.save(); ctx.translate(z.cx, z.cy); if (z.flip) ctx.rotate(Math.PI); }
function zonePanel(ctx, z, fill) { ctx.fillStyle = fill; rr(ctx, -z.w / 2 + 6, -z.h / 2 + 6, z.w - 12, z.h - 12, 20); ctx.fill(); }

const NONE = {};
// A party player: a blocky robot-cat head on two block feet. Square body, flat faces, square eyes, pointed ears,
// in the same boxy look as Chad and the Clankers.
// o: { rot, sx, sy, mouth 0..1, lx, ly (where it looks, -1..1), face 'ouch' | 'shut', soot 0..1, alpha }
function drawGob(ctx, x, y, r, color, o) {
  o = o || NONE;
  const sx = o.sx || 1, sy = o.sy || 1, lw = Math.max(1.6, r * 0.13), box = (bx, by, w, h) => { ctx.beginPath(); ctx.rect(bx, by, w, h); };
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.lineJoin = 'miter'; ctx.lineCap = 'butt'; ctx.strokeStyle = INK;
  // The feet stay on the ground while the body squashes and stretches above them.
  ctx.fillStyle = shade(color, -0.4); ctx.lineWidth = lw * 0.8;
  box(-r * 0.74, r * 0.8, r * 0.56, r * 0.3); ctx.fill(); ctx.stroke();
  box(r * 0.18, r * 0.8, r * 0.56, r * 0.3); ctx.fill(); ctx.stroke();
  ctx.translate(0, r * (1 - sy));
  ctx.scale(sx, sy);
  ctx.lineWidth = lw;
  ctx.fillStyle = shade(color, -0.2);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * 0.92, -r * 0.78); ctx.lineTo(s * r * 0.86, -r * 1.42); ctx.lineTo(s * r * 0.3, -r * 0.86); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = color; box(-r * 0.92, -r * 0.9, r * 1.84, r * 1.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(color, 0.32); box(-r * 0.56, r * 0.1, r * 1.12, r * 0.62); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; box(-r * 0.76, -r * 0.76, r * 0.36, r * 0.13); ctx.fill();
  if (o.soot) { ctx.fillStyle = `rgba(40,32,48,${(0.7 * o.soot).toFixed(2)})`; box(-r * 0.86, -r * 0.84, r * 1.72, r * 1.68); ctx.fill(); }
  // eyes
  const ex = r * 0.4, ey = -r * 0.28, er = r * 0.27;
  ctx.lineWidth = lw * 0.75;
  if (o.face === 'ouch') {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-ex - er * 0.6, ey - er * 0.6); ctx.lineTo(-ex + er * 0.5, ey); ctx.lineTo(-ex - er * 0.6, ey + er * 0.6);
    ctx.moveTo(ex + er * 0.6, ey - er * 0.6); ctx.lineTo(ex - er * 0.5, ey); ctx.lineTo(ex + er * 0.6, ey + er * 0.6);
    ctx.stroke();
  } else if (o.face === 'shut') {
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(-ex - er * 0.8, ey + er * 0.2); ctx.lineTo(-ex + er * 0.8, ey + er * 0.2); ctx.moveTo(ex - er * 0.8, ey + er * 0.2); ctx.lineTo(ex + er * 0.8, ey + er * 0.2); ctx.stroke();
  } else {
    const px = (o.lx || 0) * er * 0.4, py = (o.ly || 0) * er * 0.4, pr = er * 0.5;
    ctx.fillStyle = '#fff';
    box(-ex - er, ey - er, er * 2, er * 2); ctx.fill(); ctx.stroke();
    box(ex - er, ey - er, er * 2, er * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1a1024';
    box(-ex + px - pr, ey + py - pr, pr * 2, pr * 2); ctx.fill();
    box(ex + px - pr, ey + py - pr, pr * 2, pr * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    box(-ex + px - pr * 0.7, ey + py - pr * 0.7, pr * 0.6, pr * 0.6); ctx.fill();
    box(ex + px - pr * 0.7, ey + py - pr * 0.7, pr * 0.6, pr * 0.6); ctx.fill();
  }
  // mouth: a square hatch that drops open, with one square tooth
  const m = o.mouth || 0, my = r * 0.36, mw = r * (0.22 + 0.16 * m), mh = r * (0.07 + 0.3 * m);
  ctx.lineWidth = lw * 0.7; ctx.fillStyle = '#5a1a2a';
  box(-mw, my - r * 0.04, mw * 2, mh * 1.4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  box(-r * 0.1, my - r * 0.04, r * 0.2, r * 0.17); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// A Grump: a grumpy purple cube with frowning brows. turn 0 = back to us (dozing), 1 = glaring at us.
function drawGrump(ctx, x, y, s, turn) {
  const front = turn > 0.5, sx = Math.max(0.08, Math.abs(Math.cos(turn * Math.PI)));
  ctx.save();
  ctx.translate(x, y); ctx.scale(sx, 1);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, s * 0.16);
  ctx.fillStyle = '#5b4a85';
  rr(ctx, -s * 0.75, s * 0.8, s * 0.55, s * 0.4, 2); ctx.fill(); ctx.stroke();
  rr(ctx, s * 0.2, s * 0.8, s * 0.55, s * 0.4, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = front ? '#8d7bb5' : '#7a69a3';
  rr(ctx, -s, -s, s * 2, s * 2, s * 0.28); ctx.fill(); ctx.stroke();
  if (front) {
    ctx.fillStyle = '#fff';
    oval(ctx, -s * 0.4, 0, s * 0.24, s * 0.2); ctx.fill();
    oval(ctx, s * 0.4, 0, s * 0.24, s * 0.2); ctx.fill();
    ctx.fillStyle = '#1a1024';
    disc(ctx, -s * 0.38, s * 0.06, s * 0.1); ctx.fill();
    disc(ctx, s * 0.38, s * 0.06, s * 0.1); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, -s * 0.48); ctx.lineTo(-s * 0.14, -s * 0.22);
    ctx.moveTo(s * 0.7, -s * 0.48); ctx.lineTo(s * 0.14, -s * 0.22);
    ctx.stroke();
    ctx.lineWidth *= 0.7;
    ctx.beginPath(); ctx.moveTo(-s * 0.32, s * 0.62); ctx.quadraticCurveTo(0, s * 0.36, s * 0.32, s * 0.62); ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(43,31,69,.18)';
    rr(ctx, -s * 0.6, -s * 0.6, s * 1.2, s * 1.2, s * 0.2); ctx.fill();
  }
  ctx.restore();
}

// Snacks: bun, pepper, donut, ice pop. The bad one is a smelly sock. s is roughly the radius.
function drawSnack(ctx, kind, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, s * 0.17);
  if (kind === 'bun') {
    ctx.fillStyle = '#f7d79a'; rr(ctx, -s, -s * 0.05, s * 2, s * 0.7, s * 0.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = FLAVORS.plain.css;
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.82, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAPER;
    oval(ctx, -s * 0.4, -s * 0.42, s * 0.13, s * 0.07); ctx.fill();
    oval(ctx, s * 0.1, -s * 0.56, s * 0.13, s * 0.07); ctx.fill();
    oval(ctx, s * 0.5, -s * 0.3, s * 0.13, s * 0.07); ctx.fill();
  } else if (kind === 'pepper') {
    ctx.fillStyle = FLAVORS.spicy.css;
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, -s * 0.55);
    ctx.bezierCurveTo(s * 0.9, -s, s * 1.1, s * 0.5, -s * 0.2, s);
    ctx.bezierCurveTo(s * 0.2, s * 0.3, -s * 0.9, s * 0.2, -s * 0.55, -s * 0.55);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6fbf3a';
    rr(ctx, -s * 0.85, -s * 0.95, s * 0.5, s * 0.5, s * 0.14); ctx.fill(); ctx.stroke();
  } else if (kind === 'donut') {
    ctx.lineWidth = s * 0.92; disc(ctx, 0, 0, s * 0.58); ctx.stroke();
    ctx.strokeStyle = FLAVORS.sweet.css; ctx.lineWidth = s * 0.92 - Math.max(3, s * 0.3); ctx.stroke();
    ctx.strokeStyle = PAPER; ctx.lineWidth = Math.max(1.2, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.2); ctx.lineTo(-s * 0.5, -s * 0.36);
    ctx.moveTo(s * 0.34, -s * 0.52); ctx.lineTo(s * 0.52, -s * 0.44);
    ctx.moveTo(s * 0.5, s * 0.34); ctx.lineTo(s * 0.4, s * 0.5);
    ctx.moveTo(-s * 0.4, s * 0.5); ctx.lineTo(-s * 0.56, s * 0.38);
    ctx.stroke();
  } else if (kind === 'pop') {
    ctx.fillStyle = '#e9c98f'; rr(ctx, -s * 0.14, s * 0.4, s * 0.28, s * 0.75, s * 0.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = FLAVORS.frosty.css; rr(ctx, -s * 0.62, -s, s * 1.24, s * 1.6, s * 0.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; rr(ctx, -s * 0.36, -s * 0.7, s * 0.2, s * 0.8, s * 0.1); ctx.fill();
  } else {   // sock
    ctx.fillStyle = SOCK;
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s); ctx.lineTo(s * 0.25, -s); ctx.lineTo(s * 0.25, s * 0.05);
    ctx.quadraticCurveTo(s * 1.05, s * 0.2, s * 0.95, s * 0.7);
    ctx.quadraticCurveTo(s * 0.8, s * 1.05, s * 0.1, s * 0.95);
    ctx.quadraticCurveTo(-s * 0.55, s * 0.85, -s * 0.5, s * 0.2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c4d65a'; rr(ctx, -s * 0.6, -s * 1.05, s * 0.95, s * 0.42, s * 0.12); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c4d65a'; ctx.lineWidth = Math.max(1.4, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(s * 0.75, -s * 0.5); ctx.quadraticCurveTo(s * 1.05, -s * 0.7, s * 0.75, -s * 0.95);
    ctx.moveTo(s * 1.15, -s * 0.3); ctx.quadraticCurveTo(s * 1.45, -s * 0.5, s * 1.15, -s * 0.75);
    ctx.stroke();
  }
  ctx.restore();
}

// The hot pepper for the passing game: a big pepper, a fuse that burns down, and a spark on the end.
function drawHotPepper(ctx, x, y, s, fuse, at) {
  const hurry = 1 - fuse, beat = 0.5 + 0.5 * Math.sin(at * (8 + hurry * 22));
  ctx.fillStyle = `rgba(255,${Math.round(190 - hurry * 90)},60,${(0.22 + 0.22 * beat).toFixed(2)})`;
  disc(ctx, x, y, s * (1.5 + 0.25 * beat)); ctx.fill();
  drawSnack(ctx, 'pepper', x, y, s * (1 + 0.08 * beat), 0);
  const len = s * (0.25 + 0.9 * fuse), fx = x - s * 0.62 - len * 0.5, fy = y - s * 0.72 - len * 0.85;
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(x - s * 0.62, y - s * 0.72); ctx.quadraticCurveTo(x - s * 0.62, fy, fx, fy); ctx.stroke();
  ctx.strokeStyle = '#e9c98f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffe04a'; disc(ctx, fx, fy, 4.5 + 2.5 * Math.sin(at * 40)); ctx.fill();
  ctx.fillStyle = '#fff'; disc(ctx, fx, fy, 2); ctx.fill();
}

function drawArrow(ctx, x, y, ang, len, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -4); ctx.lineTo(len - 9, -4); ctx.lineTo(len - 9, -9); ctx.lineTo(len, 0);
  ctx.lineTo(len - 9, 9); ctx.lineTo(len - 9, 4); ctx.lineTo(0, 4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ 3. mini-games

// BELLY SUMO
// Rule: your aim arrow turns by itself. Hold to puff up (the arrow stops), let go to dash that way.
//       Shove the others off the plate. Fewest falls wins, then most shoves.
// Tuning: 40 s round. Plate radius 150, shrinking to 112 between 20 s and 38 s. Arrow turns 2.3 rad/s.
//         Full puff takes 0.9 s and lets go by itself after 1.5 s. Dash speed 100..380 (a tap is a small hop,
//         a full puff crosses half the plate). 0.25 s rest between dashes. A fall costs 2 s.
//         Outer 26 units of the plate: 3x drag unless you were shoved in the last 0.8 s.
const sumo = {
  id: 'sumo', name: 'Belly Sumo', rule: 'Hold to puff. Let go to dash!', verb: 'PUFF', bg: '#6cc55e',
  init(s) {
    this.s = s; s.dur = 40;
    this.cx = FW / 2; this.cy = FH / 2; this.R = 150;
    const spots = s.n === 2 ? [[-78, 0], [78, 0]] : [[-58, 58], [58, 58], [-58, -58], [58, -58]];
    this.gobs = s.players.map((p, i) => {
      const hx = this.cx + spots[i][0], hy = this.cy + spots[i][1];
      return {
        i, color: p.color, flip: s.n > 2 && i > 1, hx, hy, x: hx, y: hy, vx: 0, vy: 0, r: 23,
        aim: Math.atan2(this.cy - hy, this.cx - hx), holding: false, charge: 0, held: 0, puff: 0, keep: 0,
        out: 0, safe: 0, rest: 0, want: false, falls: 0, shoves: 0, lastBy: -1, lastAt: -9, sq: 0, ox: 0, oy: 0,
      };
    });
    this.order = this.gobs.slice();
  },
  dash(g) {
    const fx = this.s.fx, speed = 100 + 280 * g.charge;
    g.vx += Math.cos(g.aim) * speed; g.vy += Math.sin(g.aim) * speed;
    g.holding = false; g.keep = 0.35; g.rest = 0.25; g.sq = -0.6 - 0.4 * g.charge;
    fx.sfx(g.charge > 0.6 ? 'fling' : 'jump'); fx.haptic(g.charge > 0.6 ? 20 : 8);
    fx.puff(g.x, g.y, '#ffffff', 4 + Math.round(g.charge * 5), 60);
  },
  respawn(g) {
    g.x = g.hx; g.y = g.hy; g.vx = g.vy = 0; g.out = 0; g.safe = 1.2; g.sq = 0.8;
    g.aim = Math.atan2(this.cy - g.hy, this.cx - g.hx);
    this.s.fx.sfx('squeak'); this.s.fx.puff(g.x, g.y, g.color, 8, 70);
  },
  update(dt) {
    const s = this.s, inp = s.input, G = this.gobs, fx = s.fx;
    this.R = lerp(150, 112, clamp((s.t - 20) / 18, 0, 1));
    for (const g of G) {
      g.sq *= Math.exp(-9 * dt);
      if (g.out > 0) { g.out -= dt; if (g.out <= 0) this.respawn(g); continue; }
      g.safe = Math.max(0, g.safe - dt); g.rest = Math.max(0, g.rest - dt);
      // A press during the short rest after a dash is kept, as long as the button is still down when the rest ends.
      if (inp.pressed[g.i] && !g.holding) g.want = true;
      if (g.want && g.rest <= 0) { g.want = false; g.holding = true; g.held = 0; g.charge = 0; }
      else if (!inp.down[g.i]) g.want = false;
      if (g.holding) {
        g.held += dt; g.charge = Math.min(1, g.held / 0.9); g.puff = g.charge;
        if (!inp.down[g.i] || g.held > 1.5) this.dash(g);
      } else {
        g.aim += 2.3 * dt;
        g.keep = Math.max(0, g.keep - dt);
        if (g.keep <= 0) g.puff *= Math.exp(-10 * dt);
      }
      g.r = 23 * (1 + 0.42 * g.puff);
      // The rim is sticky for a Gob moving under its own power, so small mistakes teeter instead of falling.
      // A Gob that was shoved in the last 0.8 s gets no such help.
      const rim = Math.hypot(g.x - this.cx, g.y - this.cy) > this.R - 26 && s.t - g.lastAt > 0.8 ? 3 : 1;
      const drag = Math.exp(-(g.holding ? 4.5 : 2.4) * rim * dt);
      g.vx *= drag; g.vy *= drag;
      g.x += g.vx * dt; g.y += g.vy * dt;
    }
    // Belly bumps. Bigger bellies are heavier, and a Gob that just came back cannot be bullied at once.
    for (let a = 0; a < G.length; a++) {
      for (let b = a + 1; b < G.length; b++) {
        const A = G[a], B = G[b];
        if (A.out > 0 || B.out > 0) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.001, min = A.r + B.r;
        if (d >= min) continue;
        const nx = dx / d, ny = dy / d, push = min - d;
        const ma = A.r * A.r * (A.safe > 0 ? 6 : 1), mb = B.r * B.r * (B.safe > 0 ? 6 : 1);
        A.x -= nx * push * mb / (ma + mb); A.y -= ny * push * mb / (ma + mb);
        B.x += nx * push * ma / (ma + mb); B.y += ny * push * ma / (ma + mb);
        const va = A.vx * nx + A.vy * ny, vb = B.vx * nx + B.vy * ny, rel = vb - va;
        if (rel >= 0) continue;
        const j = -1.9 * rel / (1 / ma + 1 / mb);
        A.vx -= j / ma * nx; A.vy -= j / ma * ny; B.vx += j / mb * nx; B.vy += j / mb * ny;
        const hit = -rel;
        if (hit > 50) {
          const shover = va > -vb ? A : B, victim = shover === A ? B : A;
          victim.lastBy = shover.i; victim.lastAt = s.t;
          A.sq = B.sq = Math.min(1, hit / 240);
          fx.puff((A.x + B.x) / 2, (A.y + B.y) / 2, '#ffffff', 5 + Math.min(8, Math.round(hit / 50)), hit * 0.45);
          fx.sfx(hit > 200 ? 'impact' : 'bonk', hit / 300); fx.shake(hit / 40); fx.haptic(hit > 200 ? 30 : 12);
        }
      }
    }
    for (const g of G) {
      if (g.out > 0 || Math.hypot(g.x - this.cx, g.y - this.cy) <= this.R + 2) continue;
      g.falls++; g.out = 2; g.holding = false; g.want = false; g.puff = 0; g.ox = g.x; g.oy = g.y;
      if (g.lastBy >= 0 && s.t - g.lastAt < 3) {
        const k = G[g.lastBy]; k.shoves++;
        fx.float(k.x, k.y + (k.flip ? 34 : -34), 'SHOVE!', k.color, k.flip);
      }
      g.lastBy = -1;
      fx.sfx('fall'); fx.haptic(40); fx.shake(5);
      fx.puff(g.x, g.y, g.color, 12, 110);
      fx.float(g.x, g.y, 'Whee!', '#ffffff', g.flip);
    }
  },
  draw(ctx) {
    const s = this.s, at = s.at;
    ctx.fillStyle = 'rgba(43,31,69,.25)'; disc(ctx, this.cx, this.cy + 9, this.R + 3); ctx.fill();
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 4; disc(ctx, this.cx, this.cy, this.R); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e6def6'; ctx.lineWidth = 6; disc(ctx, this.cx, this.cy, Math.max(10, this.R - 26)); ctx.stroke();
    ctx.lineWidth = 3; disc(ctx, this.cx, this.cy, Math.max(6, this.R * 0.45)); ctx.stroke();
    if (s.t > 17 && s.t < 38) {   // the plate is about to shrink, or shrinking
      ctx.strokeStyle = `rgba(255,75,43,${(0.45 + 0.35 * Math.sin(at * 9)).toFixed(2)})`; ctx.lineWidth = 5;
      ctx.setLineDash([10, 9]); disc(ctx, this.cx, this.cy, this.R - 6); ctx.stroke(); ctx.setLineDash([]);
    }
    this.order.sort((a, b) => a.y - b.y);
    for (const g of this.order) {
      const rot = g.flip ? Math.PI : 0;
      if (g.out > 0) {
        const gone = 2 - g.out;
        if (gone < 0.5) {
          const k = gone / 0.5, out = 1 + k * 0.35;
          drawGob(ctx, this.cx + (g.ox - this.cx) * out, this.cy + (g.oy - this.cy) * out, 23 * (1 - k * 0.8), g.color, { rot: rot + k * 7, face: 'ouch', mouth: 1 });
        }
        // a ghost shows where this Gob comes back, with a ring that fills over the 2 s wait
        drawGob(ctx, g.hx, g.hy, 23, g.color, { rot, alpha: 0.22, face: 'shut' });
        ctx.strokeStyle = g.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(g.hx, g.hy, 31, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(gone / 2, 0, 1)); ctx.stroke();
        continue;
      }
      const shakeX = g.holding ? Math.sin(at * 50) * g.charge * 1.5 : 0;
      drawArrow(ctx, g.x + Math.cos(g.aim) * (g.r + 5), g.y + Math.sin(g.aim) * (g.r + 5), g.aim, 20 + 20 * g.charge, g.holding ? '#ffffff' : g.color);
      const look = g.flip ? -1 : 1;
      drawGob(ctx, g.x + shakeX, g.y, g.r, g.color, {
        rot, sx: 1 + g.sq * 0.22, sy: 1 - g.sq * 0.22, mouth: g.holding ? 0.25 + 0.6 * g.charge : 0,
        lx: Math.cos(g.aim) * look, ly: Math.sin(g.aim) * look, alpha: g.safe > 0 && Math.floor(at * 12) % 2 ? 0.45 : 1,
      });
    }
  },
  hud(i) { const g = this.gobs[i]; return `Shoves ${g.shoves} · Falls ${g.falls}`; },
  result() {
    return {
      places: placesFrom(this.gobs.map((g) => [g.falls, -g.shoves])),
      notes: this.gobs.map((g) => `${plural(g.falls, 'fall')}, ${plural(g.shoves, 'shove')}`),
    };
  },
  demo(ctx, t) {
    const k = (t % 2.2) / 2.2;
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3; oval(ctx, 60, 52, 54, 22); ctx.fill(); ctx.stroke();
    const puff = clamp(k / 0.35, 0, 1), go = clamp((k - 0.35) / 0.12, 0, 1), fly = clamp((k - 0.47) / 0.4, 0, 1);
    const ax = 34 + go * 22 - fly * 10, bx = 80 + easeOut(fly) * 44, by = 40 + fly * fly * 30;
    drawGob(ctx, bx, by, 13 * (1 - fly * 0.4), PLAYERS[1].color, { face: fly > 0 ? 'ouch' : '', mouth: fly, rot: fly * 5 });
    drawGob(ctx, ax, 40, 13 * (1 + 0.4 * (go < 1 ? puff : 1 - fly)), PLAYERS[0].color, { lx: 1, mouth: puff * 0.6 });
  },
};

// GLUG RACE
// Rule: snacks ride a belt toward your Gob. Tap to chomp the one on the ring. Chomp a sock: stunned for 1 s.
//       First to 25 snacks wins, or the most when time is up.
// Tuning: 30 s round. Belt speed 84 units/s, +7 for each chomp in a row (up to 8), +0.7 per second.
//         Snacks sit 58 units apart. About 3 in 10 are socks, never two in a row. Ring size: 22 units each way.
const gulp = {
  id: 'gulp', name: 'Glug Race', rule: 'Tap to chomp snacks. Skip the socks!', verb: 'CHOMP', bg: '#9d8ff0',
  init(s) {
    this.s = s; s.dur = 30; this.goal = 25; this.gap = 58; this.winner = -1;
    this.zones = zonesFor(s.n);
    const h = this.zones[0].h;
    this.far = -h / 2 - 16; this.mouth = h / 2 - 86;
    // One shared menu, so every lane gets the same snacks in the same order.
    this.menu = [];
    let lastSock = true;
    for (let k = 0; k < 160; k++) {
      const sock = k > 1 && !lastSock && s.rng() < 0.3;
      this.menu.push(sock ? 'sock' : SNACKS[(s.rng() * 4) | 0]);
      lastSock = sock;
    }
    this.lanes = s.players.map((p, i) => {
      const L = { i, color: p.color, items: [], next: 0, count: 0, combo: 0, stun: 0, chomp: 0, scroll: 0 };
      for (let y = this.mouth - 96; y > this.far; y -= this.gap) L.items.push({ kind: this.menu[L.next++], y });
      return L;
    });
  },
  update(dt) {
    const s = this.s, fx = s.fx;
    for (const L of this.lanes) {
      const z = this.zones[L.i];
      L.stun = Math.max(0, L.stun - dt); L.chomp = Math.max(0, L.chomp - dt * 5);
      const speed = 84 + Math.min(L.combo, 8) * 7 + s.t * 0.7;
      L.scroll += speed * dt;
      for (const it of L.items) it.y += speed * dt;
      const tail = L.items[L.items.length - 1];
      if (!tail || tail.y - this.gap >= this.far) {
        L.items.push({ kind: this.menu[L.next++ % this.menu.length], y: tail ? tail.y - this.gap : this.far });
      }
      // A snack that slips past the ring is lost and breaks the chain. A sock that slips past is good news.
      while (L.items.length && L.items[0].y > this.mouth + 24) { if (L.items.shift().kind !== 'sock') L.combo = 0; }
      if (!s.input.pressed[L.i] || L.stun > 0) continue;
      L.chomp = 1;
      const k = L.items.findIndex((it) => Math.abs(it.y - this.mouth) <= 22);
      if (k < 0) continue;
      const it = L.items.splice(k, 1)[0], wx = worldX(z, 0), wy = worldY(z, this.mouth);
      if (it.kind === 'sock') {
        L.stun = 1; L.combo = 0;
        fx.sfx('yuck'); fx.haptic(40); fx.puff(wx, wy, SOCK, 9, 80);
        fx.float(wx, wy, 'Yuck! A sock!', '#c4d65a', z.flip);
      } else {
        L.count++; L.combo++;
        fx.sfx('eat', L.combo - 1); fx.haptic(8); fx.puff(wx, wy, '#ffffff', 4, 55);
        if (L.count % 5 === 0) fx.float(wx, wy, `${L.count}!`, L.color, z.flip);
        if (L.count >= this.goal && this.winner < 0) { this.winner = L.i; s.done = true; fx.sfx('perfect'); fx.shake(6); }
      }
    }
  },
  draw(ctx) {
    const at = this.s.at;
    for (const L of this.lanes) {
      const z = this.zones[L.i], top = -z.h / 2 + 12, gy = this.mouth + 48;
      zoneBegin(ctx, z);
      zonePanel(ctx, z, 'rgba(255,255,255,.2)');
      // belt
      ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      rr(ctx, -31, top, 62, this.mouth + 30 - top, 16); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e6def6'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let y = top + 14 + (L.scroll % 29); y < this.mouth - 26; y += 29) { ctx.moveTo(-12, y - 6); ctx.lineTo(0, y); ctx.lineTo(12, y - 6); }
      ctx.stroke();
      // race bar: how close to the goal
      const barH = this.mouth + 24 - top, fill = barH * clamp(L.count / this.goal, 0, 1);
      ctx.fillStyle = 'rgba(43,31,69,.25)'; rr(ctx, -66, top + 4, 12, barH, 6); ctx.fill();
      if (fill > 2) { ctx.fillStyle = L.color; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; rr(ctx, -66, top + 4 + barH - fill, 12, fill, 6); ctx.fill(); ctx.stroke(); }
      label(ctx, `${L.count}`, 62, gy - 4, 30, '#ffffff');
      label(ctx, `of ${this.goal}`, 62, gy + 20, 12, '#ffffff', 3.5);
      // the chomp ring
      ctx.strokeStyle = L.color; ctx.lineWidth = 4; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -at * 20;
      disc(ctx, 0, this.mouth, 22); ctx.stroke(); ctx.setLineDash([]);
      let near = 0;
      for (const it of L.items) {
        if (it.y < top - 2) continue;
        ctx.globalAlpha = clamp((it.y - top + 2) / 18, 0, 1);
        drawSnack(ctx, it.kind, 0, it.y, 14, 0);
        const d = Math.abs(it.y - this.mouth);
        if (d < 40) near = Math.max(near, 1 - d / 40);
      }
      ctx.globalAlpha = 1;
      const dizzy = L.stun > 0;
      drawGob(ctx, 0, gy, 25, dizzy ? shade(SOCK, 0.25) : L.color, {
        sx: 1 + L.chomp * 0.14, sy: 1 - L.chomp * 0.16, mouth: dizzy ? 0.5 : Math.max(near * 0.8, L.chomp), ly: -0.8,
        lx: dizzy ? Math.sin(at * 18) : 0, face: dizzy && Math.floor(at * 6) % 2 ? 'ouch' : '',
      });
      ctx.restore();
    }
  },
  hud(i) { return `${this.lanes[i].count} of ${this.goal}`; },
  padState(i) { return this.lanes[i].stun > 0 ? 'dim' : ''; },
  result() {
    return {
      places: placesFrom(this.lanes.map((L) => [-L.count])),
      notes: this.lanes.map((L) => plural(L.count, 'snack')),
    };
  },
  demo(ctx, t) {
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(ctx, 44, -8, 32, 62, 10); ctx.fill(); ctx.stroke();
    let near = 0;
    for (let j = 0; j < 3; j++) {
      const y = ((t * 34 + j * 26) % 78) - 14;
      if (y < 44) drawSnack(ctx, j === 1 ? 'sock' : SNACKS[j], 60, y, 8, 0);
      if (j !== 1 && y > 26 && y < 48) near = 1;
    }
    drawGob(ctx, 60, 60, 15, PLAYERS[0].color, { mouth: near * 0.8, ly: -0.8 });
  },
};

// HOT PEPPER
// Rule: one Gob holds a pepper with a burning fuse. If it is yours, tap to toss it to the next player (clockwise).
//       When the fuse runs out, whoever has it takes a hit. Three bangs per round. Fewest hits wins.
// Tuning: fuses last 6.5-9 s, then 5-7 s, then 3.5-5.5 s, with 1.6 s between them (about 20-26 s in all).
//         A toss flies for 0.42 s. After a catch you need 0.28 s to get a grip.
//         Tapping when the pepper is not yours makes you flinch for 0.7 s; catch it mid-flinch and the grip takes 0.9 s.
const pepper = {
  id: 'pepper', name: 'Hot Pepper', rule: 'Got the pepper? Tap to toss it!', verb: 'TOSS', bg: '#2f2560',
  init(s) {
    this.s = s;
    const seats = s.n === 2 ? [[92, 250], [268, 250]] : [[82, 362], [278, 362], [82, 98], [278, 98]];
    const ring = s.n === 2 ? [0, 1] : s.n === 3 ? [2, 1, 0] : [2, 3, 1, 0];   // clockwise on screen
    this.next = [];
    ring.forEach((p, k) => { this.next[p] = ring[(k + 1) % ring.length]; });
    this.gobs = s.players.map((p, i) => {
      const flip = s.n > 2 && i > 1;
      return { i, color: p.color, x: seats[i][0], y: seats[i][1], flip, px: seats[i][0], py: seats[i][1] + (flip ? 54 : -54), hits: 0, soot: 0, flinch: 0, grab: 0, sq: 0, ouch: 0 };
    });
    this.fuses = [lerp(6.5, 9, s.rng()), lerp(5, 7, s.rng()), lerp(3.5, 5.5, s.rng())];
    s.dur = this.fuses[0] + this.fuses[1] + this.fuses[2] + 3 * 1.6 + 0.6;   // the timer bar runs out just after the last bang
    this.booms = 0; this.fuse = this.fuses[0]; this.fuseMax = this.fuse; this.tick = 0;
    this.holder = (s.rng() * s.n) | 0; this.fly = null; this.pause = 0;
  },
  update(dt) {
    const s = this.s, fx = s.fx, G = this.gobs;
    for (const g of G) {
      g.flinch = Math.max(0, g.flinch - dt); g.grab = Math.max(0, g.grab - dt);
      g.ouch = Math.max(0, g.ouch - dt); g.sq *= Math.exp(-9 * dt);
    }
    if (this.pause > 0) {   // smoke clearing after a bang
      this.pause -= dt;
      if (this.pause <= 0) {
        if (this.booms >= 3) { s.done = true; return; }
        this.fuse = this.fuseMax = this.fuses[this.booms];
        G[this.holder].grab = 0.28; fx.sfx('squeak');
      }
      return;
    }
    for (const g of G) {
      if (!s.input.pressed[g.i]) continue;
      if (this.holder === g.i) {
        if (g.grab > 0) continue;
        this.fly = { from: g.i, to: this.next[g.i], t: 0 };
        this.holder = -1; g.sq = -0.8;
        fx.sfx('jump'); fx.haptic(10);
      } else if (!(this.fly && this.fly.to === g.i) && g.flinch <= 0) {
        g.flinch = 0.7;
        fx.sfx('deny'); fx.float(g.x, g.py, 'Too soon!', '#ffffff', g.flip);
      }
    }
    if (this.fly) {
      this.fly.t += dt / 0.42;
      if (this.fly.t >= 1) {
        const g = G[this.fly.to];
        this.holder = g.i; this.fly = null; g.sq = 0.7;
        g.grab = g.flinch > 0 ? 0.9 : 0.28;
        fx.sfx('land'); fx.haptic(10); fx.puff(g.px, g.py, '#ffffff', 4, 50);
        if (g.grab > 0.5) fx.float(g.px, g.py, 'Butterfingers!', g.color, g.flip);
      }
    }
    this.fuse -= dt; this.tick -= dt;
    if (this.tick <= 0) { this.tick = clamp(this.fuse / 9, 0.09, 0.5); fx.sfx('tick'); }
    if (this.fuse > 0) return;
    // BANG. A pepper still in the air lands on the catcher.
    const v = G[this.holder >= 0 ? this.holder : this.fly.to];
    v.hits++; v.soot = Math.min(1, v.hits * 0.45); v.ouch = 1.4; v.sq = 1; v.flinch = 0;
    this.booms++; this.holder = v.i; this.fly = null; this.pause = 1.6;
    fx.sfx('boom'); fx.haptic(120); fx.shake(12);
    fx.puff(v.px, v.py, '#3a3142', 16, 150); fx.puff(v.x, v.y, '#ffe04a', 10, 190); fx.puff(v.x, v.y, '#ff4b2b', 8, 120);
    fx.float(v.x, v.py, 'BOOM!', '#ffe04a', v.flip);
  },
  draw(ctx) {
    const s = this.s, at = s.at, G = this.gobs;
    // dotted path showing which way the pepper travels
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([2, 13]); ctx.lineDashOffset = -at * 30;
    for (const g of G) { const to = G[this.next[g.i]]; ctx.beginPath(); ctx.moveTo(g.px, g.py); ctx.lineTo(to.px, to.py); ctx.stroke(); }
    ctx.setLineDash([]);
    // three little peppers in the middle: one goes dark after each bang
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = k < this.booms ? 0.28 : 1;
      drawSnack(ctx, 'pepper', FW / 2 + (k - 1) * 30, s.n === 2 ? 120 : FH / 2, 10, 0);
    }
    ctx.globalAlpha = 1;
    for (const g of G) {
      const rot = g.flip ? Math.PI : 0, mine = this.holder === g.i && this.pause <= 0;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; oval(ctx, g.x, g.y + (g.flip ? -34 : 34), 32, 8); ctx.fill();
      drawGob(ctx, g.x + (mine ? Math.sin(at * 45) * 1.5 : 0), g.y, 34, g.color, {
        rot, soot: g.soot, sx: 1 + g.sq * 0.2, sy: 1 - g.sq * 0.2, ly: mine ? -0.9 : 0,
        face: g.ouch > 0 ? 'ouch' : g.flinch > 0 ? 'shut' : '', mouth: g.ouch > 0 ? 0.9 : mine ? 0.6 : 0,
      });
    }
    const frac = clamp(this.fuse / this.fuses[0], 0, 1);
    if (this.fly) {
      const a = G[this.fly.from], b = G[this.fly.to], k = this.fly.t, up = Math.sin(Math.PI * k);
      drawHotPepper(ctx, lerp(a.px, b.px, k), lerp(a.py, b.py, k), 18 * (1 + 0.5 * up), frac, at);
    } else if (this.holder >= 0 && this.pause < 0.35) {
      const g = G[this.holder];
      drawHotPepper(ctx, g.px, g.py + Math.sin(at * 30) * (1 - frac) * 2, 18, frac, at);
    }
  },
  hud(i) { return `Hits ${this.gobs[i].hits}`; },
  padState(i) { return this.pause <= 0 && this.holder === i ? 'hot' : 'dim'; },
  result() {
    return {
      places: placesFrom(this.gobs.map((g) => [g.hits])),
      notes: this.gobs.map((g) => (g.hits ? plural(g.hits, 'hit') : 'No hits!')),
    };
  },
  demo(ctx, t) {
    const k = (t % 1.8) / 1.8, a = k < 0.5 ? k * 2 : 2 - k * 2, e = a * a * (3 - 2 * a);
    drawGob(ctx, 24, 56, 15, PLAYERS[2].color, { lx: 0.6, ly: -0.6 });
    drawGob(ctx, 96, 56, 15, PLAYERS[1].color, { lx: -0.6, ly: -0.6 });
    drawHotPepper(ctx, lerp(26, 94, e), 32 - Math.sin(Math.PI * e) * 14, 9, 1 - (t % 3.6) / 3.6, t);
  },
};

// SPOON FLING
// Rule: a power meter sweeps up and down beside your spoon. Tap to fling your Gob at the target.
//       Three flings each, in three waves: everybody flings, everybody watches, then the next wave starts.
//       Your best landing counts. Closest to the middle wins.
// Tuning: the green band on the meter (0.72) lands on the bullseye. The meter sweeps faster on each fling
//         (0.85, 1.1, 1.35 sweeps per second). Score = 100 minus the distance from the middle.
//         Each landing is shown for 1.5 s. A Gob that waits 6 s flings by itself, so nobody waits long and
//         the round always ends (about 26 s at most; 30 s safety timer).
const SWEET = 0.72;
const spoon = {
  id: 'spoon', name: 'Spoon Fling', rule: 'Tap to fling. Land in the middle!', verb: 'FLING', bg: '#58c9ab',
  init(s) {
    this.s = s; s.dur = 30; this.endT = 0;
    this.target = s.n === 2 ? { x: 180, y: 190 } : { x: 180, y: 230 };
    const spots = s.n === 2 ? [[60, 410], [300, 410]] : [[60, 415], [300, 415], [60, 45], [300, 45]];
    this.pl = s.players.map((p, i) => {
      const x = spots[i][0], y = spots[i][1], dx = this.target.x - x, dy = this.target.y - y, L = Math.hypot(dx, dy);
      return {
        i, color: p.color, flip: s.n > 2 && i > 1, x, y, ux: dx / L, uy: dy / L, L,
        left: 3, phase: s.rng(), mode: 'aim', idle: 0, power: 0, fly: null, rest: 0, sq: 0, best: -1, marks: [],
      };
    });
  },
  meter(P) { return tri(P.phase); },
  update(dt) {
    const s = this.s, fx = s.fx;
    let finished = true;
    for (const P of this.pl) {
      P.sq *= Math.exp(-8 * dt);
      if (P.mode === 'aim') {
        P.idle += dt; P.phase += dt * (0.85 + 0.25 * (3 - P.left));
        if (s.input.pressed[P.i] || P.idle > 6) {
          P.power = this.meter(P);
          const reach = P.power / SWEET * P.L, wob = (s.rng() - 0.5) * 8;
          P.fly = { t: 0, dur: 0.7 + 0.3 * P.power, x: P.x + P.ux * reach - P.uy * wob, y: P.y + P.uy * reach + P.ux * wob };
          P.mode = 'fly'; P.left--;
          fx.sfx('fling'); fx.haptic(15);
        }
      } else if (P.mode === 'fly') {
        P.fly.t += dt / P.fly.dur;
        if (P.fly.t >= 1) {
          const d = Math.hypot(P.fly.x - this.target.x, P.fly.y - this.target.y), score = Math.max(0, 100 - Math.round(d));
          P.marks.push({ x: P.fly.x, y: P.fly.y, score });
          const better = score > P.best;
          if (better) P.best = score;
          P.mode = 'rest'; P.rest = 1.5; P.sq = 1;
          fx.puff(P.fly.x, P.fly.y, P.color, 8, 80);
          if (score >= 90) { fx.sfx('perfect'); fx.shake(7); fx.haptic(40); fx.float(P.fly.x, P.fly.y, `${score}! Bullseye!`, '#ffe04a', P.flip); }
          else { fx.sfx(better ? 'bigEat' : 'land'); fx.haptic(15); fx.shake(2); fx.float(P.fly.x, P.fly.y, `${score}`, P.color, P.flip); }
        }
      } else if (P.mode === 'rest') {
        P.rest -= dt;
        if (P.rest <= 0) { P.mode = 'wait'; P.fly = null; }
      }
      if (P.mode !== 'wait') finished = false;
    }
    if (!finished) return;   // somebody in this wave is still aiming, flying or landing
    if (this.pl[0].left > 0) { for (const P of this.pl) { P.mode = 'aim'; P.idle = 0; } return; }
    this.endT += dt;
    if (this.endT > 0.7) s.done = true;
  },
  draw(ctx) {
    const s = this.s, at = s.at, T = this.target;
    // target
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(43,31,69,.2)'; disc(ctx, T.x, T.y + 6, 92); ctx.fill();
    ctx.fillStyle = PAPER; disc(ctx, T.x, T.y, 90); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b9a8ff'; disc(ctx, T.x, T.y, 62); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAPER; disc(ctx, T.x, T.y, 36); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe04a'; disc(ctx, T.x, T.y, 14 + Math.sin(at * 5)); ctx.fill(); ctx.stroke();
    // every landing so far; the best one gets a white ring
    for (const P of this.pl) {
      for (const m of P.marks) {
        if (m.score === P.best) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; disc(ctx, m.x, m.y, 9); ctx.stroke(); }
        ctx.fillStyle = P.color; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; disc(ctx, m.x, m.y, 6.5); ctx.fill(); ctx.stroke();
      }
    }
    for (const P of this.pl) {
      const rot = P.flip ? Math.PI : 0, side = P.x < FW / 2 ? -1 : 1, m = this.meter(P), aiming = P.mode === 'aim';
      // spoon
      ctx.save();
      ctx.translate(P.x, P.y); ctx.rotate(Math.atan2(P.uy, P.ux));
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#d9d2ea';
      rr(ctx, -44, -5, 40, 10, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1ecfb'; oval(ctx, 6, 0, 21, 17); ctx.fill(); ctx.stroke();
      ctx.restore();
      // power meter, the right way up for its owner
      ctx.save();
      ctx.translate(P.x + side * 40, P.y + (P.flip ? 26 : -26)); ctx.rotate(rot);
      ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(ctx, -8, -38, 16, 76, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a6f03c'; rr(ctx, -6.5, 38 - 76 * (SWEET + 0.07), 13, 76 * 0.14, 3); ctx.fill();
      const v = aiming ? m : P.power, my = 34 - 68 * v;
      ctx.fillStyle = P.color; ctx.lineWidth = 2.5; rr(ctx, -12, my - 5, 24, 10, 5); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 3; k++) { ctx.fillStyle = k < P.left ? P.color : 'rgba(43,31,69,.3)'; disc(ctx, (k - 1) * 11, 50, 4); ctx.fill(); }
      if (aiming && P.idle > 3) label(ctx, `${Math.ceil(6 - P.idle)}`, 0, -52, 18, '#ffffff');
      ctx.restore();
      if (aiming || P.mode === 'wait') {
        const wig = aiming ? m : 0;
        drawGob(ctx, P.x + P.ux * 5, P.y + P.uy * 5 + (P.flip ? 6 : -6), 15, P.color, { rot, sx: 1 + wig * 0.12, sy: 1 - wig * 0.18, ly: -0.6, mouth: aiming ? wig * 0.5 : 0.6 });
      }
    }
    for (const P of this.pl) {   // Gobs in the air and just landed go on top
      if (!P.fly) continue;
      const rot = P.flip ? Math.PI : 0, k = Math.min(1, P.fly.t), e = k * (2 - k), up = Math.sin(Math.PI * k);
      const x = lerp(P.x, P.fly.x, e), y = lerp(P.y, P.fly.y, e);
      ctx.fillStyle = 'rgba(43,31,69,.25)'; oval(ctx, x, y + (P.flip ? -4 : 4), 13 * (1 - up * 0.4), 5 * (1 - up * 0.4)); ctx.fill();
      if (P.mode === 'fly') drawGob(ctx, x, y + (P.flip ? 1 : -1) * up * 46, 15 * (1 + 0.45 * up), P.color, { rot: rot + k * TAU * 2, mouth: 0.8 });
      else drawGob(ctx, x, y, 15, P.color, { rot, sx: 1 + P.sq * 0.35, sy: 1 - P.sq * 0.35, face: P.sq > 0.3 ? 'shut' : '', mouth: 0.5 });
    }
  },
  hud(i) { const P = this.pl[i]; return P.best < 0 ? `${plural(P.left, 'fling')} left` : `Best ${P.best} · ${P.left} left`; },
  padState(i) { return this.pl[i].mode === 'aim' ? '' : 'dim'; },
  result() {
    return {
      places: placesFrom(this.pl.map((P) => [-Math.max(0, P.best)])),
      notes: this.pl.map((P) => `Best ${Math.max(0, P.best)}`),
    };
  },
  demo(ctx, t) {
    const k = (t % 2) / 2, f = clamp(k / 0.5, 0, 1), e = f * (2 - f), up = Math.sin(Math.PI * f);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.fillStyle = PAPER; disc(ctx, 90, 42, 26); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b9a8ff'; disc(ctx, 90, 42, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe04a'; disc(ctx, 90, 42, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1ecfb'; oval(ctx, 16, 66, 12, 8); ctx.fill(); ctx.stroke();
    drawGob(ctx, lerp(16, 90, e), lerp(60, 42, e) - up * 26, 11 * (1 + 0.3 * up), PLAYERS[3].color, { rot: f < 1 ? f * TAU : 0, mouth: 0.7, sy: f >= 1 ? 0.85 : 1 });
  },
};

// SNACK GRAB
// Rule: snacks rain down two columns. Tap to hop to the other column.
//       Your own snack: +1. Somebody else's snack: THEY get the point. A sock: -1 (never below 0).
// Tuning: 30 s round. A new snack every 0.62 s, speeding up to 0.4 s. Half are yours, 3 in 10 belong to a
//         rival, 2 in 10 are socks. Everyone gets the same pattern. A hop takes 0.13 s.
const grab = {
  id: 'grab', name: 'Snack Grab', rule: 'Tap to hop. Catch your own snack!', verb: 'HOP', bg: '#8fb4c9',
  init(s) {
    this.s = s; s.dur = 30; this.spawnIn = 0.5;
    this.zones = zonesFor(s.n);
    const h = this.zones[0].h;
    this.far = -h / 2 - 14; this.gy = h / 2 - 46; this.fallT = s.n === 2 ? 2.3 : 1.5;
    this.pl = s.players.map((p, i) => ({ i, name: p.name, color: p.color, snack: p.snack, side: i % 2 ? 1 : -1, from: i % 2 ? 1 : -1, hop: 1, still: 0, score: 0, combo: 0, ouch: 0, yum: 0, items: [] }));
  },
  take(P, it) {
    const fx = this.s.fx, z = this.zones[P.i], wx = worldX(z, it.col * 36), wy = worldY(z, this.gy - 26);
    if (it.owner < 0) {
      const lost = P.score > 0;
      if (lost) P.score--;
      P.combo = 0; P.ouch = 0.6;
      fx.sfx('yuck'); fx.haptic(30); fx.puff(wx, wy, SOCK, 8, 70);
      fx.float(wx, wy, lost ? 'Sock! -1' : 'Sock! Yuck!', '#c4d65a', z.flip);
    } else if (it.owner === P.i) {
      P.score++; P.combo++; P.yum = 1;
      fx.sfx('eat', P.combo - 1); fx.haptic(8); fx.puff(wx, wy, '#ffffff', 4, 50);
      fx.float(wx, wy, '+1', P.color, z.flip);
    } else {
      const O = this.pl[it.owner], zo = this.zones[O.i];
      O.score++; P.combo = 0;
      fx.sfx('prank'); fx.haptic(15);
      fx.float(wx, wy, `+1 for ${O.name}`, O.color, z.flip);
      fx.float(worldX(zo, 0), worldY(zo, this.gy - 50), 'A gift! +1', O.color, zo.flip);
    }
  },
  update(dt) {
    const s = this.s;
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      this.spawnIn += lerp(0.62, 0.4, clamp(s.t / s.dur, 0, 1));
      const col = s.rng() < 0.5 ? -1 : 1, roll = s.rng(), pick = (s.rng() * (s.n - 1)) | 0, spin = s.rng() * 6;
      for (const P of this.pl) {
        const owner = roll < 0.5 ? P.i : roll < 0.8 ? (P.i + 1 + pick) % s.n : -1;
        P.items.push({ col, owner, k: 0, spin });
      }
    }
    for (const P of this.pl) {
      P.still = s.input.pressed[P.i] ? 0 : P.still + dt; // stand still too long and Gob nods off: no more free snacks
      if (s.input.pressed[P.i] % 2) { P.from = P.side; P.side = -P.side; P.hop = 0; s.fx.sfx('stretch', 0.7); }
      P.hop = Math.min(1, P.hop + dt / 0.13);
      P.ouch = Math.max(0, P.ouch - dt); P.yum = Math.max(0, P.yum - dt * 5);
      const here = P.hop >= 0.5 ? P.side : P.from;
      for (let k = P.items.length - 1; k >= 0; k--) {
        const it = P.items[k];
        it.k += dt / this.fallT;
        if (it.k >= 1 && it.k <= 1.07 && it.col === here && P.still < 4) { this.take(P, it); P.items.splice(k, 1); }
        else if (it.k > 1.3) P.items.splice(k, 1);
      }
    }
  },
  draw(ctx) {
    const at = this.s.at, dark = 'rgba(43,31,69,.16)';
    for (const P of this.pl) {
      const z = this.zones[P.i];
      zoneBegin(ctx, z);
      zonePanel(ctx, z, 'rgba(255,255,255,.34)');
      label(ctx, `${P.score}`, 0, -z.h / 2 + 62, 76, dark, 0);
      // the two landing spots
      ctx.fillStyle = dark;
      oval(ctx, -36, this.gy + 24, 26, 8); ctx.fill();
      oval(ctx, 36, this.gy + 24, 26, 8); ctx.fill();
      for (const it of P.items) {
        const y = lerp(this.far, this.gy - 6, it.k), x = it.col * 36;
        if (y < -z.h / 2 + 4) continue;
        ctx.globalAlpha = clamp((y + z.h / 2 - 4) / 16, 0, 1) * clamp((1.3 - it.k) / 0.2, 0, 1);
        if (it.owner >= 0) {
          const O = this.pl[it.owner];
          ctx.fillStyle = shade(O.color, 0.55); ctx.strokeStyle = O.color; ctx.lineWidth = 3;
          disc(ctx, x, y, 19); ctx.fill(); ctx.stroke();
          drawSnack(ctx, O.snack, x, y, 12, Math.sin(at * 3 + it.spin) * 0.25);
        } else drawSnack(ctx, 'sock', x - 3, y, 14, Math.sin(at * 3 + it.spin) * 0.25);
      }
      ctx.globalAlpha = 1;
      const e = easeOut(P.hop), air = Math.sin(Math.PI * P.hop), land = P.hop >= 1 ? 0 : air;
      drawGob(ctx, lerp(P.from, P.side, e) * 36, this.gy - air * 16, 22, P.ouch > 0 ? shade(SOCK, 0.25) : P.color, {
        sx: 1 - land * 0.12 + P.yum * 0.12, sy: 1 + land * 0.14 - P.yum * 0.12, ly: -0.8,
        mouth: P.ouch > 0 ? 0.5 : 0.25 + P.yum * 0.6, face: P.ouch > 0.3 ? 'ouch' : P.still >= 4 ? 'shut' : '',
      });
      if (P.still >= 4) label(ctx, 'ASLEEP! HOP!', 0, this.gy - 58 - Math.abs(Math.sin(at * 5)) * 5, 20, '#ffffff', 5);
      ctx.restore();
    }
  },
  hud(i) { return plural(this.pl[i].score, 'point'); },
  result() {
    return {
      places: placesFrom(this.pl.map((P) => [-P.score])),
      notes: this.pl.map((P) => plural(P.score, 'point')),
    };
  },
  demo(ctx, t) {
    const beat = Math.floor(t / 0.8), k = (t % 0.8) / 0.8, side = beat % 2 ? 1 : -1, hop = clamp(k / 0.25, 0, 1);
    const x = 60 + lerp(-side, side, easeOut(hop)) * 20;
    drawSnack(ctx, 'bun', 60 + side * 20, lerp(-8, 44, k), 8, 0);
    drawGob(ctx, x, 60 - Math.sin(Math.PI * hop) * 8, 14, PLAYERS[0].color, { ly: -0.8, mouth: k > 0.8 ? 0.8 : 0.2 });
  },
};

// WALL BUSTER
// Rule: mash to eat and grow. A Grump sentry dozes on the wall. First comes a "!" and a beep; half a second
//       later it turns round. Tap while it is looking and you shrink by a third.
//       First to the number on the wall breaks through. Otherwise the biggest Gob wins.
// Tuning: 35 s round, wall number 75. The Grump dozes 1.6-4 s, warns for 0.5 s, looks for 0.9-1.8 s.
//         After being caught you are safe for 0.45 s, so one slip costs one shrink.
const wall = {
  id: 'wall', name: 'Wall Buster', rule: 'Mash to grow. Freeze when Grump looks!', verb: 'MUNCH', bg: '#5a3d8a',
  init(s) {
    this.s = s; s.dur = 35; this.goal = 75; this.winner = -1;
    this.zones = zonesFor(s.n);
    this.mode = 'doze'; this.clock = 2 + s.rng() * 1.5; this.turn = 0;
    this.pl = s.players.map((p, i) => ({ i, color: p.color, size: 1, show: 1, combo: 0, safe: 0, chomp: 0, ouch: 0 }));
  },
  update(dt) {
    const s = this.s, fx = s.fx;
    this.clock -= dt;
    if (this.clock <= 0) {
      if (this.mode === 'doze') { this.mode = 'warn'; this.clock = 0.5; fx.sfx('spotted'); fx.haptic(15); }
      else if (this.mode === 'warn') { this.mode = 'look'; this.clock = 0.9 + s.rng() * 0.9; fx.sfx('grump'); }
      else { this.mode = 'doze'; this.clock = 1.6 + s.rng() * 2.4; }
    }
    this.turn = lerp(this.turn, this.mode === 'look' ? 1 : 0, 1 - Math.exp(-22 * dt));
    for (const P of this.pl) {
      P.safe = Math.max(0, P.safe - dt); P.ouch = Math.max(0, P.ouch - dt); P.chomp = Math.max(0, P.chomp - dt * 7);
      P.show = lerp(P.show, P.size, 1 - Math.exp(-14 * dt));
      const taps = Math.min(3, s.input.pressed[P.i]);
      if (!taps) continue;
      const z = this.zones[P.i], wx = worldX(z, 0), wy = worldY(z, this.gobY(z, P.show) - 30);
      if (this.mode === 'look') {
        if (P.safe > 0) continue;
        const lost = P.size - Math.max(1, Math.floor(P.size * 2 / 3));
        P.size -= lost; P.safe = 0.45; P.ouch = 0.7; P.combo = 0;
        fx.sfx('bonk'); fx.haptic(40); fx.shake(4); fx.puff(wx, wy, '#8d7bb5', 8, 90);
        fx.float(wx, wy, lost ? `Caught! -${lost}` : 'Caught!', '#ff6a6a', z.flip);
      } else {
        P.size += taps; P.combo += taps; P.chomp = 1;
        fx.sfx('eat', Math.min(10, (P.combo / 4) | 0)); fx.haptic(6);
        if (P.size >= this.goal && this.winner < 0) {
          this.winner = P.i; s.done = true;
          fx.sfx('wallBreak'); fx.haptic(120); fx.shake(13);
          fx.puff(wx, worldY(z, this.wallY(z)), '#c9643f', 18, 200); fx.puff(wx, worldY(z, this.wallY(z)), '#ffffff', 8, 120);
          fx.float(wx, wy, 'SMASH!', '#ffe04a', z.flip);
        }
      }
    }
  },
  wallY(z) { return -z.h / 2 + 40; },
  gobY(z, size) { return lerp(z.h / 2 - 48, this.wallY(z) + 78, clamp(size / this.goal, 0, 1)); },
  draw(ctx) {
    const at = this.s.at, looking = this.mode === 'look', warn = this.mode === 'warn';
    for (const P of this.pl) {
      const z = this.zones[P.i], wy = this.wallY(z), gy = this.gobY(z, P.show), r = 15 + 21 * clamp(P.show / this.goal, 0, 1);
      const broke = this.winner === P.i;
      zoneBegin(ctx, z);
      zonePanel(ctx, z, looking ? 'rgba(255,90,90,.26)' : 'rgba(255,255,255,.14)');
      if (looking) {   // the Grump's glare
        ctx.fillStyle = 'rgba(255,224,74,.2)';
        ctx.beginPath(); ctx.moveTo(-10, wy); ctx.lineTo(10, wy); ctx.lineTo(60, z.h / 2 - 12); ctx.lineTo(-60, z.h / 2 - 12); ctx.closePath(); ctx.fill();
      }
      // brick wall with its number
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#c9643f';
      if (broke) {
        rr(ctx, -z.w / 2 + 10, wy - 20, 40, 40, 7); ctx.fill(); ctx.stroke();
        rr(ctx, z.w / 2 - 50, wy - 20, 40, 40, 7); ctx.fill(); ctx.stroke();
      } else {
        rr(ctx, -z.w / 2 + 10, wy - 20, z.w - 20, 40, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#9c4326'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-z.w / 2 + 14, wy); ctx.lineTo(z.w / 2 - 14, wy);
        for (let x = -60; x <= 60; x += 40) { ctx.moveTo(x, wy - 17); ctx.lineTo(x, wy); ctx.moveTo(x + 20, wy); ctx.lineTo(x + 20, wy + 17); }
        ctx.stroke();
        ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3; rr(ctx, 34, wy - 14, 42, 28, 9); ctx.fill(); ctx.stroke();
        label(ctx, `${this.goal}`, 55, wy + 1, 19, INK, 0);
        drawGrump(ctx, -30, wy - 4 + (warn ? Math.sin(at * 40) * 1.5 : 0), 17, this.turn);
        if (warn) label(ctx, '!', -62, wy, 34 + 5 * Math.sin(at * 30), '#ffe04a');
        else if (!looking) label(ctx, 'z', -58 + Math.sin(at * 2) * 3, wy - 4, 16, '#d8c8ff', 3.5);
      }
      const y = broke ? wy : gy;
      drawGob(ctx, P.ouch > 0 ? Math.sin(at * 60) * 2 : 0, y, r, P.color, {
        sx: 1 + P.chomp * 0.1, sy: 1 - P.chomp * 0.12, ly: -0.8, mouth: P.ouch > 0 ? 0.6 : P.chomp * 0.9,
        face: P.ouch > 0 ? 'ouch' : looking ? 'shut' : '',
      });
      label(ctx, `${P.size}`, 0, y + r + 20, 26, '#ffffff');
      ctx.restore();
    }
  },
  hud(i) { return `Size ${this.pl[i].size} of ${this.goal}`; },
  padState() { return this.mode === 'look' ? 'stop' : this.mode === 'warn' ? 'warn' : ''; },
  result() {
    return {
      places: placesFrom(this.pl.map((P) => [-P.size])),
      notes: this.pl.map((P) => (P.i === this.winner ? 'Broke the wall!' : `Size ${P.size}`)),
    };
  },
  demo(ctx, t) {
    const k = (t % 3) / 3, turn = k > 0.6 && k < 0.9 ? 1 : 0, grow = k < 0.6 ? k / 0.6 : 0.66;
    ctx.fillStyle = '#c9643f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; rr(ctx, 8, 6, 104, 20, 5); ctx.fill(); ctx.stroke();
    drawGrump(ctx, 60, 12, 10, turn);
    if (k > 0.48 && k <= 0.6) label(ctx, '!', 84, 14, 20, '#ffe04a');
    drawGob(ctx, 60, 58, 9 + 7 * grow, PLAYERS[2].color, { ly: -0.8, mouth: turn ? 0 : 0.5 + 0.4 * Math.sin(t * 22), face: turn ? 'shut' : '' });
  },
};

// Add a new mini-game by writing an object like the six above and listing it here.
export const GAMES = [sumo, gulp, pepper, spoon, grab, wall];

// ------------------------------------------------------------------ 4. the shell

const MISSION_S = 7;      // the mission card waits this long, or until every player taps
const STANDINGS_S = 10;   // the standings wait this long, or until every player taps
const KIND_WORDS = [
  'Just warming up!', 'Saving the best for last.', 'Big comeback coming!', 'Still the cutest Gob here.',
  'Slow and snacky wins the race.', 'The next one is yours!', 'Plenty of snacks left to win.',
];
const IN_GAME = { mission: 1, countdown: 1, play: 1, finish: 1, standings: 1 };

// Particles, floating words and screen shake. Kept apart from the rules so a round can run without them.
function makeFx(play, buzz) {
  const parts = [], words = [];
  let shake = 0;
  const CONFETTI = ['#ffe04a', '#ff3e9a', '#a6f03c', '#56b6ff', '#ffffff', '#ff4b2b'];
  return {
    sfx: play, haptic: buzz,
    shake(a) { shake = Math.min(14, Math.max(shake, a)); },
    puff(x, y, color, n = 6, speed = 60) {
      for (let k = 0; k < n && parts.length < 240; k++) {
        const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.65);
        parts.push({ kind: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 4, t: 0, life: 0.35 + Math.random() * 0.3, color, rot: 0, vr: 0 });
      }
    },
    confetti(n) {
      for (let k = 0; k < n && parts.length < 240; k++) {
        parts.push({ kind: 1, x: Math.random() * FW, y: -20 - Math.random() * 180, vx: (Math.random() - 0.5) * 70, vy: 130 + Math.random() * 130, r: 4 + Math.random() * 4, t: 0, life: 3.4, color: CONFETTI[k % CONFETTI.length], rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 });
      }
    },
    float(x, y, text, color = '#ffffff', flip = false) {
      if (words.length >= 26) words.shift();
      words.push({ x: clamp(x, 44, FW - 44), y, text, color, flip, t: 0 });
    },
    clear() { parts.length = 0; words.length = 0; shake = 0; },
    update(dt) {
      shake *= Math.exp(-10 * dt);
      if (shake < 0.3) shake = 0;
      for (let k = parts.length - 1; k >= 0; k--) {
        const p = parts[k];
        p.t += dt;
        if (p.t >= p.life) { parts[k] = parts[parts.length - 1]; parts.pop(); continue; }
        if (p.kind === 0) { const drag = Math.exp(-3.5 * dt); p.vx *= drag; p.vy *= drag; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      }
      for (let k = words.length - 1; k >= 0; k--) { words[k].t += dt; if (words[k].t >= 0.95) words.splice(k, 1); }
    },
    draw(ctx) {
      for (const p of parts) {
        const k = p.t / p.life;
        ctx.fillStyle = p.color;
        if (p.kind === 0) { ctx.globalAlpha = 1 - k; disc(ctx, p.x, p.y, p.r * (1 + k)); ctx.fill(); continue; }
        ctx.globalAlpha = Math.min(1, (1 - k) * 4);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); ctx.restore();
      }
      for (const w of words) {
        const k = w.t / 0.95, pop = k < 0.14 ? 0.4 + (k / 0.14) * 0.8 : 1 + Math.max(0, 0.2 - (k - 0.14) * 2), rise = 36 * easeOut(k);
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.save();
        ctx.translate(w.x, w.y + (w.flip ? rise : -rise));
        if (w.flip) ctx.rotate(Math.PI);
        ctx.scale(pop, pop);
        label(ctx, w.text, 0, 0, 18, w.color);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
    get shakeNow() { return shake; },
  };
}

const SHELL_HTML = `
<canvas class="party-canvas"></canvas>
<div class="party-field">
  <div class="party-timer far"><i></i></div>
  <div class="party-timer near"><i></i></div>
  <div class="party-banner"></div>
  <div class="party-banner flip"></div>
</div>
<button class="party-pause" type="button" data-act="pause" aria-label="Pause">II</button>

<section class="party-layer party-setup">
  <div class="party-title">PARTY TIME!</div>
  <p class="party-tag">One phone. One big button each.</p>
  <div class="party-card">
    <div class="party-opt"><span>Players</span>
      <div class="party-seg" data-key="n"><button type="button" data-v="2">2</button><button type="button" data-v="3">3</button><button type="button" data-v="4">4</button></div>
    </div>
    <div class="party-phone" data-id="phone"><em>Lay the phone flat.<br>Sit by your corner.</em></div>
    <div class="party-opt"><span>Games</span>
      <div class="party-seg" data-key="len"><button type="button" data-v="5">5</button><button type="button" data-v="7">7</button><button type="button" data-v="9">9</button></div>
    </div>
  </div>
  <button class="party-btn primary huge" type="button" data-act="start">START</button>
  <button class="party-btn ghost small" type="button" data-act="exit">Back</button>
</section>

<section class="party-layer party-draw">
  <div class="party-kicker light" data-id="dKicker"></div>
  <div class="party-title small" data-id="dTitle"></div>
  <div class="party-cards" data-id="cards"></div>
</section>

<section class="party-layer in-field party-mission">
  <div class="party-sheet">
    <div class="mission-far" data-id="mFar"></div>
    <div class="party-kicker" data-id="mKicker"></div>
    <div class="party-ribbon" data-id="mName"></div>
    <canvas class="mission-demo" data-id="mDemo" width="360" height="240"></canvas>
    <p class="mission-rule" data-id="mRule"></p>
    <div class="party-ready"><span>Tap your button when you are ready</span><div class="party-dots" data-id="mDots"></div></div>
    <div class="party-wait"><i data-id="mWait"></i></div>
  </div>
</section>

<section class="party-layer in-field party-standings">
  <div class="party-sheet">
    <div class="party-ribbon" data-id="sTitle"></div>
    <div class="party-kicker" data-id="sKicker"></div>
    <div class="st-rows" data-id="sRows"></div>
    <p class="st-kind" data-id="sKind"></p>
    <div class="party-ready"><span>Everyone tap to go on</span><div class="party-dots" data-id="sDots"></div></div>
    <div class="party-wait"><i data-id="sWait"></i></div>
    <button class="party-btn ghost small" type="button" data-act="end">End set now</button>
  </div>
</section>

<section class="party-layer party-podium">
  <div class="party-title" data-id="pTitle"></div>
  <p class="party-tag" data-id="pTag"></p>
  <div class="pod-stage" data-id="pStage"></div>
  <div class="pod-actions" data-id="pActions">
    <button class="party-btn primary" type="button" data-act="again">Play again</button>
    <button class="party-btn" type="button" data-act="exit">Back</button>
  </div>
</section>

<section class="party-layer party-paused">
  <div class="party-sheet">
    <div class="party-ribbon">Paused</div>
    <button class="party-btn primary" type="button" data-act="resume">Keep playing</button>
    <button class="party-btn" type="button" data-act="end">End set now</button>
    <button class="party-btn ghost small" type="button" data-act="exit">Back</button>
  </div>
</section>`;

function shuffle(list) {
  for (let k = list.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [list[k], list[j]] = [list[j], list[k]]; }
  return list;
}
const joinNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

// initParty({ sfx, haptic, onExit }) -> { open() }
// open() shows the party overlay. onExit({ gamesPlayed }) is called when the players go back to the den.
export function initParty({ sfx = null, haptic = null, onExit = null } = {}) {
  const play = (name, ...args) => { const f = sfx && sfx[name]; if (typeof f === 'function') { try { f.apply(sfx, args); } catch (e) { /* sound is optional */ } } };
  const buzz = (ms) => { if (typeof haptic === 'function') { try { haptic(ms); } catch (e) { /* optional */ } } };
  const fx = makeFx(play, buzz);
  const doc = document;

  const cfg = { n: 2, len: 5 };
  const ui = {}, pads = [], cards = [], pointers = new Map();
  const held = [0, 0, 0, 0], keyDown = [false, false, false, false], queued = { pressed: [0, 0, 0, 0], released: [0, 0, 0, 0] };
  const view = { k: 1, ox: 0, oy: 0 };
  let isOpen = false, raf = 0, last = 0, paused = false, shaking = false, gamesPlayed = 0, lastGameId = '';
  let phase = 'setup', phaseT = 0, step = 0;
  let set = null, game = null, state = null, result = null, banked = true;
  let ready = [], hudText = [], padMode = [];
  let hops = [], flipAt = 0, doneAt = 0, pickCard = null;   // card draw
  let rows = [], stand = null;                              // standings

  // ---- build the DOM once
  if (!doc.querySelector('link[href*="party.css"]')) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = new URL('../party.css', import.meta.url).href;
    doc.head.appendChild(link);
  }
  const root = doc.createElement('div');
  root.className = 'party-root n2'; root.hidden = true; root.dataset.phase = 'setup';
  root.innerHTML = SHELL_HTML;
  (doc.getElementById('app') || doc.body).appendChild(root);
  root.querySelectorAll('[data-id]').forEach((el) => { ui[el.dataset.id] = el; });
  const cv = root.querySelector('.party-canvas'), ctx = cv.getContext('2d');
  const field = root.querySelector('.party-field');
  const timers = [...root.querySelectorAll('.party-timer i')], banners = [...root.querySelectorAll('.party-banner')];
  const demoCtx = ui.mDemo.getContext('2d');

  // A little canvas with one player's Gob on it, for buttons, rows and the podium.
  function face(i, px, o) {
    const c = doc.createElement('canvas'), k = 2;
    c.width = c.height = px * k; c.style.width = c.style.height = `${px}px`;
    const g = c.getContext('2d');
    g.scale(k, k);
    drawGob(g, px / 2, px * 0.47, px * 0.37, PLAYERS[i].color, o || { mouth: 0.35 });
    return c;
  }

  PLAYERS.forEach((p, i) => {
    const seat = doc.createElement('i');
    seat.className = `seat p${i + 1}`; seat.style.setProperty('--c', p.color);
    seat.appendChild(face(i, 34)); seat.insertAdjacentHTML('beforeend', `<b>${p.name}</b>`);
    ui.phone.appendChild(seat);

    const el = doc.createElement('div');
    el.className = `party-pad p${i + 1}`; el.style.setProperty('--c', p.color);
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Player ${i + 1} button`);
    el.innerHTML = '<span class="pad-face"></span><b class="pad-verb"></b><small class="pad-info"></small><i class="pad-tick">✓</i>';
    el.firstChild.appendChild(face(i, 40));
    root.appendChild(el);
    pads.push({ el, verb: el.querySelector('.pad-verb'), info: el.querySelector('.pad-info') });
    // Pointer events tracked by id, so four fingers can press four buttons at the same moment.
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, i);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
      press(i);
    });
    const lift = (e) => { if (pointers.get(e.pointerId) !== i) return; pointers.delete(e.pointerId); release(i); };
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift); el.addEventListener('lostpointercapture', lift);
  });

  GAMES.forEach((g) => {
    const el = doc.createElement('div');
    el.className = 'party-pick';
    el.innerHTML = `<div class="pick-in"><div class="pick-back">?</div><div class="pick-front"><canvas width="240" height="160"></canvas><b>${g.name}</b></div></div>`;
    ui.cards.appendChild(el);
    const icon = el.querySelector('canvas'), c = icon.getContext('2d');
    icon.style.background = g.bg || '';
    c.scale(2, 2);
    if (g.demo) g.demo(c, 0.3);
    cards.push({ id: g.id, el, back: el.querySelector('.pick-back') });
  });

  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('click', (e) => {
    const seg = e.target.closest('.party-seg button');
    if (seg) { cfg[seg.parentNode.dataset.key] = +seg.dataset.v; play('click'); paintSetup(); return; }
    const btn = e.target.closest('[data-act]');
    if (btn) act(btn.dataset.act);
  });
  ui.cards.parentNode.addEventListener('pointerdown', () => {   // tap to hurry the card draw along
    if (phase !== 'draw') return;
    phaseT = Math.max(phaseT, step < 1 ? flipAt : doneAt);
  });

  // ---- input
  function press(i) {
    if (!set || i >= set.n || !IN_GAME[phase]) return;
    held[i]++; queued.pressed[i]++;
    pads[i].el.classList.add('down');
    if (paused || ready[i]) return;
    if ((phase === 'mission' && phaseT > 0.9) || (phase === 'standings' && phaseT > 1.5)) {
      ready[i] = true;
      pads[i].el.classList.add('ready');
      const dot = (phase === 'mission' ? ui.mDots : ui.sDots).children[i];
      if (dot) dot.classList.add('on');
      play('click'); buzz(10);
    }
  }
  function release(i) {
    if (held[i] <= 0) return;
    held[i]--;
    if (held[i] > 0) return;
    queued.released[i]++;
    pads[i].el.classList.remove('down');
  }
  function releaseAll() {
    pointers.clear();
    for (let i = 0; i < 4; i++) { held[i] = 0; keyDown[i] = false; queued.pressed[i] = 0; queued.released[i] = 0; pads[i].el.classList.remove('down'); }
  }
  function onKey(e) {
    if (e.code === 'Escape') { if (e.type === 'keydown' && !e.repeat) act(paused ? 'resume' : 'pause'); return; }
    const i = KEYS[e.code];
    if (i == null || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (e.type === 'keydown') { if (!e.repeat && !keyDown[i]) { keyDown[i] = true; press(i); if (held[i] === 0) keyDown[i] = false; } }
    else if (keyDown[i]) { keyDown[i] = false; release(i); }
  }

  // ---- small view helpers
  function go(name) {
    phase = name; phaseT = 0; step = 0;
    root.dataset.phase = name;
    root.classList.toggle('in-game', !!IN_GAME[name]);
  }
  function banner(text, kind) {
    for (const b of banners) { b.textContent = text; b.className = b.className.replace(/ (on|count|go|long)\b/g, ''); }
    void banners[0].offsetWidth;   // restart the CSS animation
    for (const b of banners) b.className += ` on ${kind}`;
  }
  function setPads(verb) {
    for (let i = 0; i < 4; i++) {
      pads[i].verb.textContent = verb; pads[i].info.textContent = PLAYERS[i].name;
      pads[i].el.className = `party-pad p${i + 1}${held[i] > 0 ? ' down' : ''}`;
      hudText[i] = ''; padMode[i] = '';
    }
  }
  function resetReady(dots) {
    ready = Array(set.n).fill(false);
    dots.innerHTML = PLAYERS.slice(0, set.n).map((p) => `<i style="--c:${p.color}"></i>`).join('');
  }
  function setTimer(frac, hurry) {
    const v = `scaleX(${clamp(frac, 0, 1).toFixed(4)})`;
    timers[0].style.transform = v; timers[1].style.transform = v;
    if (hurry !== root.classList.contains('hurry')) root.classList.toggle('hurry', hurry);
  }
  function layout() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const r = root.getBoundingClientRect(), f = field.getBoundingClientRect();
    const sc = Math.max(0.1, Math.min(f.width / FW, f.height / FH));
    view.k = sc * dpr;
    view.ox = (f.left - r.left + (f.width - FW * sc) / 2) * dpr;
    view.oy = (f.top - r.top + (f.height - FH * sc) / 2) * dpr;
  }
  function paintSetup() {
    root.querySelectorAll('.party-seg button').forEach((b) => b.classList.toggle('on', cfg[b.parentNode.dataset.key] === +b.dataset.v));
    [...ui.phone.querySelectorAll('.seat')].forEach((s, i) => s.classList.toggle('off', i >= cfg.n));
  }

  // ---- phases
  function enterSetup() {
    set = null; game = null; state = null; paused = false;
    root.classList.remove('is-paused');
    fx.clear(); paintSetup(); go('setup');
  }
  function startSet() {
    set = { n: cfg.n, len: cfg.len, played: 0, totals: Array(cfg.n).fill(0), bag: [], pick: null };
    root.classList.remove('n2', 'n3', 'n4'); root.classList.add(`n${set.n}`);
    releaseAll(); layout(); enterDraw();
  }
  // The bag holds every game once. Nothing repeats until the bag is empty.
  function drawFromBag() {
    if (!set.bag.length) {
      set.bag = shuffle(GAMES.slice());
      const end = set.bag.length - 1;
      if (end > 0 && set.bag[end].id === lastGameId) [set.bag[0], set.bag[end]] = [set.bag[end], set.bag[0]];
    }
    const g = set.bag.pop();
    lastGameId = g.id;
    return g;
  }
  function enterDraw() {
    game = null; state = null; fx.clear();
    set.pick = drawFromBag();
    ui.dKicker.textContent = `Game ${set.played + 1} of ${set.len}`;
    ui.dTitle.textContent = 'Which game is next?';
    const open = [];
    cards.forEach((c, k) => {
      const used = c.id !== set.pick.id && !set.bag.some((g) => g.id === c.id);
      c.el.className = `party-pick${used ? ' used' : ''}`; c.back.textContent = used ? '✓' : '?';
      if (!used) open.push(k);
      if (c.id === set.pick.id) pickCard = c;
    });
    // A light hops over the cards that are still in the bag, slows down, and stops on the pick.
    hops = [];
    const target = open.indexOf(cards.indexOf(pickCard)), n = open.length > 1 ? 8 + ((Math.random() * open.length) | 0) : 0;
    let t = 0.4, gap = 0.08;
    for (let k = n; k >= 0; k--) { hops.push({ t, card: cards[open[(((target - k) % open.length) + open.length) % open.length]] }); t += gap; gap *= 1.2; }
    flipAt = t; doneAt = t + 1.3;
    go('draw');
  }
  function tickDraw() {
    while (hops.length && phaseT >= hops[0].t) {
      const h = hops.shift();
      for (const c of cards) c.el.classList.toggle('cur', c === h.card);
      play('tick');
    }
    if (step === 0 && phaseT >= flipAt) {
      step = 1; hops.length = 0;
      for (const c of cards) c.el.classList.toggle('cur', c === pickCard);
      pickCard.el.classList.add('flip');
      ui.dTitle.textContent = `${set.pick.name}!`;
      play('gate'); buzz(20);
    }
    if (phaseT >= doneAt) enterMission();
  }
  function enterMission() {
    game = set.pick;
    state = makeRoundState(set.n, { seed: (Math.random() * 4294967296) >>> 0, fx });
    game.init(state); state.taps = Array(set.n).fill(0);
    result = null; banked = true;
    root.dataset.game = game.id; root.style.setProperty('--bg', game.bg || '#56b6ff');
    ui.mKicker.textContent = `Game ${set.played + 1} of ${set.len}`;
    ui.mName.textContent = game.name; ui.mRule.textContent = game.rule;
    ui.mFar.textContent = game.rule;   // the same rule again, upside down, for the players on the far side
    releaseAll(); setPads('READY?'); resetReady(ui.mDots); setTimer(1, false);
    go('mission'); play('bigEat');
  }
  function tickMission() {
    demoCtx.setTransform(3, 0, 0, 3, 0, 0); demoCtx.clearRect(0, 0, 120, 80);
    if (game.demo) game.demo(demoCtx, phaseT);
    ui.mWait.style.transform = `scaleX(${clamp(1 - phaseT / MISSION_S, 0, 1).toFixed(3)})`;
    if (phaseT >= MISSION_S || ready.every(Boolean)) { setPads(game.verb); go('countdown'); step = -1; }
  }
  function tickCountdown() {
    const k = Math.floor(phaseT / 0.72);
    if (k === step) return;
    step = k;
    if (k < 3) { banner(String(3 - k), 'count'); play('star', k); buzz(10); return; }
    banner('GO!', 'go'); play('rush'); buzz(30);
    for (let i = 0; i < 4; i++) { queued.pressed[i] = 0; queued.released[i] = 0; }
    go('play');
  }
  function tickPlay(dt) {
    const inp = state.input;
    for (let i = 0; i < set.n; i++) {
      inp.down[i] = held[i] > 0; inp.pressed[i] = queued.pressed[i]; inp.released[i] = queued.released[i]; state.taps[i] += queued.pressed[i];
      queued.pressed[i] = 0; queued.released[i] = 0;
    }
    stepRound(game, state, dt);
    setTimer(1 - state.t / state.dur, state.dur - state.t < 5);
    for (let i = 0; i < set.n; i++) {
      const text = game.hud ? game.hud(i) : PLAYERS[i].name;
      if (text !== hudText[i]) { hudText[i] = text; pads[i].info.textContent = text; }
      const mode = game.padState ? game.padState(i) : '';
      if (mode !== padMode[i]) {
        if (padMode[i]) pads[i].el.classList.remove(`is-${padMode[i]}`);
        if (mode) pads[i].el.classList.add(`is-${mode}`);
        padMode[i] = mode;
      }
    }
    if (!state.done) return;
    result = game.result(); banked = false;
    { const on = state.taps.map((t) => t > 0), pl = result.places.slice(); if (on.includes(false)) { // nobody wins a game they never touched
      result.places = pl.map((p, i) => (on[i] ? 1 + pl.filter((q, k) => on[k] && q < p).length : set.n)); result.idle = on.map((x) => !x); result.notes = result.notes.map((t, i) => (on[i] ? t : 'No taps, no points')); } }
    for (let i = 0; i < set.n; i++) { if (padMode[i]) pads[i].el.classList.remove(`is-${padMode[i]}`); padMode[i] = ''; }
    const timeUp = state.t >= state.dur;
    banner(timeUp ? "TIME'S UP!" : 'FINISH!', 'go long'); play('gate'); buzz(40);
    go('finish');
  }
  // Add a finished round to the totals, once. Returns the totals from before and the points gained.
  function bank() {
    if (banked || !result) return null;
    banked = true; set.played++; gamesPlayed++;
    const before = set.totals.slice(), gain = result.places.map((p, i) => (result.idle && result.idle[i] ? 0 : pointsFor(p)));
    gain.forEach((g, i) => { set.totals[i] += g; });
    return { before, gain };
  }
  function enterStandings() {
    const got = bank();
    if (!got) { enterDraw(); return; }
    const n = set.n, places = result.places, max = set.len * 3, before = got.before, gain = got.gain;
    const order = (totals) => totals.map((t, i) => i).sort((a, b) => totals[b] - totals[a] || a - b);
    const width = (t) => `${(20 + 80 * t / max).toFixed(1)}%`;
    const winners = PLAYERS.slice(0, n).filter((p, i) => places[i] === 1).map((p) => p.name);
    ui.sTitle.textContent = !winners.length ? 'Nobody played!' : winners.length === n ? 'A tie!' : winners.length === 1 ? `${winners[0]} wins!` : `${joinNames(winners)} win!`;
    ui.sKicker.textContent = `Game ${set.played} of ${set.len} · ${game.name}`;
    ui.sRows.style.setProperty('--rows', n);
    ui.sRows.innerHTML = '';
    const slots = order(before);
    rows = PLAYERS.slice(0, n).map((p, i) => {
      const el = doc.createElement('div');
      el.className = 'st-row'; el.style.setProperty('--c', p.color); el.style.setProperty('--slot', slots.indexOf(i));
      el.innerHTML = `<b class="st-name">${p.name}</b><div class="st-track"><i class="st-fill" style="width:${width(before[i])}"><span class="st-face"></span><em class="st-crown">👑</em></i></div><b class="st-total">${before[i]}</b><span class="st-plus">+${gain[i]}</span><small class="st-note"></small>`;
      el.querySelector('.st-note').textContent = result.notes ? result.notes[i] : '';
      el.querySelector('.st-face').appendChild(face(i, 34, { mouth: places[i] === 1 ? 0.8 : 0.2, face: places[i] === 1 ? 'shut' : '' }));
      ui.sRows.appendChild(el);
      return { el, fill: el.querySelector('.st-fill'), total: el.querySelector('.st-total'), plus: el.querySelector('.st-plus'), shown: before[i] };
    });
    const low = Math.min(...set.totals), high = Math.max(...set.totals);
    const lastOnes = PLAYERS.slice(0, n).filter((p, i) => set.totals[i] === low).map((p) => p.name);
    ui.sKind.textContent = low === high ? 'All level. Anyone can win this!' : `${joinNames(lastOnes)}: ${KIND_WORDS[(Math.random() * KIND_WORDS.length) | 0]}`;
    ui.sKind.classList.remove('show');
    stand = { before, gain, byPlace: order(places.map((p) => -p)), after: order(set.totals), width, high, shown: 0, t1: 0.5 + n * 0.22 + 0.3 };
    releaseAll(); setPads('NEXT ▸'); resetReady(ui.sDots);
    go('standings');
  }
  function tickStandings() {
    const S = stand, n = set.n;
    // 1. the "+3" chips pop in, best place first
    while (S.shown < n && phaseT >= 0.5 + S.shown * 0.22) { rows[S.byPlace[S.shown]].plus.classList.add('show'); play('coin'); S.shown++; }
    // 2. bars grow and the totals count up
    if (step === 0 && phaseT >= S.t1) { step = 1; rows.forEach((r, i) => { r.fill.style.width = S.width(set.totals[i]); r.el.classList.add('grow'); }); }
    if (step >= 1 && step < 3) {
      const k = clamp((phaseT - S.t1) / 0.8, 0, 1);
      rows.forEach((r, i) => {
        const v = Math.round(S.before[i] + S.gain[i] * k);
        if (v !== r.shown) { r.shown = v; r.total.textContent = v; play('eat', Math.min(10, v)); }
      });
    }
    // 3. rows shuffle into the new order, then the crown lands
    if (step === 1 && phaseT >= S.t1 + 1) { step = 2; rows.forEach((r, i) => { r.el.classList.remove('grow'); r.el.style.setProperty('--slot', S.after.indexOf(i)); }); play('jump'); }
    if (step === 2 && phaseT >= S.t1 + 1.6) {
      step = 3;
      rows.forEach((r, i) => { r.total.textContent = set.totals[i]; r.el.classList.toggle('lead', set.totals[i] === S.high && S.high > 0); });
      ui.sKind.classList.add('show'); play('perfect'); buzz(20);
    }
    ui.sWait.style.transform = `scaleX(${clamp(1 - phaseT / STANDINGS_S, 0, 1).toFixed(3)})`;
    if (phaseT >= STANDINGS_S || ready.every(Boolean)) { if (set.played >= set.len) enterPodium(); else enterDraw(); }
  }
  function enterPodium() {
    const n = set.n, places = placesFrom(set.totals.map((t) => [-t]));
    const winners = PLAYERS.slice(0, n).filter((p, i) => places[i] === 1).map((p) => p.name);
    ui.pTitle.textContent = winners.length === 1 ? `${winners[0]} WINS!` : winners.length === n ? 'EVERYBODY WINS!' : `${winners.join(' & ')} WIN!`;
    ui.pTag.textContent = `${plural(set.played, 'game')} played. Well done, everyone!`;
    const byPlace = PLAYERS.slice(0, n).map((p) => p.i).sort((a, b) => places[a] - places[b] || a - b);
    const seats = [byPlace[1], byPlace[0], byPlace[2], byPlace[3]].filter((i) => i != null);   // winner in the middle
    const delay = [1.3, 0.9, 0.5, 0.1], tall = [150, 112, 82, 58];
    ui.pStage.innerHTML = '';
    for (const i of seats) {
      const el = doc.createElement('div'), place = places[i];
      el.className = `pod-col${place === 1 ? ' first' : ''}`;
      el.style.setProperty('--c', PLAYERS[i].color); el.style.setProperty('--d', `${delay[place - 1]}s`); el.style.setProperty('--h', `${tall[place - 1]}px`);
      el.innerHTML = `<span class="pod-face"><em class="pod-crown">👑</em></span><div class="pod-block"><b>${place}</b><small>${plural(set.totals[i], 'point')}</small></div><strong>${PLAYERS[i].name}</strong>`;
      el.firstChild.appendChild(face(i, 64, { mouth: place === 1 ? 0.9 : 0.3, face: place === 1 ? 'shut' : '' }));
      ui.pStage.appendChild(el);
    }
    ui.pActions.classList.remove('on');
    game = null; state = null; paused = false;
    root.classList.remove('is-paused');
    fx.clear(); releaseAll();
    go('podium'); play('gate');
  }
  function tickPodium() {   // all done in 2.8 s: blocks rise, Gobs hop on, crown and confetti, then the buttons
    if (step === 0 && phaseT >= 1.9) { step = 1; fx.confetti(110); play('win'); buzz(60); }
    if (step === 1 && phaseT >= 2.8) { step = 2; ui.pActions.classList.add('on'); }
  }

  function act(name) {
    if (name === 'start' || name === 'again') { play('click'); startSet(); }
    else if (name === 'exit') { play('click'); if (set && phase === 'finish') bank(); close(); }
    else if (name === 'pause') { if (!paused && IN_GAME[phase]) { paused = true; releaseAll(); root.classList.add('is-paused'); play('click'); } }
    else if (name === 'resume') { paused = false; releaseAll(); root.classList.remove('is-paused'); play('click'); }
    else if (name === 'end') {   // the game in progress, if any, is dropped; finished games keep their points
      play('click'); paused = false; root.classList.remove('is-paused');
      if (set && phase === 'finish') bank();   // that round was over: it counts
      if (set && set.played > 0) enterPodium(); else enterSetup();
    }
  }

  // ---- the loop: one canvas, one requestAnimationFrame, no layout work while playing
  function tick(dt) {
    phaseT += dt;
    fx.update(dt);
    if (state) state.at += dt;
    if (phase === 'play') tickPlay(dt);
    else if (phase === 'draw') tickDraw();
    else if (phase === 'mission') tickMission();
    else if (phase === 'countdown') tickCountdown();
    else if (phase === 'finish') { if (phaseT >= 1.5) enterStandings(); }
    else if (phase === 'standings') tickStandings();
    else if (phase === 'podium') tickPodium();
  }
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(view.k, 0, 0, view.k, view.ox, view.oy);
    if (game && state && IN_GAME[phase]) game.draw(ctx);
    fx.draw(ctx);
    const sh = fx.shakeNow;
    if (sh > 0) { cv.style.transform = `translate(${((Math.random() - 0.5) * 2 * sh).toFixed(1)}px,${((Math.random() - 0.5) * 2 * sh).toFixed(1)}px)`; shaking = true; }
    else if (shaking) { cv.style.transform = ''; shaking = false; }
  }
  function frame(now) {
    if (!isOpen) return;
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (paused) return;
    tick(dt);
    render();
  }

  function onHide() { if (doc.hidden) act('pause'); }   // phone call, app switch: wait for the players
  function open() {
    if (isOpen) return;
    isOpen = true; gamesPlayed = 0;
    root.hidden = false;
    enterSetup(); layout();
    window.addEventListener('resize', layout);
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
    window.addEventListener('blur', releaseAll);
    doc.addEventListener('visibilitychange', onHide);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', layout);
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
    window.removeEventListener('blur', releaseAll);
    doc.removeEventListener('visibilitychange', onHide);
    releaseAll(); fx.clear();
    cv.style.transform = ''; shaking = false;
    root.hidden = true;
    if (typeof onExit === 'function') onExit({ gamesPlayed });
  }

  return { open };
}
