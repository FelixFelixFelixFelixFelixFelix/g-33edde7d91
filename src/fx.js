// Particles, floating text pop-ups and camera shake.
import * as THREE from '../vendor/three.module.min.js';
import { geo } from './models.js';

const MAX = 260;
export class FX {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.pool = []; this.live = [];
    this.shakeAmt = 0; this.offset = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
    for (let i = 0; i < MAX; i++) {
      const m = new THREE.Mesh(i % 2 ? geo.box : geo.sphereLo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false; scene.add(m);
      this.pool.push({ m, v: new THREE.Vector3(), life: 0, max: 1, g: 0, size: 1, spin: 0 });
    }
  }
  burst(pos, color, n = 10, { speed = 6, size = 0.18, grav = 18, life = 0.7, up = 1, spread = 1 } = {}) {
    for (let i = 0; i < n && this.pool.length; i++) {
      const p = this.pool.pop();
      p.m.material.color.set(Array.isArray(color) ? color[i % color.length] : color);
      p.m.position.copy(pos);
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * Math.PI * spread, s = speed * (0.4 + Math.random() * 0.8);
      p.v.set(Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * up + up * 2, Math.sin(a) * Math.cos(e) * s);
      p.life = p.max = life * (0.6 + Math.random() * 0.7); p.g = grav; p.size = size * (0.6 + Math.random() * 0.9); p.spin = (Math.random() - 0.5) * 12;
      p.m.visible = true; p.m.material.opacity = 1;
      this.live.push(p);
    }
  }
  // Text that floats up from a world position (drawn in the DOM so it stays crisp).
  pop(text, worldPos, cls = '') {
    this.tmp.copy(worldPos).project(this.camera);
    if (this.tmp.z > 1) return;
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
  banner(text, cls = '') {
    this.layer.querySelectorAll('.banner').forEach((e) => e.remove()); // one at a time, never a pile
    const el = document.createElement('div');
    el.className = 'banner ' + cls; el.textContent = text;
    this.layer.querySelectorAll('.pop:not(.bark)').forEach((e) => e.remove());
    this.layer.appendChild(el);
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
    const el = document.createElement('div'); el.textContent = text; box.prepend(el);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => el.remove(), 1700);
  }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) { p.m.visible = false; this.live.splice(i, 1); this.pool.push(p); continue; }
      p.v.y -= p.g * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * dt;
      const k = p.life / p.max;
      p.m.scale.setScalar(p.size * (0.3 + k * 0.7));
      p.m.material.opacity = Math.min(1, k * 2);
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.6);
    const s = this.shakeAmt * this.shakeAmt;
    this.offset.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0);
  }
  clear() { for (const p of this.live) { p.m.visible = false; this.pool.push(p); } this.live.length = 0; this.layer.querySelectorAll('.pop,.banner,.toast,.feed').forEach((e) => e.remove()); }
}
