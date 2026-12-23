// glb-things.js — painted models made in Tripo (from our own concept pictures in art/concepts/)
// that replace the box-built things one id at a time. Each file is baked into ONE geometry at
// the same unit size the box things use (centre x/z, base on y=0, largest half-extent 1), so
// the rest of the game cannot tell the difference. A missing file just leaves the box version.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

// id -> { file, yaw } — yaw (radians) turns the model so its front is +z (vehicles: nose +x).
// A list under one id gives look variants, handed out round-robin like the box ones.
export const GLB_THINGS = {
  person: ['female-a', 'male-a', 'female-b', 'male-b', 'female-c', 'male-c', 'female-d', 'male-e', 'female-e', 'male-f', 'female-f', 'male-g', 'worker'].map((n) => ({ file: 'k/people/p_' + n + '.glb' })), /* Kenney Mini Characters (CC0), posed by tools/pose_people.py */
  cow: [{ file: 'cow.glb', yaw: -Math.PI / 2 }],
  shop: [{ file: 'shop.glb' }],
  cat: [{ file: 'cat.glb' }],
  taxi: [{ file: 'taxi.glb', yaw: Math.PI }],
  // yaw for the ones below is still to be checked in game once the files are here
  house: [{ file: 'house.glb' }],
  apartment: [{ file: 'apartment.glb' }],
  tower: [{ file: 'tower.glb' }],
  kiosk: [{ file: 'kiosk.glb' }],
  vending: [{ file: 'vending.glb' }],
  bus: [{ file: 'bus.glb', yaw: Math.PI / 2 }],
  tree: [{ file: 'tree.glb' }],
  dog: [{ file: 'dog.glb' }],
  pigeon: [{ file: 'pigeon.glb' }],
  // free CC0 models (Kenney Nature Kit, kenney.nl), recoloured to the game's palette: see CREDITS_ASSETS.md
  k_tree: ['tree_oak', 'tree_default', 'tree_fat', 'tree_detailed'].map((f) => ({ file: 'k/' + f + '.glb' })),
  k_pine: ['tree_pineRoundC', 'tree_pineTallA_detailed', 'tree_pineDefaultA', 'tree_pineRoundE'].map((f) => ({ file: 'k/' + f + '.glb' })),
  k_palm: ['tree_palmTall', 'tree_palmDetailedTall', 'tree_palmBend'].map((f) => ({ file: 'k/' + f + '.glb' })),
  k_rock: [['rock_largeA', 2], ['rock_largeC', 2], ['rock_tallB', 1], ['stone_largeB', 2.2]].map(([f, sy]) => ({ file: 'k/' + f + '.glb', sy })), // stood up tall: no flat slabs
  k_cactus: ['cactus_tall', 'cactus_short'].map((f) => ({ file: 'k/' + f + '.glb' })),
  k_bush: ['plant_bushLarge', 'plant_bushDetailed'].map((f) => ({ file: 'k/' + f + '.glb' })),
};
const K = (f, yaw) => ({ file: 'k/' + (f.startsWith('car_') ? 'car/' : f.startsWith('food_') ? 'food/' : '') + f + '.glb', yaw });
const CAR = Math.PI / 2; // Kenney cars face +z; the game's vehicles face +x
Object.assign(GLB_THINGS, {
  car: ['car_sedan', 'car_hatchback-sports', 'car_suv', 'car_van', 'car_sedan-sports', 'car_truck', 'car_suv-luxury', 'car_race', 'car_truck-flat', 'car_delivery-flat'].map((f) => K(f, CAR)),
  policecar: [K('car_police', CAR)], firetruck: [K('car_firetruck', CAR)], foodtruck: [K('car_delivery', CAR)],
  apple: [K('food_apple')], taco: [K('food_taco')], croissant: [K('food_croissant')], pizza: [K('food_pizza')], hotdog: [K('food_hot-dog')],
  pineapple: [K('food_pineapple')], coconut: [K('food_coconut')], pancakes: [K('food_pancakes')], sushi: [K('food_sushi-salmon')],
  onigiri: [K('food_rice-ball')], baguette: [K('food_loaf-baguette')], can: [K('food_soda-can')], dumpling: [K('food_dim-sum')], gelato: [K('food_ice-cream-cup')],
  spacerock: [{ ...K('sp_rock_largeA'), sy: 1.8 }, { ...K('sp_rock_largeB'), sy: 1.8 }, { ...K('sp_rock_crystalsLargeA'), sy: 2.2 }, { ...K('sp_rock_crystalsLargeB'), sy: 2.2 }], // chunky rocks and tall crystal spires, nothing flat rover: [K('sp_rover', CAR)], astronaut: [K('sp_astronautA')], alien: [K('sp_alien')],
});
// the studio's own models, built in Blender by tools/make_things.py (vehicles already face +x)
for (const id of ['cone', 'hydrant', 'trashcan', 'mailbox', 'bench', 'lamppost', 'heli', 'plane', 'blimp', 'balloon', 'ufo', 'clocktower', 'liberty', 'colosseum', 'towerbridge', 'steppyramid', 'arch', 'stonehenge', 'fuji', 'empire', 'pagoda', 'irontower', 'sphinx', 'pyramid', 'redbridge', 'archbridge', 'torii', 'tajmahal', 'windmill', 'lighthouse', 'tram', 'tank', 'bullettrain', 'subwaycar', 'doubledecker', 'cablecar', 'ship', 'speedboat', 'limo', 'operasails', 'needle', 'tvtower', 'burj', 'angel', 'redeemer', 'greatwall', 'parthenon', 'castle',
  /* the second wave (tools/lm_models.py) */ 'redtower', 'cntower', 'seoultower', 'volcano', 'diamondhead', 'olympus', 'maatmons', 'everest', 'mountain', 'grouse', 'andes', 'mtkenya', 'moonrock', 'canyon', 'waterfall', 'victoriafalls', 'gate', 'machupicchu', 'petra', 'angkor', 'sagrada', 'hagiasophia', 'reef', 'observatory', 'welcomesign', 'totem', 'dinosaur', 'policehq', 'kaiju', 'basils', 'stalintower', 'matryoshkabig', 'david', 'usbank', 'bonaventure', 'operahouse', 'citywalls', 'cityhall', 'templeheaven', 'gyeongbok', 'bayon', 'brooklyn', 'radiotower', 'crystal', 'suncrystal', 'icespire', 'stormcrystal', 'ringworld', 'redspot', 'starring', 'stadium', 'ferris', 'londoneye', 'cruiseship', 'tallship', 'poolbeg']) GLB_THINGS[id] = [{ file: 'own/' + id + '.glb' }];
