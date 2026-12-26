// Particles, floating text pop-ups and camera shake.
import * as THREE from '../vendor/three.module.min.js';
import { geo } from './models.js';

const MAX = 260, M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), SC = new THREE.Vector3(), COL = new THREE.Color(), CAM = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export class FX {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.pool = []; this.live = [];
    this.shakeAmt = 0; this.offset = new THREE.Vector3(); this.carry = new THREE.Vector3(); this.clock = 0; this.said = new Map(); this.waiting = [];
    this.tmp = new THREE.Vector3();
    // every bit is a little cube, all drawn in one go
    const im = this.bits = new THREE.InstancedMesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    im.frustumCulled = false; im.setColorAt(0, COL.set(0xffffff)); for (let i = 0; i < MAX; i++) { im.setMatrixAt(i, ZERO); this.pool.push({ i, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, g: 0, size: 1, spin: 0, rot: 0 }); }
    scene.add(im);
  }
  // carry: how much of the ball's own speed the bits keep, so they burst around it instead of flying at the lens
  burst(pos, color, n = 10, { speed = 6, size = 0.18, grav = 18, life = 0.7, up = 1, spread = 1, carry = 0.8 } = {}) {
    for (let i = 0; i < n && this.pool.length; i++) {
      const p = this.pool.pop();
      this.bits.setColorAt(p.i, COL.set(Array.isArray(color) ? color[i % color.length] : color));
      p.p.copy(pos);
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * Math.PI * spread, s = speed * (0.4 + Math.random() * 0.8);
      p.v.set(Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * up + up * 2, Math.sin(a) * Math.cos(e) * s).addScaledVector(this.carry, carry);
      p.life = p.max = life * (0.6 + Math.random() * 0.7); p.g = grav; p.size = size * (0.6 + Math.random() * 0.9); p.spin = (Math.random() - 0.5) * 12; p.rot = Math.random() * 6;
      this.live.push(p);
    }
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }
  // Text that floats up from a world position (drawn in the DOM so it stays crisp).
  pop(text, worldPos, cls = '') {
    this.tmp.copy(worldPos).project(this.camera);
    if (this.tmp.z > 1) return;
    const big = /\bbig\b/.test(cls), last = this.said.get(text);
    if (last !== undefined && this.clock - last < 1.6 && this.clock >= last) return; // the same words twice in a row say nothing new
    if (big && this.bigT !== undefined && this.clock - this.bigT < 0.9 && this.clock >= this.bigT) return;
    if (big) this.bigT = this.clock; if (this.said.size > 80) this.said.clear(); this.said.set(text, this.clock);
    const el = document.createElement('div');
    el.className = 'pop ' + cls; el.textContent = text;
    el.style.left = ((this.tmp.x * 0.5 + 0.5) * 100) + '%';
    el.style.top = ((-this.tmp.y * 0.5 + 0.5) * 100) + '%';
    if (!cls.includes('bark')) this.layer.querySelectorAll('.pop:not(.bark)').forEach((e) => e.remove()); // the newest message only, never a pile
    this.layer.appendChild(el);
    if (!cls.includes('bark')) { /* keep it whole on the screen, and clear of the size over Chad's head */
      const W = this.layer.clientWidth || innerWidth, w = el.offsetWidth / 2 + 10, x = (this.tmp.x * 0.5 + 0.5) * W; el.style.left = Math.max(w, Math.min(W - w, x)) + 'px';
      const lab = document.getElementById('chonk'), lr = lab && lab.getBoundingClientRect(), y0 = this.layer.getBoundingClientRect().top; if (lr && lr.height) { const y = (-this.tmp.y * 0.5 + 0.5) * this.layer.clientHeight, top = lr.top - y0 - el.offsetHeight / 2 - 8; const near = Math.abs(x - (lr.left + lr.width / 2)) < w + lr.width / 2 + 40; if (y > top && near && y < lr.bottom - y0 + this.layer.clientHeight * 0.22) el.style.top = Math.max(110, top) + 'px'; } // above the size, never on the ball
    }
    if (cls.includes('bark')) { if (this.layer.querySelector('.pop:not(.bark)')) { el.remove(); return; } } else this.layer.querySelectorAll('.pop.bark').forEach((e) => e.remove()); // Chad does not talk over a message
    { const bn = this.layer.querySelector('.banner'); if (bn) { const a = bn.getBoundingClientRect(), b = el.getBoundingClientRect(); if (b.top < a.bottom && b.bottom > a.top) { el.remove(); return; } } } // a big message is up: the small one waits its turn
    setTimeout(() => el.remove(), 900);
  }
  // One shout at a time. pri 0: only if nobody is talking; 1: waits its turn; 2: the normal kind; 3: cuts in.
  banner(text, cls = '', pri = 2) {
    if (cls === 'fail') pri = 3;
    const c = this.cur, busy = c && this.clock >= c.t && this.clock - c.t < 1.15;
    if (busy && pri <= c.pri) {
      if (pri === 0 || c.text === text || this.waiting.some((w) => w.text === text)) return;
      this.waiting.push({ text, cls, pri, t: this.clock }); this.waiting.sort((x, y) => y.pri - x.pri); this.waiting.length = Math.min(2, this.waiting.length); return;
    }
    if (c) c.el.remove();
    const el = document.createElement('div');
    el.className = 'banner ' + cls; el.textContent = text;
    this.layer.querySelectorAll('.pop:not(.bark)').forEach((e) => e.remove());
    this.layer.appendChild(el); this.cur = { el, text, pri, t: this.clock }; this.shown = (this.shown || 0) + 1;
    { const lab = document.getElementById('chonk'), lr = lab && lab.getBoundingClientRect(), y0 = this.layer.getBoundingClientRect().top; if (lr && lr.height) { const top = el.offsetTop, h = el.offsetHeight; if (top + h > lr.top - y0 - 6 && top < lr.bottom - y0) el.style.top = Math.max(104, lr.top - y0 - h - 10) + 'px'; } } // never across the size over Chad's head
    setTimeout(() => el.remove(), 1300);
  }
  // a short message sliding in at the bottom left that never blocks play
  toast(text, cls = '') {
    this.layer.querySelectorAll('.toast').forEach((e) => e.remove());
    const el = document.createElement('div');
    el.className = 'toast ' + cls; el.textContent = text;
    this.layer.appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }
  // the last few things gulped, listed at the bottom left
  feed(text) {
    let box = this.layer.querySelector('.feed');
    if (!box) { box = document.createElement('div'); box.className = 'feed'; this.layer.appendChild(box); }
    const top = box.firstChild; // ten coconuts are one line that counts up, not ten lines
    if (top && top.dataset.t === text) { top.dataset.n = +top.dataset.n + 1; top.textContent = `${text} \u00d7${top.dataset.n}`; clearTimeout(top.kill); top.style.animation = 'none'; void top.offsetWidth; top.style.animation = ''; top.kill = setTimeout(() => top.remove(), 1700); return; }
    const el = document.createElement('div'); el.dataset.t = text; el.dataset.n = 1; el.textContent = text; box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    el.kill = setTimeout(() => el.remove(), 1700);
  }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  update(dt) {
    this.clock += dt;
    if (this.waiting.length && !(this.cur && this.clock - this.cur.t < 1.15)) { let w; while ((w = this.waiting.shift())) if (this.clock - w.t < 2.4) { this.banner(w.text, w.cls, w.pri); break; } }
    const im = this.bits, had = this.live.length; this.camera.getWorldPosition(CAM);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) { im.setMatrixAt(p.i, ZERO); this.live[i] = this.live[this.live.length - 1]; this.live.pop(); this.pool.push(p); continue; }
      p.v.y -= p.g * dt;
      p.p.addScaledVector(p.v, dt); p.rot += p.spin * dt;
      const k = p.life / p.max, near = p.p.distanceTo(CAM), z = Math.min(1, Math.max(0, (near - p.size * 8 - 1.2) / (p.size * 14 + 1.5))); // shrinks away before it can fill the lens
      M4.compose(p.p, QT.setFromEuler(EU.set(p.rot, p.rot * 0.8, 0)), SC.setScalar(p.size * Math.min(1, k * 2.2) * z)); im.setMatrixAt(p.i, M4);
    }
    if (had) im.instanceMatrix.needsUpdate = true;
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.6);
    const s = this.shakeAmt * this.shakeAmt;
    this.offset.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0);
  }
  clear() { for (const p of this.live) { this.bits.setMatrixAt(p.i, ZERO); this.pool.push(p); } this.bits.instanceMatrix.needsUpdate = true; this.live.length = 0; this.waiting.length = 0; this.cur = null; this.said.clear(); this.layer.querySelectorAll('.pop,.banner,.toast,.feed').forEach((e) => e.remove()); }
}
