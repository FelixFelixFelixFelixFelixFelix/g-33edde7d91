// Story pictures: each city scene is posed with the game's own models and photographed into the comic panel,
// so every picture matches the look of the game. Nothing is stored: a picture is made when its slide shows.
import * as THREE from '../vendor/three.module.min.js';
import { makeThing, makeDecor, makeLandmark, makeHero, setHeroSize, addSwallowed, animateHero, makeLandmarkGlow, makeSignLetter } from './city-models.js';
import { TOUR, WORLDS, LOCAL, cityLook, feelLook } from './data.js';
import { THINGS } from './things.js';
import { save } from './save.js';
import { makePet } from './garden.js';
import { textSprite } from './models.js';

const cache = new Map();
let rnd = Math.random;
const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

function skyTex(top, bot) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128), hex = (n) => '#' + n.toString(16).padStart(6, '0');
  g.addColorStop(0, hex(top)); g.addColorStop(1, hex(bot)); x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// put a model on the ground at (x, z), scaled so it stands h tall
function stand(scene, m, h, x, z, yaw = 0, y = 0) {
  if (!m) return null;
  m.scale.setScalar(1); m.position.set(0, 0, 0); m.rotation.set(0, yaw, 0); m.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m), s = h / Math.max(0.001, b.max.y - b.min.y, (b.max.x - b.min.x) * 0.62, (b.max.z - b.min.z) * 0.62);
  m.scale.setScalar(s); m.position.set(x, y - b.min.y * s, z); scene.add(m);
  if (y < 0.01) blob(scene, x, z, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * s * 0.62);
  return m;
}
let blobGeo = null, blobMat = null;
function blob(scene, x, z, r) {
  if (!blobGeo) { blobGeo = new THREE.CircleGeometry(1, 24); blobGeo.userData = { keep: 1 }; blobMat = new THREE.MeshBasicMaterial({ color: 0x1b1530, transparent: true, opacity: 0.22, depthWrite: false }); }
  const m = new THREE.Mesh(blobGeo, blobMat); m.userData.shared = true; m.rotation.x = -Math.PI / 2; m.scale.set(r, r, 1); m.position.set(x, 0.035, z); scene.add(m); return m;
}
// big soft clouds and a glowing sun, so the sky is never empty
let puffGeo = null;
function skyDress(scene, space, sunCol) {
  if (space) return;
  if (!puffGeo) { puffGeo = new THREE.BoxGeometry(1.7, 1.7, 1.7); } /* box clouds, like everything else in the game */
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xdfe6f5, emissiveIntensity: 0.7, fog: false });
  for (let i = 0; i < 5; i++) {
    const cx = (i - 2) * 55 + (rnd() - 0.5) * 30, cy = 52 + rnd() * 26, cz = -220 - rnd() * 60, s = 6 + rnd() * 5, g = new THREE.Group();
    for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(puffGeo, white); b.userData.shared = true; b.scale.set(s * (1.1 - Math.abs(j - 2) * 0.18), s * 0.62, s * 0.8); b.position.set((j - 2) * s * 0.8, (j === 2 ? s * 0.35 : 0) + (j % 2) * s * 0.1, 0); g.add(b); }
    g.position.set(cx, cy, cz); scene.add(g);
  }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(9, 8), new THREE.MeshBasicMaterial({ color: sunCol, fog: false }));
  const halo = new THREE.Mesh(new THREE.CircleGeometry(24, 8), new THREE.MeshBasicMaterial({ color: sunCol, transparent: true, opacity: 0.28, fog: false, depthWrite: false }));
  sun.position.set(70, 75, -230); halo.position.set(70, 75, -231); sun.lookAt(0, 0, 0); halo.lookAt(0, 0, 0); scene.add(halo, sun);
}
// a darker edge round the picture: pulls the eye to the middle, like a comic panel
function vignette(ctx) {
  const W = ctx.canvas.width, H = ctx.canvas.height, g = ctx.createRadialGradient(W / 2, H * 0.48, W * 0.32, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, 'rgba(20,10,40,0)'); g.addColorStop(1, 'rgba(20,10,40,0.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
// a road sign pointing to the next city
function signpost(scene, text, x, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x2 = c.getContext('2d');
  x2.fillStyle = '#2f9e4f'; x2.fillRect(0, 0, 512, 160); x2.strokeStyle = '#ffffff'; x2.lineWidth = 10; x2.strokeRect(10, 10, 492, 140);
  x2.fillStyle = '#ffffff'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; let fs = 70; x2.font = `${fs}px 'Lilita One', sans-serif`;
  while (x2.measureText(text).width > 450 && fs > 30) { fs -= 4; x2.font = `${fs}px 'Lilita One', sans-serif`; } x2.fillText(text, 256, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.3), new THREE.MeshBasicMaterial({ map: t })); board.position.set(x, 3.4, z); board.rotation.y = -0.35; scene.add(board);
  for (const dx of [-1.5, 1.5]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x9aa3ad })); post.position.set(x + dx * Math.cos(0.35), 1.7, z + dx * Math.sin(0.35)); scene.add(post); }
  blob(scene, x, z, 1.6);
}
const tall = (id) => Math.min(2.6, Math.max(0.35, (THINGS[id] ? THINGS[id].r : 1) * 1.7));
function chad(scene, r, x, z, yaw, opts = {}) {
  const h = makeHero(save.hat || 'none'); setHeroSize(h, r);
  try { animateHero(h, 0.016, 1.3, { speed: opts.speed ?? 6, cheer: !!opts.cheer }); } catch (e) { /* a still pose is fine */ }
  h.position.set(x, r, z); h.rotation.y = yaw; scene.add(h); scene.userData.hero = h; scene.userData.heroR = r;
  scene.userData.heroShadow = blob(scene, x, z, r * 0.95);
  for (const id of opts.inside || []) { try { addSwallowed(h, id); } catch (e) { /* skip */ } }
  return h;
}
/* Chad on his own two feet, H tall, with no ball: the opening story, before he finds it */
function kid(scene, H, x, z, yaw) {
  const h = chad(scene, 1, x, z, yaw, { speed: 0 }), u = h.userData;
  u.orb.visible = u.rim.visible = u.glint.visible = false; if (u.halos) u.halos.visible = false;
  u.rider.scale.setScalar(H / 1.12); u.rider.position.y = 0; h.position.y = 0;
  scene.userData.heroR = 0; if (scene.userData.heroShadow) scene.userData.heroShadow.scale.set(H * 0.3, H * 0.3, 1);
  return h;
}
function landmark(scene, c, h, x, z, yaw = -0.5) {
  let m = null; try { m = makeLandmark(c.city); } catch (e) { m = null; }
  if (!m) m = makeThing(THINGS[c.landmark] ? c.landmark : 'castle');
  return stand(scene, m, h, x, z, yaw);
}
function skyline(scene, kinds, n, zFar, spread, hMin, hMax, trash) {
  for (let i = 0; i < n; i++) {
    const m = makeDecor(kinds[i % kinds.length], rnd); trash.push(m);
    const x = (i / (n - 1) - 0.5) * spread + (rnd() - 0.5) * 2, z = zFar - rnd() * 8 - Math.abs(x) * 0.12;
    stand(scene, m, hMin + rnd() * (hMax - hMin), x, z, rnd() * 6);
  }
}
function crowd(scene, ids, n, x0, x1, z0, z1, k = 1) {
  for (let i = 0; i < n; i++) { const id = ids[i % ids.length]; if (!THINGS[id]) continue;
    stand(scene, makeThing(id), tall(id) * k, x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), Math.PI + (rnd() - 0.5) * 1.6); }
}
function road(scene, cols, w = 7, x = 0) {
  const g = new THREE.PlaneGeometry(w, 400), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: cols[0] }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, -150); scene.add(m);
  const e = new THREE.Mesh(new THREE.PlaneGeometry(w + 1, 400), new THREE.MeshLambertMaterial({ color: 0xe8dccb })); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.01, -150); scene.add(e);
  for (let i = 0; i < 26; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff })); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.03, 6 - i * 4.2); scene.add(d); }
}

