// Painted looks shared by the street levels and the circle levels: soft cloud sprites and a painted lawn for the island.
import * as THREE from '../vendor/three.module.min.js';

// ---- clouds: a soft painted cloud on a sprite, so it always faces the camera and never looks like a pile of balls
let CLOUD_TEX = null;
function cloudTexture() {
  if (CLOUD_TEX) return CLOUD_TEX;
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const puffs = [[0.5, 0.52, 0.3], [0.3, 0.62, 0.22], [0.7, 0.6, 0.24], [0.4, 0.4, 0.2], [0.6, 0.38, 0.18], [0.18, 0.72, 0.13], [0.84, 0.7, 0.14]];
  // shadow side first (a little blue-grey on the bottom), then the bright puffs, then a soft top highlight
  for (const [px, py, pr] of puffs) { const g = x.createRadialGradient(px * W, (py + 0.06) * H, 0, px * W, (py + 0.06) * H, pr * W); g.addColorStop(0, 'rgba(196,210,236,1)'); g.addColorStop(0.75, 'rgba(196,210,236,0.9)'); g.addColorStop(1, 'rgba(196,210,236,0)'); x.fillStyle = g; x.beginPath(); x.arc(px * W, (py + 0.06) * H, pr * W, 0, Math.PI * 2); x.fill(); }
  for (const [px, py, pr] of puffs) { const g = x.createRadialGradient(px * W, (py - 0.03) * H, 0, px * W, (py - 0.03) * H, pr * W * 0.95); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px * W, (py - 0.03) * H, pr * W * 0.95, 0, Math.PI * 2); x.fill(); }
  x.globalCompositeOperation = 'destination-in'; const fade = x.createLinearGradient(0, 0, 0, H); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.82, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = fade; x.fillRect(0, 0, W, H);
  CLOUD_TEX = new THREE.CanvasTexture(c); CLOUD_TEX.colorSpace = THREE.SRGBColorSpace; return CLOUD_TEX;
}
const CLOUD_MATS = new Map();
/** a soft cloud about `size` wide; tint colours it for other worlds */
export function cloudSprite(size, tint = 0xffffff, flip = false) {
  let m = CLOUD_MATS.get(tint);
  if (!m) { m = new THREE.SpriteMaterial({ map: cloudTexture(), color: tint, transparent: true, depthWrite: false, fog: true }); CLOUD_MATS.set(tint, m); }
  const s = new THREE.Sprite(m); s.scale.set(size * (flip ? -1 : 1), size * 0.5, 1); return s;
}

// ---- the island lawn for circle levels: mown stripes, speckles, gravel paths with edges and flower beds, all painted once
export function lawnTexture(ground, seed = 1) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const base = new THREE.Color(ground), css = (col, k = 1) => col.clone().multiplyScalar(k).getStyle();
  x.fillStyle = css(base); x.fillRect(0, 0, N, N);
  // mown stripes
  for (let i = 0; i < 16; i++) { x.fillStyle = css(base, i % 2 ? 1.07 : 0.95); x.fillRect(i * N / 16, 0, N / 16, N); }
  // grass speckles: little blades in light and dark
  for (let i = 0; i < 16000; i++) { const px = rnd() * N, py = rnd() * N, k = 0.8 + rnd() * 0.4; x.fillStyle = css(base, k); x.fillRect(px, py, 1.5, 3 + rnd() * 3); }
  const cx = N / 2, R = N / 2;
  // gravel paths: three rings and six spokes, each with a darker edge and gravel dots
  const gravel = new THREE.Color(0xe8d8a8), edge = base.clone().multiplyScalar(0.72);
  const pathStroke = (draw, w) => { x.lineCap = 'round'; x.strokeStyle = css(edge); x.lineWidth = w + 10; draw(); x.stroke(); x.strokeStyle = css(gravel); x.lineWidth = w; draw(); x.stroke(); };
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 6; pathStroke(() => { x.beginPath(); x.moveTo(cx - Math.cos(a) * R * 0.94, cx - Math.sin(a) * R * 0.94); x.lineTo(cx + Math.cos(a) * R * 0.94, cx + Math.sin(a) * R * 0.94); }, 18); }
  for (let k = 0; k < 3; k++) pathStroke(() => { x.beginPath(); x.arc(cx, cx, R * (0.295 + k * 0.28), 0, Math.PI * 2); }, 22);
  // gravel dots on the paths only (sample the path colour)
  const img = x.getImageData(0, 0, N, N), d = img.data, gs = gravel.getStyle().match(/\d+/g).map(Number), gr = [gs[0], gs[1], gs[2]];
  for (let i = 0; i < 60000; i++) { const px = (rnd() * N) | 0, py = (rnd() * N) | 0, o = (py * N + px) * 4; if (Math.abs(d[o] - gr[0]) < 6 && Math.abs(d[o + 1] - gr[1]) < 6) { const k = 0.82 + rnd() * 0.3; d[o] = Math.min(255, gr[0] * k); d[o + 1] = Math.min(255, gr[1] * k); d[o + 2] = Math.min(255, gr[2] * k); } }
  x.putImageData(img, 0, 0);
  // flower beds between the spokes
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) * Math.PI / 6, rr = R * (0.44 + (k % 2) * 0.28), bx = cx + Math.cos(a) * rr, by = cx + Math.sin(a) * rr;
    x.fillStyle = css(new THREE.Color(0x6a4a2a)); x.beginPath(); x.ellipse(bx, by, 26, 18, a, 0, Math.PI * 2); x.fill();
    const fc = ['#ff5fa2', '#ffd23f', '#ffffff', '#b08fff', '#ff7a3a'][k % 5]; for (let f = 0; f < 22; f++) { x.fillStyle = f % 3 ? fc : '#3fae3a'; x.beginPath(); x.arc(bx + (rnd() - 0.5) * 44, by + (rnd() - 0.5) * 30, 3 + rnd() * 2, 0, Math.PI * 2); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
