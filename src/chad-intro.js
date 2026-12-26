// The Gluggable Chad opening: plays every time the game opens, right after the Godly Games logo.
// Chad comes rolling down a sunny street straight at the camera, glugging cars, cows, food and trees,
// his ball growing with every gulp. Then the GLUGGABLE CHAD! logo slams in (a white flash), and the
// scene keeps rolling behind TAP TO PLAY until the player taps. Built from the game's own models.
import * as THREE from '../vendor/three.module.min.js';
import { makeHero, setHeroSize, animateHero, addSwallowed, makeThing, makeDecor, animateThing } from './city-models.js';
import { WORLDS } from './data.js';

const T_SLAM = 3.6;            // when the logo slams in
const SPEED = 11;              // how fast Chad rolls (units a second)
const STUFF = ['car', 'cow', 'pizza', 'sheep', 'taco', 'policecar', 'pig', 'apple', 'dog', 'hotdog', 'zebra', 'firetruck', 'tree', 'horse', 'foodtruck', 'flower', 'llama'];

export function initChadIntro(game) {
  let root = null, hero = null, live = false, gone = false, t = 0, z = 0, r = 1.0, eaten = 0, prevWorld = null, slam = null, slammed = false;
  const things = [], blocks = [], own = [], roads = []; let nextZ = 14;
  const done = new Promise((res) => { slam = res; });
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  function road(z0, len) {
    const g = new THREE.Group();
    const add = (geo, color, x, y, zz) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })); own.push(geo, m.material); m.position.set(x, y, zz); g.add(m); return m; };
    add(new THREE.BoxGeometry(14, 0.2, len), 0x4a4d57, 0, -0.1, 0);                         // asphalt
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(5, 0.36, len), 0xd9d4c8, s * 9.5, -0.02, 0); // pavements
      add(new THREE.BoxGeometry(60, 0.1, len), 0x7ccf5a, s * 42, -0.15, 0); }                   // lawns
    for (let k = -len / 2; k < len / 2; k += 6) add(new THREE.BoxGeometry(0.35, 0.02, 3), 0xfff4c0, 0, 0.01, k + 1.5); // centre dashes
    g.position.z = z0; return g;
  }
  function placeThing(zz) {
    const id = STUFF[Math.floor(rnd() * STUFF.length)];
    let m; try { m = makeThing(id); } catch (e) { return; }
    if (!m) return;
    const lane = (rnd() - 0.5) * 7;
    m.position.set(lane, 0, zz); m.rotation.y = rnd() * 6.28; m.scale.multiplyScalar(1.1);
    root.add(m); things.push({ m, id, x: lane, z: zz });
  }
  function placeBlock(zz) {
    for (const s of [-1, 1]) {
      let m; try { m = makeDecor(rnd() < 0.5 ? 'block' : 'cottage', rnd); } catch (e) { continue; }
      const b = new THREE.Box3().setFromObject(m), h = Math.max(0.1, b.max.y - b.min.y);
      m.scale.multiplyScalar((7 + rnd() * 9) / h); m.position.set(s * (16 + rnd() * 4), 0, zz); m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(m); blocks.push(m);
    }
  }
  function build() {
    root = new THREE.Group();
    for (let k = -1; k < 4; k++) { const g = road(k * 120 - 60, 120); roads.push(g); root.add(g); }
    for (; nextZ < 160; nextZ += 2.6 + rnd() * 2.2) placeThing(nextZ);
    for (let zz = -160; zz < 162; zz += 14) placeBlock(zz);
    hero = makeHero('none'); setHeroSize(hero, r); root.add(hero);
    const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(8, 20, 12); root.add(sun);
    root.add(new THREE.HemisphereLight(0xcfeeff, 0x6a9a4a, 1.1));
  }
  function frame(dt) {
    t += dt; z += SPEED * dt * (1 + Math.min(1, t / 2) * 0.3);
    hero.position.set(Math.sin(t * 1.4) * 1.6, r, z); hero.rotation.y = Math.PI; // origin = ball centre; turned round so Chad faces the camera as he rolls at it
    // the street never ends: whatever is far behind comes back round in front (the title can sit here for minutes)
    for (const g of roads) if (g.position.z < z - 300) g.position.z += 600;
    for (const m of blocks) if (m.position.z < z - 180) m.position.z += 322;
    for (; nextZ < z + 120; nextZ += 2.6 + rnd() * 2.2) placeThing(nextZ);
    // gulp whatever the ball rolls over
    for (let i = things.length - 1; i >= 0; i--) {
      const o = things[i];
      if (o.z < z - 110) { o.m.removeFromParent(); things.splice(i, 1); continue; }
      animateThing(o.m, dt, t, z > o.z - 12);
      if (Math.hypot(o.x - hero.position.x, o.z - z) < r + 1.3) {
        o.m.removeFromParent(); things.splice(i, 1);
        try { addSwallowed(hero, o.id); } catch (e) { /* model not ready */ }
        eaten++; r = Math.min(4.2, 1.0 + eaten * 0.16); setHeroSize(hero, r);
        if (game.fx) game.fx.burst(game.tmp.set(o.x, r, o.z), [0xffd23f, 0xff3e6e, 0x39c5ff, 0xffffff], 10, { speed: 5, size: 0.16, grav: 8, life: 0.6 });
      }
    }
    animateHero(hero, dt, t, { speed: SPEED, roll: z / Math.max(0.3, r), lean: Math.cos(t * 1.4) * 0.25 });
    // camera: low and in front, looking back at Chad coming; at the slam it lifts and pulls back a little
    const k = Math.min(1, Math.max(0, (t - T_SLAM + 0.6) / 1.2)), e = k * k * (3 - 2 * k);
    const shake = t > T_SLAM && t < T_SLAM + 0.5 ? Math.sin(t * 80) * 0.25 * (T_SLAM + 0.5 - t) : 0;
    game.camPos.set(Math.sin(t * 0.5) * 2.5 * (1 - e) + shake, 1.2 + r * 1.5 + e * 4, z + 5 + r * 2.4 + e * 7);
    game.camLook.set(hero.position.x * 0.6, r * 1.1 + e * 1.5, z - 1 - e * 5);
    if (!slammed && t >= T_SLAM) { slammed = true; slam(); }
  }

  const mode = {
    start(g) {
      try {
        const fogHex = g.scene.fog && g.scene.fog.color ? g.scene.fog.color.getHex() : -1;
        prevWorld = WORLDS.find((w) => w.fog === fogHex) || WORLDS[0];
        try { g.setWorld(WORLDS[0]); } catch (e) { /* keep whatever sky there is */ }
        build(); g.scene.add(root); live = true; frame(0.016);
        g.camera.position.copy(g.camPos); g.camera.lookAt(g.camLook);
      } catch (err) { console.warn('[chad intro] could not build', err); if (!slammed) { slammed = true; slam(); } }
    },
    update(dt) { if (live && !gone) frame(Math.min(dt, 0.05)); },
    dispose(g) {
      if (gone) return; gone = true; live = false;
      if (root) root.removeFromParent();
      for (const o of own) { try { o.dispose(); } catch (e) { /* gone */ } }
      own.length = 0; things.length = 0; blocks.length = roads.length = 0; root = hero = null;
      try { (g || game).setWorld(prevWorld || WORLDS[0]); } catch (e) { /* fine */ }
      if (!slammed) { slammed = true; slam(); }
    },
  };
  return {
    play() { game.startCustom(mode); setTimeout(() => { if (!slammed) { slammed = true; slam(); } }, 6000); return live; },
    get live() { return live && !gone; },
    done,
  };
}