function build(a) {
  const c = a.ci != null ? TOUR[a.ci] : { city: '', country: '', landmark: a.lm, world: a.world }, w = WORLDS[c.world] || WORLDS[0], look = cityLook(c.city) || w.decor, locals = (a.things || LOCAL[c.city] || ['pigeon', 'cat']).filter((id) => THINGS[id]);
  const scene = new THREE.Scene(), trash = [], cam = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
  let sky = w.sky, ground = w.ground2, fog = w.fog;
  if (a.k === 'onward' && c.country !== 'Space') { sky = [0xff8a4c, 0xffe08a]; fog = 0xffd9a0; }
  const night = a.k === 'intro' && a.step === 1;
  if (a.k === 'intro') { if (night) { sky = [0x0b0a2a, 0x2c2670]; fog = 0x1a1648; } else if (a.step === 3) { sky = [0xff8a4c, 0xffe08a]; fog = 0xffd9a0; } else { sky = [0x6fc0ff, 0xdff4ff]; fog = 0xcfeaff; } }
  const fl = a.feel ? feelLook(a.feel, a.surface) : null;
  if (fl && fl.ground) ground = fl.ground;
  const bg = skyTex(sky[0], sky[1]); scene.background = bg; scene.fog = new THREE.Fog(fog, 60, 260);
  const space = c.country === 'Space';
  scene.add(new THREE.HemisphereLight(new THREE.Color(sky[0]).lerp(new THREE.Color(0xffffff), 0.6), 0x8a7a6a, 1.15));
  const sun = new THREE.DirectionalLight(a.k === 'onward' ? 0xffd2a0 : night ? 0xbcd0ff : 0xfff1dc, night ? 1.25 : 1.95); sun.position.set(8, 14, 6); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.55); rim.position.set(-8, 6, -10); scene.add(rim);
  skyDress(scene, space || night, a.k === 'onward' ? 0xffe6a8 : 0xfff6c8);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: ground })); gm.rotation.x = -Math.PI / 2; scene.add(gm);
  const roadCols = (fl && fl.road) || w.track || [0x6b7280];
  const aim = (px, py, pz, lx, ly, lz) => { cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz); scene.userData.eye = new THREE.Vector3(px, py, pz); scene.userData.look = new THREE.Vector3(lx, ly, lz); };

  switch (a.k) {
    case 'arrive': // Chad rolls into town: the skyline, the road, the locals
      road(scene, roadCols); skyline(scene, look, 11, -34, 70, 7, 22, trash);
      crowd(scene, locals, 7, 1.5, 9, -14, -3);
      if (a.ci != null) landmark(scene, c, 18, 14, -70, -0.9);
      chad(scene, 1.3, -0.9, 0, Math.PI + 0.35); aim(0.3, 2.9, 10.5, -0.2, 2.7, -8); break;
    case 'intro': { // the opening: a regular kid > the whole world in the night sky > the magic ball > the first roll
      const u = scene.userData, T = (id, h, x, z, yaw = 0, y = 0) => { if (!THINGS[id]) return null; const m = makeThing(id); trash.push(m); return stand(scene, m, h, x, z, yaw, y); };
      if (a.step === 0) {
        gm.material.color.set(0x8fd06a);
        T('house', 7.5, -5.4, -7, 0.5); T('tree', 8, 6.5, -10, 1); T('tree', 6, -12, -15, 2); T('mailbox', 1.25, 2.4, -0.6, -0.4); T('bench', 1.0, 4.8, -4.2, -0.6);
        u.dog = T('dog', 0.85, -1.5, 0.4, Math.PI - 0.7);
        skyline(scene, ['cottage', 'pine', 'cottage', 'maple'], 9, -42, 90, 4, 9, trash);
        kid(scene, 1.6, 0.3, 0, Math.PI + 0.15); aim(0.9, 1.5, 6.6, -0.3, 1.0, -2); break; }
      if (a.step === 1) {
        gm.material.color.set(0x2f6b4a);
        const bx = new THREE.BoxGeometry(1, 1, 1), g = new THREE.Group(); trash.push(g);
        g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x2f7df0, emissive: 0x1a4fc0, emissiveIntensity: 0.55, flatShading: true, fog: false })));
        const land = new THREE.MeshLambertMaterial({ color: 0x55c84a, emissive: 0x2f8a2a, emissiveIntensity: 0.5, fog: false }), ice = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xaab4d0, emissiveIntensity: 0.5, fog: false });
        for (let i = 0; i < 30; i++) { const v = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.9, rnd() - 0.5).normalize(), b = new THREE.Mesh(bx, i % 6 === 5 ? ice : land); b.position.copy(v).multiplyScalar(0.9); b.lookAt(0, 0, 0); b.scale.set(0.3 + rnd() * 0.36, 0.26 + rnd() * 0.34, 0.2); g.add(b); }
        g.scale.setScalar(4.3); g.position.set(0.6, 8.3, -15); scene.add(g); u.globe = g;
        const sg = new THREE.Group(), sm = new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }); trash.push(sg); scene.add(sg);
        for (let i = 0; i < 80; i++) { const st = new THREE.Mesh(bx, sm); st.scale.setScalar(0.25 + rnd() * 0.45); st.position.set((rnd() - 0.5) * 150, 6 + rnd() * 70, -60 - rnd() * 40); st.rotation.z = Math.PI / 4; sg.add(st); }
        u.think = [0, 1, 2].map((i) => { const b = new THREE.Mesh(bx, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); b.scale.setScalar(0.2 + i * 0.17); b.position.set(0.5 + i * 0.25, 2.1 + i * 0.7, 1.6 - i * 1.5); b.visible = false; sg.add(b); return b; });
        T('tree', 7, -8.5, -8, 1); T('house', 5.5, 9.5, -12, -0.6);
        kid(scene, 1.6, 0, 2.2, 0); aim(0.9, 2.0, 8.6, 0.2, 4.4, -10); break; }
      if (a.step === 2) {
        gm.material.color.set(0x8fd06a);
        T('bench', 1.0, -4.4, -3, 0.6); T('tree', 8.5, 5.8, -7, 1); T('duck', 0.5, -2.7, 2.3, 2.2); T('candy', 0.3, 3.0, 2.7, 0.4); T('cat', 0.7, 4.3, -0.4, -2.2);
        skyline(scene, ['pine', 'maple', 'cottage', 'pine'], 8, -42, 90, 4, 9, trash);
        chad(scene, 1.25, 0.9, -1.5, Math.PI + 0.1, { speed: 0, inside: ['candy', 'duck', 'apple'] });
        const g = makeLandmarkGlow(); g.scale.set(3, 0.2, 3); g.position.set(0.9, 0.05, -1.5); scene.add(g); u.glow = g;
        aim(0.2, 1.9, 7.6, 0.5, 1.5, -1.5); break; }
      road(scene, roadCols); skyline(scene, ['skyscraper', 'block', 'skyscraper', 'block'], 12, -74, 130, 12, 30, trash);
      for (let i = 0; i < 10; i++) { const m = makeDecor(i % 3 ? 'block' : 'skyscraper', rnd); trash.push(m); stand(scene, m, 7 + rnd() * 9, (i % 2 ? 1 : -1) * (8.5 + rnd() * 4), -6 - i * 6, rnd() * 6); }
      { const ids = ['candy', 'duck', 'cat', 'dog', 'mailbox', 'bench', 'car', 'bus', 'house'], hs = [0.35, 0.45, 0.6, 0.8, 1.2, 1.3, 2.0, 3.2, 5.5];
        u.row = ids.map((id, i) => ({ id, g: [0.06, 0.08, 0.12, 0.18, 0.25, 0.3, 0.5, 0.7, 0.9][i], z: -2 - i * 3.9, m: T(id, hs[i], i % 2 ? 1.1 : -1.1, -2 - i * 3.9, Math.PI + (rnd() - 0.5), 0.011) })).filter((q) => q.m); }
      chad(scene, 0.6, 0, 2, 0, { speed: 9 }); u.rNow = u.rT = 0.6; aim(2.6, 2.6, 9.5, 0, 1.4, -8); break; }
    case 'history': // the old days: the sight itself and the people of the town
      skyline(scene, c.country === 'Space' ? look : ['cottage', 'pine', 'hill', 'cottage'], 9, -40, 80, 4, 9, trash);
      landmark(scene, c, 15, 0, -22); crowd(scene, locals, 6, -8, 8, -9, -3);
      aim(0, 3.2, 12, 0, 6.2, -20); break;
    case 'meet': // small Chad, enormous sight
      road(scene, roadCols); skyline(scene, look, 8, -60, 120, 6, 16, trash);
      landmark(scene, c, 26, 2.5, -40); crowd(scene, locals, 4, 2, 7, -12, -5);
      chad(scene, 1.1, -1.2, 1.5, Math.PI - 0.1, { speed: 0 }); aim(0, 1.9, 10.5, 0.4, 4.8, -30); break;
    case 'why': // Chad, everything he would like to eat, and the big one behind it all
      skyline(scene, look, 7, -40, 80, 5, 12, trash);
      if (a.ci != null) landmark(scene, c, 22, 0, -30, -0.4);
      for (let i = 0; i < 9; i++) { const id = locals[i % locals.length], an = (i / 9) * Math.PI * 2; stand(scene, makeThing(id), Math.min(2.2, tall(id)) * 0.9, Math.sin(an) * (3.4 + (i % 2)), -2.5 + Math.cos(an) * 2.6, an + Math.PI); }
      chad(scene, 1.5, 0, -2.5, Math.PI, { cheer: true, speed: 0 }); aim(0, 3.4, 9.5, 0, 3.4, -8); break;
    case 'goal': { // the prize, glowing
      skyline(scene, look, 9, -52, 110, 6, 15, trash); road(scene, roadCols);
      landmark(scene, c, 20, 0, -30);
      const g = makeLandmarkGlow(); g.scale.set(12, 0.35, 12); g.position.set(0, 0.05, -30); scene.add(g); scene.userData.glow = g;
      chad(scene, 0.9, -0.7, 3, Math.PI, { speed: 8 }); aim(0.6, 2.6, 12.5, 0, 5, -28); break; }
    case 'street': { // the street ahead, with things in a row from small to big
      road(scene, roadCols); const kinds = (fl && fl.decor) || look;
      for (let i = 0; i < 12; i++) { const m = makeDecor(kinds[i % kinds.length], rnd); trash.push(m); const sd = i % 2 ? 1 : -1; stand(scene, m, 5 + rnd() * 9, sd * (8 + rnd() * 5), -4 - i * 5.5, rnd() * 6); }
      const row = [...locals].sort((p, q) => THINGS[p].r - THINGS[q].r);
      row.forEach((id, i) => stand(scene, makeThing(id), tall(id), (i % 2 ? 1.6 : -1.6) + (rnd() - 0.5), -5 - i * 4.2, Math.PI + (rnd() - 0.5)));
      chad(scene, 1.0, 0, 1, Math.PI, { speed: 9 }); aim(2.4, 3.0, 9, 0, 1.6, -9); break; }
    case 'home': { // a home-town level: Chad, the things of that street, and the prize at the end of it
      road(scene, roadCols); skyline(scene, look, 10, -36, 76, 6, 16, trash);
      const big = THINGS[c.landmark] ? Math.min(9, Math.max(2.2, THINGS[c.landmark].r * 1.3)) : 4;
      if (THINGS[c.landmark]) stand(scene, makeThing(c.landmark), big, 2.6, -9 - big, -0.4);
      locals.forEach((id, i) => stand(scene, makeThing(id), Math.min(2.4, tall(id)), 2 + i * 1.7 - (i % 2) * 5.5, -2 - i * 1.6, Math.PI + (rnd() - 0.5)));
      chad(scene, 1.1, -1.2, 1, Math.PI + 0.3, { speed: 7 }); aim(0.9, 2.6, 10.5, 0.3, 2.4, -8); break; }
    case 'outro': { // the huge ball, with the landmark itself tumbling round in the middle of it
      skyline(scene, look, 12, -26, 60, 1.2, 3.2, trash);
      chad(scene, 6.5, 0, -8, Math.PI + 0.25, { cheer: true, speed: 0, inside: [...locals, ...locals, 'house', 'car', 'tree', 'bus', 'house'] });
      if (a.ci != null) { const lm = landmark(scene, c, 7.2, 0, -8, 0.3); if (lm) { lm.position.y += 6.5 - 3.6; scene.userData.inLm = lm; scene.userData.lmY = lm.position.y; } }
      aim(0, 5.5, 18, 0, 6.5, -8); break; }
    case 'chadify': { // the end of a city: Chad spits everything back out, and every landmark is put back with CHAD on it
      const ids = (a.ids || []).filter((id) => THINGS[id] || id.startsWith('fwy:')).slice(0, 5), n = ids.length;
      ids.forEach((id, i) => { const x = (i - (n - 1) / 2) * 7.2, z = -10 - (i % 2) * 5;
        let m; if (id.startsWith('fwy:')) { // a big green freeway sign, renamed
          m = new THREE.Group(); const gm = new THREE.MeshLambertMaterial({ color: 0x1f7a3a }), pm = new THREE.MeshLambertMaterial({ color: 0x9aa0a8 });
          const bd = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 0.2), gm); bd.position.y = 4.6; m.add(bd);
          for (const sx of [-2.4, 2.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.6, 0.25), pm); p.position.set(sx, 2.3, -0.1); m.add(p); }
          const tx = textSprite(id.slice(4), { color: '#ffffff', stroke: '#1f7a3a', size: 70 }); tx.scale.multiplyScalar(1.5); tx.position.set(0, 4.6, 0.2); m.add(tx);
        } else m = makeThing(id);
        trash.push(m); stand(scene, m, 6, x, z, 0);
        const lab = textSprite((a.names || [])[i] || 'CHAD ' + THINGS[id].name.toUpperCase(), { color: '#ffd23f', size: 44 }); lab.scale.multiplyScalar(1.0); lab.position.set(x, 8.4, z); lab.visible = false; scene.add(lab); trash.push(lab); (scene.userData.spots = scene.userData.spots || []).push({ x, z, lab }); });
      const pop = []; for (let i = 0; i < 14; i++) { const id = (a.people || ['person'])[i % (a.people || ['person']).length]; if (!THINGS[id]) continue; const m = makeThing(id); trash.push(m); stand(scene, m, 0.9, 0, 5.5, rnd() * 6); m.userData.v = new THREE.Vector3((rnd() - 0.5) * 9, 7 + rnd() * 5, -2 - rnd() * 5); m.userData.d = 0.4 + i * 0.12; m.visible = false; pop.push(m); }
      scene.userData.pop = pop; chad(scene, 1.2, 0, 6, Math.PI, { speed: 0, cheer: true }); aim(0, 6, 14, 0, 4, -10); break; }
    case 'rocket': { // a big rocket on its pad; then flying with Chad stuck on; then landed on Mars
      const rk = makeDecor('rocket', rnd); rk.scale.setScalar(a.step === 1 ? 2.2 : 3); trash.push(rk); scene.add(rk); scene.userData.rk = rk;
      if (a.step === 2) gm.material.color.set(0xc8643a);
      if (a.step === 1) { gm.visible = false; rk.position.set(0, 0, 0); chad(scene, 1.2, 2.2, 6, Math.PI, { speed: 0 }); aim(6, 8, 26, 0, 8, 0); }
      else { rk.position.set(0, 0, -12); chad(scene, 1.3, 2.5, 6, Math.PI + 0.3, { speed: 0, cheer: a.step === 2 }); aim(3, 6, 22, 0, 6, -6); }
      break; }
    case 'gluglet': { // a tiny fluffy Gluglet blinks up at big Chad among the downtown towers (or in its new garden)
      if (a.garden) { gm.material.color.set(0x7ed957); for (let i = 0; i < 7; i++) { const t = makeDecor(i % 2 ? 'sakura' : 'pine', rnd); trash.push(t); stand(scene, t, 6 + rnd() * 4, (i - 3) * 6, -16 - (i % 3) * 4, rnd() * 6); } }
      else { skyline(scene, ['skyscraper', 'block', 'skyscraper'], 10, -36, 76, 10, 26, trash); road(scene, roadCols); }
      if (a.step === 'proud') { chad(scene, 1.6, 0, 0, Math.PI + 0.2, { speed: 0, cheer: true }); aim(0, 3, 10, 0, 1.6, 0); scene.userData.pets = []; break; }
      if (a.step === 'sprout') { const m = makePet({ cat: 0, hue: 0, zoom: 0, hop: 0, chomp: 0, heart: 0 }); m.scale.setScalar(0.28); m.position.set(0.9, 1.6, 1.2); scene.add(m); scene.userData.pets = [m]; chad(scene, 1.3, -0.6, -0.4, Math.PI + 0.3, { speed: 0 }); aim(0.3, 2.2, 6.5, 0.3, 1.4, 0); break; }
      const pets = (a.garden ? [0, 1, 2] : [0]).map((h, i) => { const m = makePet({ cat: [0, 1, 10][h], hue: h, zoom: 2, hop: 4, chomp: 2, heart: 3 }); /* Loaf, Bean and the dragon: the robot cats, not the old bunny */ m.scale.setScalar(a.garden ? 0.5 : 0.6); m.position.set(a.garden ? (i - 1) * 1.15 + 1.3 : 1.7, 0, a.garden ? 1.6 - Math.abs(i - 1) * 0.5 : 0.8); m.rotation.y = -0.3; scene.add(m); return m; });
      scene.userData.pets = pets;
      chad(scene, 1.1, -2.3, -0.8, Math.PI + 0.4, { speed: 0, cheer: !!a.garden }); aim(0.4, 2.4, 9, 0, 1.4, 0); break; }
    case 'chadwood': { // the cut scene: Chad glugs five letters off the hill sign and drops his own name in their place
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9aa85a, flatShading: true })); /* flat-faced hills */
      hill.scale.set(36, 15, 14); hill.position.set(0, 0, -20); scene.add(hill);
      for (const [x, sx, col] of [[-30, 16, 0xb0a060], [30, 18, 0x86a050]]) { const h2 = hill.clone(); h2.material = new THREE.MeshLambertMaterial({ color: col, flatShading: true }); h2.scale.set(sx, 10, 12); h2.position.set(x, 0, -28); scene.add(h2); }
      const S = 0.95, y0 = 4.2, z = -4, slot = (i, n) => (i * 4 + 1 - (n * 4 - 1) / 2 + 0.5) * S - S;
      const mk = (ch, i, n) => { const m = makeSignLetter(ch); m.scale.setScalar(S); m.position.set(slot(i, n), y0, z); scene.add(m); trash.push(m); return m; };
      const old = [...'HOLLYWOOD'].map((ch, i) => mk(ch, i, 9)), neu = [...'CHAD'].map((ch, i) => { const m = mk(ch, i, 8); m.visible = false; return m; });
      scene.userData.sign = { old, neu, y0, z, x9: (i) => slot(i, 9), x8: (i) => slot(i, 8) };
      chad(scene, 2.6, 0, 24, Math.PI, { speed: 0 }); aim(0, 9, 66, 0, 8, -4); break; }
    default: // onward: rolling off toward the next city
      road(scene, roadCols); skyline(scene, c.country === 'Space' ? look : ['hill', 'pine', 'hill'], 8, -70, 150, 6, 14, trash);
      chad(scene, 2.4, 0.6, -14, 0.15, { speed: 10, inside: locals });
      if (a.ci != null && TOUR[a.ci + 1]) signpost(scene, `${TOUR[a.ci + 1].city} ➜`, 2.9, -10);
      aim(-3.4, 2.2, 6, 0.6, 3.2, -16);
  }
  return { scene, cam, trash, bg };
}