// Quaternius farm animals and fish (CC0, quaternius.com), converted from OBJ to .glb; nose turned to +z like the other critters
const Q = (f, yaw) => ({ file: 'k/q/' + f + '.glb', yaw });
Object.assign(GLB_THINGS, {
  zebra: [Q('zebra')], sheep: [Q('sheep')], llama: [Q('llama')], pig: [Q('pig')], horse: [Q('horse')], whale: [Q('whale')],
  fish: [Q('fish1'), Q('fish2'), Q('fish3')], dolphin: [Q('dolphin')], shark: [Q('shark')], manta: [Q('manta_ray')],
});
GLB_THINGS.dog = [...GLB_THINGS.dog, Q('pug')];
// Kenney City Kit Commercial + Suburban (CC0): the ordinary street buildings (scenery only, not pick-ups)
const KC = (f) => ({ file: 'k/city/' + f + '.glb' }), KS = (f) => ({ file: 'k/sub/' + f + '.glb' });
const ALT_MAPS = { k_block: ['k/city/Textures/variation-a.png', 'k/city/Textures/variation-b.png'], k_shop: ['k/city/Textures/variation-a.png', 'k/city/Textures/variation-b.png'], k_sky: ['k/city/Textures/variation-a.png'],
  k_house: ['k/sub/Textures/variation-a.png', 'k/sub/Textures/variation-b.png', 'k/sub/Textures/variation-c.png'] };
Object.assign(GLB_THINGS, {
  k_block: 'abcdefghijklmn'.split('').map((c) => KC('building-' + c)),
  k_shop: 'abcdefgh'.split('').map((c) => KC('building-' + c)),
  k_sky: 'abcde'.split('').map((c) => KC('building-skyscraper-' + c)),
  k_house: 'abcdefghijklmnopqrstu'.split('').map((c) => KS('building-type-' + c)),
});
// free CC0 Stylized Nature MegaKit (Quaternius): lush painted-look trees, bushes, flowers and grass for the roadside
const QN = (f) => ({ file: 'k/qn/' + f + '.glb' });
Object.assign(GLB_THINGS, {
  q_tree: ['CommonTree_1', 'CommonTree_3', 'CommonTree_5'].map(QN), q_pine: ['Pine_1', 'Pine_3'].map(QN), q_twist: ['TwistedTree_1', 'TwistedTree_3'].map(QN),
  q_bush: ['Bush_Common', 'Bush_Common_Flowers'].map(QN), q_flowers: ['Flower_3_Group', 'Flower_4_Group'].map(QN), q_grass: ['Grass_Common_Tall', 'Grass_Wispy_Tall'].map(QN),
  q_fern: ['Fern_1'].map(QN), q_rock: ['Rock_Medium_1', 'Rock_Medium_2'].map(QN), q_shroom: ['Mushroom_Common'].map(QN), q_clover: ['Clover_1'].map(QN),
});
GLB_THINGS.tree = GLB_THINGS.k_tree; // the pick-up tree is the Kenney tree too
GLB_THINGS.flower = ['flower_redA', 'flower_yellowB', 'flower_purpleA'].map((f) => ({ file: 'k/' + f + '.glb' }));
// free models come in flat colours per part: these material names get the game's own colours
const RECOLOR = { leafsGreen: 0x5cbf45, leafsDark: 0x3f9a3a, leafsFall: 0xf0a030, leafs: 0x5cbf45, woodBark: 0x8a5a3a, woodBarkDark: 0x6a4228, wood: 0x9a6a40, dirt: 0x9a6a3a, grass: 0x62c24a, stone: 0xb4b4bc, stoneDark: 0x8a8a96, rock: 0xa89a8a };

