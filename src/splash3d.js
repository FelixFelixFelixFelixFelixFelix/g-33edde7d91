// The opening splash: the Godly Games logo as a 3D object.
// The logo picture was sampled into rows of boxes (godly-logo-data.js). Seen head-on it is the logo exactly, in black;
// the boxes have gold sides, so the slow camera sway shows it is solid. The head-and-skull mark assembles first,
// the words rise in, then the lightning bolt strikes.
import * as THREE from '../vendor/three.module.min.js';
import { GODLY_LOGO } from './godly-logo-data.js';
import { WORLDS } from './data.js';

const CELL = 10 / GODLY_LOGO.w;      // the logo is 10 units wide
const DEPTH = 0.5;                   // how thick the gold body is
const INK = 0x15101f, GOLD = 0xffc21a, PAPER = 0xfffaf0, FLASH = 0xfff3a0;
const T_WORDS = 0.75, T_BOLT = 1.45, T_DONE = 2.7;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const outCubic = (k) => 1 - (1 - k) ** 3;
const outBack = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

export function initSplash(game) {
  let root = null, live = false, gone = false, t = 0, settled = false, prevWorld = null, finish = null;
  const own = [];
  const parts = [];   // { face, body, boxes: [{x, y, w, delay, z0, words}] }
  let boltGroup = null, boltFace = null;
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
  const ink = new THREE.Color(INK), flash = new THREE.Color(FLASH);
  const done = new Promise((res) => { finish = res; });

  function readRows(rows, isBolt) {
    const boxes = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    rows.forEach((row, gy) => {
      if (!row) return;
      for (const run of row.split(',')) {
        const [s, len] = run.split('.').map(Number);
        const x = (s + len / 2 - GODLY_LOGO.w / 2) * CELL, y = (GODLY_LOGO.h / 2 - gy - 0.5) * CELL;
        const words = gy >= GODLY_LOGO.split;
        const delay = isBolt ? 0 : words ? T_WORDS + (s / GODLY_LOGO.w) * 0.45 + rnd() * 0.05 : (gy / GODLY_LOGO.split) * 0.55 + rnd() * 0.12;
        boxes.push({ x, y, w: len * CELL, delay, z0: 5 + rnd() * 7, words });
      }
    });
    return boxes;
  }

  function makePart(boxes, parent) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const faceMat = new THREE.MeshBasicMaterial({ color: INK });
    const bodyMat = new THREE.MeshLambertMaterial({ color: GOLD });
    const face = new THREE.InstancedMesh(geo, faceMat, boxes.length);
    const body = new THREE.InstancedMesh(geo, bodyMat, boxes.length);
    face.frustumCulled = false; body.frustumCulled = false;
    own.push(geo, faceMat, bodyMat, face, body);
    parent.add(body, face);
    const part = { face, body, boxes };
    parts.push(part);
    return part;
  }

  // k: 0 = not here yet, 1 = in place
  function placeBox(part, i, b, k) {
    const grow = k <= 0 ? 0.0001 : Math.max(0.0001, outBack(k));
    const slide = 1 - outCubic(k);
    const z = b.words ? 0 : slide * b.z0, y = b.y - (b.words ? slide * 1.4 : 0);
    quat.identity();
    pos.set(b.x, y, z); scl.set(b.w * grow, CELL * 1.04 * grow, DEPTH);
    m4.compose(pos, quat, scl); part.body.setMatrixAt(i, m4);
    pos.set(b.x, y, z + DEPTH / 2 + 0.03); scl.set(b.w * grow, CELL * 1.04 * grow, 0.06);
    m4.compose(pos, quat, scl); part.face.setMatrixAt(i, m4);
  }

  function build() {
    root = new THREE.Group();
    const main = makePart(readRows(GODLY_LOGO.ink, false), root);
    boltGroup = new THREE.Group(); root.add(boltGroup);
    const bolt = makePart(readRows(GODLY_LOGO.bolt, true), boltGroup);
    boltFace = bolt.face.material;
    bolt.boxes.forEach((b, i) => placeBox(bolt, i, b, 1));
    bolt.face.instanceMatrix.needsUpdate = true; bolt.body.instanceMatrix.needsUpdate = true;
    boltGroup.visible = false;
    main.boxes.forEach((b, i) => placeBox(main, i, b, 0));
  }

  function frame(dt) {
    t += dt;
    const main = parts[0];
    if (!settled) {
      let all = true;
      for (let i = 0; i < main.boxes.length; i++) {
        const b = main.boxes[i], k = clamp01((t - b.delay) / 0.5);
        if (k < 1) all = false;
        placeBox(main, i, b, k);
      }
      main.face.instanceMatrix.needsUpdate = true; main.body.instanceMatrix.needsUpdate = true;
      settled = all;
    }
    // the bolt drops from above, lands with a thump and cools from bright to ink
    const kb = (t - T_BOLT) / 0.13;
    if (kb > 0) {
      boltGroup.visible = true;
      const k = clamp01(kb), after = Math.max(0, t - T_BOLT - 0.13);
      boltGroup.position.y = (1 - k * k) * 7;
      const squash = k < 1 ? 1 : 1 - 0.16 * Math.exp(-after * 9) * Math.cos(after * 26);
      boltGroup.scale.set(2 - squash, squash, 1);
      boltFace.color.copy(flash).lerp(ink, clamp01(after / 0.7));
      root.scale.setScalar(1 + 0.035 * Math.exp(-after * 7) * (k >= 1 ? 1 : 0));
    }
    // camera: fit the logo to the screen, sway to show the depth, settle almost head-on
    const cam = game.camera, tan = Math.tan((cam.fov * Math.PI) / 360);
    const dist = Math.max((5 * 1.07) / (tan * cam.aspect), (GODLY_LOGO.h * CELL * 0.5 * 1.75) / tan);
    const sway = 0.07 + 0.3 * Math.exp(-t * 1.1);
    const after = Math.max(0, t - T_BOLT - 0.13), shake = t > T_BOLT + 0.13 ? 0.12 * Math.exp(-after * 10) * Math.sin(after * 70) : 0;
    game.camPos.set(Math.sin(t * 1.3 + 0.6) * dist * sway, Math.cos(t * 0.9) * dist * sway * 0.35 - 0.6 + shake, dist);
    game.camLook.set(0, -0.6, 0);
    if (t >= T_DONE && finish) { finish(); finish = null; }
  }

  const mode = {
    start(g) {
      try {
        const fogHex = g.scene.fog && g.scene.fog.color ? g.scene.fog.color.getHex() : -1;
        prevWorld = WORLDS.find((w) => w.fog === fogHex) || WORLDS[0];
        build();
        if (g.sky) { g.sky.dispose(); g.sky = null; }
        g.scene.background = new THREE.Color(PAPER); g.scene.fog = null;
        g.scene.add(root);
        live = true;
        frame(0);
        g.camera.position.copy(g.camPos); g.camera.lookAt(g.camLook);
      } catch (err) { console.warn('[splash] could not build the logo', err); if (finish) { finish(); finish = null; } }
    },
    update(dt) { if (live && !gone) frame(dt); },
    dispose(g) {
      if (gone) return; gone = true; live = false;
      g = g || game;
      if (root) root.removeFromParent();
      for (const o of own) { try { o.dispose(); } catch (e) { /* already gone */ } }
      own.length = 0; parts.length = 0; root = boltGroup = boltFace = null;
      try { g.setWorld(prevWorld || WORLDS[0]); } catch (e) { console.warn('[splash] could not restore the sky', e); }
      if (finish) { finish(); finish = null; }
    },
  };

  return {
    // Starts the splash. `done` resolves when the logo has finished (or after 4 s of real time, whichever is first).
    play() {
      game.startCustom(mode);
      setTimeout(() => { if (finish) { finish(); finish = null; } }, 4000);
      return live;
    },
    get live() { return live && !gone; },
    done,
  };
}