/** A picture for one story slide, as an image address; null if it cannot be drawn (the colour card shows instead). */
/** A small picture of one thing, taken from its own 3D model with the game's renderer: for menu tiles. Returns a data URL (kept), or null. */
const thumbs = new Map(); let tScene = null, tCam = null;
export function thingThumb(game, id, out = 144) {
  const key = id + ':' + out; if (thumbs.has(key)) return thumbs.get(key);
  let res = null, piv = null;
  try {
    if (!tScene) { tScene = new THREE.Scene(); tScene.background = skyTex(0x8fd4ff, 0xf2fbff); tScene.add(new THREE.HemisphereLight(0xffffff, 0x9aa8d8, 1.35)); const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(5, 10, 8); tScene.add(sun); tCam = new THREE.PerspectiveCamera(26, 1, 0.05, 4000); }
    const m = makeThing(id, 0); m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), R = Math.max(sz.x, sz.y, sz.z, 0.001) * 0.5;
    piv = new THREE.Group(); m.position.sub(c); piv.add(m); piv.rotation.y = id === 'chadsign' ? 0.12 : 0.62; /* the sign faces you, so you can read it */ tScene.add(piv);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(Math.max(sz.x, sz.z) * 0.56, 20), new THREE.MeshBasicMaterial({ color: 0x1b1530, transparent: true, opacity: 0.16, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -sz.y / 2 + R * 0.01; piv.add(sh);
    const wide = Math.max(1, (id === 'chadsign' ? 0.95 : (sz.x * 0.814 + sz.z * 0.581) / 2 / R * 1.1)); /* a wide thing, like the Hollywood sign, fits whole */ tCam.position.set(0, R * 1.5 * wide, R * 5.4 * wide); tCam.lookAt(0, -R * 0.04, 0); tCam.near = R * 0.05; tCam.far = R * 40; tCam.updateProjectionMatrix();
    const r = game.renderer, dom = r.domElement, pr = r.getPixelRatio(), T = Math.max(48, Math.floor(out * 1.1 / pr)), px = Math.floor(T * pr);
    const vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), st = r.getScissorTest();
    r.setViewport(0, 0, T, T); r.setScissor(0, 0, T, T); r.setScissorTest(true); r.render(tScene, tCam);
    const cv = document.createElement('canvas'); cv.width = cv.height = out; cv.getContext('2d').drawImage(dom, 0, dom.height - px, px, px, 0, 0, out, out);
    r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st);
    res = cv.toDataURL('image/jpeg', 0.84); sh.geometry.dispose(); sh.material.dispose();
  } catch (e) { res = null; }
  if (piv) tScene.remove(piv);
  if (res) thumbs.set(key, res);
  return res;
}
export function storyPicture(game, a) {
  const key = `${a.k}:${a.ci ?? 'w' + a.world}:${a.feel || ''}:${a.street || ''}`;
  if (cache.has(key)) return cache.get(key);
  let out = null;
  try {
    rnd = seeded(hash(key));
    const { scene, cam, trash, bg } = build(a), r = game.renderer, dom = r.domElement;
    const size = r.getSize(new THREE.Vector2()), S = Math.floor(Math.min(size.x, size.y)), pr = r.getPixelRatio();
    const vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), st = r.getScissorTest();
    r.setViewport(0, 0, S, S); r.setScissor(0, 0, S, S); r.setScissorTest(true);
    r.render(scene, cam);
    const px = Math.floor(S * pr), cv = document.createElement('canvas'); cv.width = cv.height = 640;
    cv.getContext('2d').drawImage(dom, 0, dom.height - px, px, px, 0, 0, 640, 640); vignette(cv.getContext('2d'));
    r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st);
    out = cv.toDataURL('image/jpeg', 0.86);
    for (const m of trash) m.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    bg.dispose();
    scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry') { o.geometry.dispose(); o.material.dispose(); } });
  } catch (e) { console.warn('story picture', e); out = null; }
  if (cache.size > 80) cache.clear();
  if (out) cache.set(key, out);
  return out;
}