// city -> painted landmark for the end of that city's last level (models/landmarks/, slimmed from art/tripo/gc2-lm-*.glb).
// They load in the background after the start, so they never hold up the first level; until one is here the box version shows.
/* No city uses a painted file any more: every one ends on our own box-built models (models/things/own/), which match the game's square style */
export const LANDMARK_GLB = {};

const READY = new Map(); // 'id:v' -> { geo, mat, halfH, box }
let _promise = null;

function bake(scene, yaw, gradientMap) {
  scene.updateMatrixWorld(true);
  const geos = [], srcMats = []; let map = null;
  let flat = true; scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.map) flat = false; });
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (flat && !g.attributes.normal && g.index) g = g.toNonIndexed(); /* our own block models ship without normals: split the faces first so each one gets its own flat normal */
    if (!g.attributes.normal) g.computeVertexNormals();
    if (flat) { // flat-coloured model: bake each part's colour into the vertices
      if (g.index) g = g.toNonIndexed();
      const mats = [].concat(o.material), n = g.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color();
      const colOf = (m) => (m && RECOLOR[m.name] !== undefined ? c.setHex(RECOLOR[m.name]) : c.copy(m && m.color ? m.color : new THREE.Color(0xffffff)));
      const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
      for (const gr of groups) { colOf(mats[gr.materialIndex || 0]); for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.clearGroups(); g.deleteAttribute('uv');
    }
    geos.push(g); map = map || o.material.map; srcMats.push(o.material);
  });
  if (!geos.length) return null;
  // several textures (bark + leaves): keep every part with its own picture, leaf cards cut out by their alpha
  const multi = !flat && new Set(srcMats.map((m) => m && m.map && m.map.uuid)).size > 1;
  const geo = geos.length > 1 ? mergeGeometries(geos, multi) : geos[0];
  if (yaw) geo.rotateY(yaw);
  geo.computeBoundingBox();
  const b = geo.boundingBox, half = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2, s = 1 / half;
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(s, s, s);
  geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData.shared = true;
  if (map) { map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace; }
  // painted look: the picture's own colours, with only the same soft toon shading the box things get
  const cut = (m) => m && (m.alphaTest > 0 || m.transparent || (m.userData && m.userData.alphaMode === 'MASK'));
  const toonOf = (m) => { const mm = new THREE.MeshToonMaterial({ map: m && m.map, gradientMap: gradientMap || null }); if (m && m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; } if (cut(m)) { mm.alphaTest = 0.45; mm.side = THREE.DoubleSide; } return mm; };
  const mat = flat ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap || null }) : multi ? srcMats.map(toonOf) : toonOf(srcMats.find((m) => m && m.map) || srcMats[0]);
  return { geo, glow: null, mat, box: geo.boundingBox.clone(), halfH: geo.boundingBox.max.y / 2 };
}

/** Start (or reuse) loading every listed model. Resolves to how many loaded. */
export function loadGlbThings(gradientMap) {
  if (_promise) return _promise;
  const loader = new GLTFLoader(), jobs = [];
  for (const [id, list] of Object.entries(GLB_THINGS)) list.forEach((d, v) => {
    jobs.push(loader.loadAsync(new URL('../models/things/' + d.file, import.meta.url).href)
      .then((g) => { if (d.sy) g.scene.scale.y *= d.sy; const e = bake(g.scene, d.yaw || 0, gradientMap); if (e) READY.set(id + ':' + v, e); return !!e; })
      .catch(() => false));
  });
  _promise = Promise.all(jobs).then(async (r) => {
    // extra colour schemes: the same building with each of the kit's other colour pictures, added as more looks
    const tl = new THREE.TextureLoader();
    for (const [id, urls] of Object.entries(ALT_MAPS)) {
      const n = glbCount(id); if (!n) continue;
      const maps = await Promise.all(urls.map((u) => tl.loadAsync(new URL('../models/things/' + u, import.meta.url).href).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }).catch(() => null)));
      let k = n; for (const map of maps) { if (!map) continue; for (let v = 0; v < n; v++) { const e = READY.get(id + ':' + v); READY.set(id + ':' + k++, { ...e, mat: new THREE.MeshToonMaterial({ map, gradientMap: gradientMap || null }) }); } }
    }
    return r.filter(Boolean).length;
  });
  // landmarks: one at a time in the background, once the everyday things are in
  _promise.then(async () => {
    for (const [city, d] of Object.entries(LANDMARK_GLB)) {
      try { const g = await loader.loadAsync(new URL('../models/landmarks/' + d.file, import.meta.url).href); const e = bake(g.scene, d.yaw || 0, gradientMap); if (e) READY.set('lm:' + city, e); } catch (er) { /* keep the box landmark */ }
    }
  });
  return _promise;
}
/** How many loaded looks an id has (0 = use the box version). */
export function glbCount(id) { let n = 0; while (READY.has(id + ':' + n)) n++; return n; }
export function landmarkEntry(city) { return READY.get('lm:' + city) || null; }
export function glbEntry(id, v) { return READY.get(id + ':' + v) || null; }