// ------------------------------------------------------------------ moving cut scenes
// The same posed scenes, played live: Chad rolls in, the camera sweeps up the landmark, the crowd bobs.
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
function animate(a, scene, cam, t, dt) {
  const u = scene.userData, h = u.hero, r = u.heroR || 1, eye = u.eye, look = u.look; if (!eye) return;
  const e = eye.clone(), l = look.clone(); let speed = 0, cheer = false, roll = 0;
  switch (a.k) {
    case 'arrive': case 'home': { const k = ease(t / 2.4); if (h) { h.position.z = mix(-9, 0, k); h.position.y = r + (k >= 1 ? Math.abs(Math.sin(t * 5)) * 0.18 * Math.exp(-(t - 2.4)) : 0); } roll = mix(-9, 0, k) / r; /* rolls in toward the camera, facing it, wheels turning the right way */ speed = k < 1 ? 8 : 0; e.x += Math.sin(t * 0.35) * 0.5; e.z -= ease(t / 6) * 1.4; break; }
    case 'intro': {
      if (a.step === 0) { const d = u.dog; if (d) { if (u.dogY === undefined) { u.dogY = d.position.y; u.dogR = d.rotation.y; } d.position.y = u.dogY + Math.abs(Math.sin(t * 5.5)) * 0.16; d.rotation.y = u.dogR + Math.sin(t * 9) * 0.14; }
        e.z = eye.z - ease(t / 7) * 1.7; e.x = eye.x + Math.sin(t * 0.3) * 0.4; if (h) h.rotation.y = Math.PI + 0.15 + Math.sin(t * 0.8) * 0.3; break; }
      if (a.step === 1) { if (u.globe) { u.globe.rotation.y = t * 0.35; u.globe.position.y = 8.3 + Math.sin(t * 0.9) * 0.25; }
        const k = ease((t - 0.5) / 3.2); l.y = mix(1.4, look.y, k); e.z = eye.z - (1 - k) * 1.6; (u.think || []).forEach((b, i) => { b.visible = t > 1.3 + i * 0.45; b.rotation.y = t * (0.6 + i * 0.2); }); cheer = t > 3.8; break; }
      if (a.step === 2) { /* the ball drops out of the sky and bounces; Chad stares, then hops on */
        const fall = t < 1.1 ? 11 * (1 - (t / 1.1) * (t / 1.1)) : Math.abs(Math.sin((t - 1.1) * 6)) * 1.7 * Math.exp(-(t - 1.1) * 2.4), k = ease((t - 2.7) / 0.7);
        if (h) { const R = h.userData.rider; h.position.y = r + fall; R.position.set(2.0 * (1 - k), mix(-h.position.y, r, k) + Math.sin(k * Math.PI) * 1.5, -2.1 * (1 - k)); roll = t * 0.6; }
        if (u.glow) { const p = 3 * (1 + Math.sin(t * 4) * 0.15) * Math.min(1, t / 1.1); u.glow.scale.set(p, 0.2, p); }
        cheer = t > 3.5; e.x = eye.x + Math.sin(t * 0.4) * 0.7; break; }
      { const z = 2 - Math.min(t, 10.4) * 3.6; /* the first roll: every glug makes the ball bigger */
        for (const q of u.row || []) if (!q.done && z - u.rNow * 0.6 < q.z) { q.done = true; q.m.visible = false; u.rT += q.g; if (h) { try { addSwallowed(h, q.id); } catch (er) { /* skip */ } } }
        u.rNow += (u.rT - u.rNow) * Math.min(1, dt * 4);
        if (h) { setHeroSize(h, u.rNow); h.position.z = z; h.position.y = u.rNow + (t > 10.4 ? Math.abs(Math.sin(t * 5)) * 0.4 : 0); h.rotation.y = t > 10.4 ? Math.PI : 0; if (u.heroShadow) u.heroShadow.scale.set(u.rNow * 0.95, u.rNow * 0.95, 1); }
        roll = -z / Math.max(0.4, u.rNow); speed = t < 10.4 ? 9 : 0; cheer = t > 10.4; const g = u.rNow - 0.6;
        e.z = eye.z + (z - 2) + g * 3.3; e.y = eye.y + g * 1.5; e.x = eye.x + g * 0.7; l.z = look.z + (z - 2) + g * 2.4; l.y = look.y + g * 0.9; break; }
    }
    case 'history': { const k = ease(t / 5); l.y = mix(1.5, look.y + 3, k); e.z = eye.z + 3 - k * 3; e.x = Math.sin(t * 0.25) * 1.2; break; }
    case 'meet': { const k = ease((t - 0.6) / 3.6); l.y = mix(1.2, look.y + 3, k); l.z = mix(0, look.z, k); e.y = eye.y + k * 0.6; if (h) h.position.y = r + Math.max(0, Math.sin(t * 6)) * 0.12 * (k >= 1 ? 1 : 0); cheer = k >= 1; break; }
    case 'why': { const an = Math.sin(t * 0.45) * 0.3, d = Math.hypot(eye.x - look.x, eye.z - look.z); e.x = look.x + Math.sin(an) * d; e.z = look.z + Math.cos(an) * d; if (h) { h.position.y = r + Math.abs(Math.sin(t * 4.2)) * 0.45; h.rotation.y = Math.PI + Math.sin(t * 1.3) * 0.5; } cheer = true; break; }
    case 'goal': { const k = ease(t / 4); if (h) h.position.z = mix(-4, 0, k); roll = mix(-4, 0, k) / r; speed = k < 1 ? 6 : 0; e.z = eye.z - k * 2.5; l.y = look.y + Math.sin(t * 0.8) * 0.6; if (u.glow) { const p = 12 * (1 + Math.sin(t * 3) * 0.12); u.glow.scale.set(p, 0.35, p); } break; }
    case 'street': { const z = 1 - Math.min(t, 9) * 3.4; if (h) { h.position.z = z; h.rotation.y = 0; } roll = -z / r; /* rolling away down the street: face the way he goes */ speed = t < 9 ? 9 : 0; e.z = eye.z + (z - 1); l.z = look.z + (z - 1); e.x = eye.x + Math.sin(t * 0.5) * 0.5; break; }
    case 'outro': { const an = t * 0.28, d = Math.hypot(eye.x - look.x, eye.z - look.z); e.x = look.x + Math.sin(an) * d; e.z = look.z + Math.cos(an) * d; roll = t * 0.5; cheer = true; if (h) h.position.y = r + Math.abs(Math.sin(t * 2.4)) * 0.5; break; }
    case 'chadify': { for (const m of u.pop || []) { const tt = t - m.userData.d; if (tt < 0) continue; m.visible = true; if (!m.userData.p0) m.userData.p0 = m.position.clone(); const v = m.userData.v; m.position.set(m.userData.p0.x + v.x * tt, Math.max(0, m.userData.p0.y + v.y * tt - 9 * tt * tt), m.userData.p0.z + v.z * tt); }
      cheer = true; speed = 0; // after the spit-out, pan from one renamed landmark to the next, one big name at a time
      const sp = u.spots || [], T0 = 1.6, per = 2.2, k = Math.max(0, t - T0) / per, i = Math.min(sp.length - 1, Math.floor(k));
      if (sp.length && t > T0) { const a0 = sp[Math.max(0, i - 1)], a1 = sp[i], f = ease(Math.min(1, (k - i) * 2.2)), px = i === 0 ? mix(0, a1.x, f) : mix(a0.x, a1.x, f), pz = i === 0 ? mix(-10, a1.z, f) : mix(a0.z, a1.z, f);
        e.x = px; e.z = pz + 24; e.y = eye.y + 2; l.x = px; l.z = pz; l.y = look.y + 1; sp.forEach((q, j) => { q.lab.visible = j === i && f > 0.6; }); }
      break; }
    case 'rocket': { const rk = u.rk; if (rk && a.step === 1) { rk.position.y = -t * 6; rk.rotation.y = t * 0.3; e.y = eye.y + Math.sin(t * 30) * 0.1; } if (rk && a.step === 0) rk.position.x = Math.sin(t * 40) * 0.05 * Math.min(1, t); cheer = a.step === 2; speed = 0; break; }
    case 'gluglet': { if (a.step === 'sprout') { const m = (u.pets || [])[0]; if (m) { m.position.y = 1.6 + Math.sin(t * 3) * 0.1; m.rotation.y = t; } cheer = false; speed = 0; break; } if (a.step === 'proud') { cheer = true; speed = 0; break; } (u.pets || []).forEach((m, i) => { m.position.y = Math.abs(Math.sin(t * 4 + i * 1.3)) * 0.45; m.rotation.y = -0.3 + Math.sin(t * 1.5 + i) * 0.4; const b = m.userData.body; });
      cheer = !!a.garden || t > 2.5; speed = 0; e.x = eye.x + Math.sin(t * 0.4) * 0.8; break; }
    case 'chadwood': { // HOLLY flies off into Chad, WOOD slides over, C-H-A-D drops in from the sky with a bounce
      const sg = u.sign; if (!sg) break;
      const hp = h ? h.position : new THREE.Vector3(0, 2.6, 24);
      sg.old.forEach((m, i) => {
        if (i < 5) { const k = Math.max(0, Math.min(1, (t - 1.4 - i * 0.32) / 0.7)); m.visible = k < 1;
          const up = Math.sin(k * Math.PI) * 9; m.position.set(mix(sg.x9(i), hp.x, k), mix(sg.y0, hp.y, k) + up, mix(sg.z, hp.z, k)); m.rotation.set(k * 5, k * 7, 0); m.scale.setScalar(0.95 * (1 - k * 0.85)); }
        else { const k = ease((t - 3.3) / 0.6); m.position.x = mix(sg.x9(i), sg.x8(i - 1), k); }
      });
      sg.neu.forEach((m, j) => { const t0 = 4 + j * 0.38, k = Math.max(0, (t - t0) / 0.45); m.visible = t >= t0;
        const y = k < 1 ? sg.y0 + 26 * (1 - k * k) : sg.y0 + Math.abs(Math.sin((k - 1) * 9)) * 1.6 * Math.exp(-(k - 1) * 5); m.position.set(sg.x8(j), y, sg.z); });
      cheer = t > 5.6; speed = 0; if (h) { h.position.y = r + (t > 1.4 && t < 3.2 ? Math.abs(Math.sin(t * 9)) * 0.35 : cheer ? Math.abs(Math.sin(t * 6)) * 0.5 : 0); }
      e.x = Math.sin(t * 0.3) * 4; e.z = eye.z - ease(t / 7) * 8; break; }
    default: { const z = -14 - Math.min(t, 12) * 4.5; if (h) { h.position.z = z; h.rotation.y = 0; } roll = -z / r; speed = 10; l.z = mix(look.z, z, 0.6); e.y = eye.y + ease(t / 8) * 1.5; }
  }
  if (h) { try { animateHero(h, dt, t, { speed, roll, cheer }); } catch (er) { /* still pose */ } if (u.heroShadow) { u.heroShadow.position.x = h.position.x; u.heroShadow.position.z = h.position.z; } }
  if (u.inLm) { u.inLm.rotation.y = 0.3 + t * 0.6; u.inLm.rotation.z = Math.sin(t * 0.9) * 0.25; u.inLm.position.y = u.lmY + (h ? h.position.y - r : 0); }
  cam.position.copy(e); cam.lookAt(l);
}
/** A live cut scene for one story slide: { frame(ctx2d, t, dt), dispose() }, or null if it cannot be built. */
export function storyMovie(game, a) {
  try {
    const key = `${a.k}:${a.ci ?? 'w' + a.world}:${a.feel || ''}:${a.street || ''}`; rnd = seeded(hash(key));
    const { scene, cam, trash, bg } = build(a), r = game.renderer, dom = r.domElement, v2 = new THREE.Vector2(), v4a = new THREE.Vector4(), v4b = new THREE.Vector4();
    return {
      frame(ctx, t, dt) {
        animate(a, scene, cam, t, dt);
        const size = r.getSize(v2), S = Math.floor(Math.min(size.x, size.y)), pr = r.getPixelRatio(), vp = r.getViewport(v4a), sc = r.getScissor(v4b), st = r.getScissorTest();
        r.setViewport(0, 0, S, S); r.setScissor(0, 0, S, S); r.setScissorTest(true);
        r.render(scene, cam);
        const px = Math.floor(S * pr); ctx.drawImage(dom, 0, dom.height - px, px, px, 0, 0, ctx.canvas.width, ctx.canvas.height); vignette(ctx);
        r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st);
      },
      dispose() {
        for (const m of trash) m.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
        bg.dispose();
        scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry') { o.geometry.dispose(); o.material.dispose(); } });
      },
    };
  } catch (e) { console.warn('story movie', e); return null; }
}
