// chad-model.js — Chad's real model (the owner's blocky v2 from Tripo, Mixamo-named skeleton; texture cleaned by tools/fix-chad-texture.py), loaded from
// models/chad.glb. makeChadRig() gives a fresh skinned copy plus a pose helper that turns bones in
// RIDER space (x = Chad's right, y = up, -z = the way he faces), so the animation code never has
// to know the skeleton's own odd bone axes.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { clone as cloneSkinned } from '../vendor/SkeletonUtils.js';

export const CHAD_HEIGHT = 1.12; // rider units, feet at y=0 (the box-built Chad was about this tall)
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const _d = new THREE.Quaternion(), _e = new THREE.Quaternion();

let _promise = null, _src = null, _mat = null, _baseMap = null, _look = null, _partsP = null;
const _texById = new Map();
/* Outfits. Chad's texture is recoloured by body part (models/chad-parts.png, made by tools/make_chad_parts.py from the bones
   each triangle follows): the red of his shirt and shoes, the black of his trousers and the yellow trim each take the outfit's
   own colour, and the shading of the original stays. His head is never touched, so his face and hair are always his own. */
function loadParts() {
  return new Promise((res) => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 1024, 1024); res(x.getImageData(0, 0, 1024, 1024).data); } catch (e) { res(null); } }; im.onerror = () => res(null); im.src = new URL('../models/chad-parts.png', import.meta.url).href; });
}
function recolour(parts, look) {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(_baseMap.image, 0, 0, W, W); const im = x.getImageData(0, 0, W, W), d = im.data;
  const rgb = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255], SH = rgb(look.shirt), PA = rgb(look.pants), SO = rgb(look.shoes ?? look.shirt), TR = rgb(look.trim ?? 0xffd23c), DO = look.dots !== undefined ? rgb(look.dots) : null;
  for (let i = 0, n = W * W; i < n; i++) {
    const part = Math.round(parts[i * 4] / 50); if (part < 2) continue; /* 0 nothing, 1 head */
    const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, sat = mx ? (mx - mn) / mx : 0;
    let to = null, k = 1;
    if (v < 0.36 && part !== 5) { to = PA; k = Math.min(1.12, 0.84 + v * 0.9); } /* trousers (the black parts of body and legs) */
    else if (sat > 0.52 && v > 0.36) {
      let h = mx === r ? ((g - b) / (mx - mn)) * 60 : mx === g ? 120 + ((b - r) / (mx - mn)) * 60 : 240 + ((r - g) / (mx - mn)) * 60; if (h < 0) h += 360;
      const main = part >= 4 ? SO : SH; /* red on the legs and feet is his shoes; on the body and arms it is his shirt */
      if (h < 16 || h > 335) { to = main; k = Math.min(1.08, v / 0.92); if (DO && part < 4) { const px = i % W, py = (i / W) | 0, cx = (px / 44) | 0, cy = (py / 44) | 0, hx = ((cx * 73856093) ^ (cy * 19349663)) >>> 0, ox = 6 + (hx % 20), oy = 6 + ((hx >> 8) % 20); if (px % 44 >= ox && px % 44 < ox + 13 && py % 44 >= oy && py % 44 < oy + 13) to = DO; } }
      else if (h >= 16 && h < 38) { const m = (h - 16) / 22; to = [main[0] + (TR[0] - main[0]) * m, main[1] + (TR[1] - main[1]) * m, main[2] + (TR[2] - main[2]) * m]; k = Math.min(1.08, v / 0.95); }
      else if (h >= 38 && h < 68) { to = TR; k = Math.min(1.08, v / 0.97); }
    }
    if (to) { d[o] = Math.min(255, to[0] * k); d[o + 1] = Math.min(255, to[1] * k); d[o + 2] = Math.min(255, to[2] * k); }
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c), bm = _baseMap; t.colorSpace = bm.colorSpace; t.flipY = bm.flipY; t.wrapS = bm.wrapS; t.wrapT = bm.wrapT; t.anisotropy = 4; t.channel = bm.channel; t.needsUpdate = true; return t;
}
function applyOutfit() {
  if (!_mat || !_baseMap) return;
  const look = _look;
  if (!look) { _mat.map = _baseMap; return; }
  if (_texById.has(look.id)) { _mat.map = _texById.get(look.id); return; }
  (_partsP || (_partsP = loadParts())).then((parts) => { if (!parts || _look !== look) return; try { const t = recolour(parts, look); _texById.set(look.id, t); _mat.map = t; } catch (e) { console.warn('outfit not applied', e); } });
}
/** Dress every Chad in the game in this outfit: { id, shirt, pants, shoes, trim, dots } as colours, or null for his own clothes. */
export function setChadOutfit(look) { _look = look && look.shirt !== undefined ? look : null; applyOutfit(); }
/** Start (or reuse) the download. Resolves to true when Chad is ready, false if the file is missing. */
export function loadChad(gradientMap) {
  return _promise || (_promise = new GLTFLoader().loadAsync(new URL('../models/chad.glb', import.meta.url).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const map = o.material.map; if (map) map.anisotropy = 4;
      _mat = _mat || new THREE.MeshToonMaterial({ map, gradientMap: gradientMap || null });
      o.material = _mat; o.frustumCulled = false; if (map && !_baseMap) _baseMap = map;
    });
    _src = g.scene; applyOutfit(); return true;
  }).catch((e) => { console.warn('Chad model not loaded, using the block Chad', e); return false; }));
}
export function chadReady() { return !!_src; }

/** A posable copy: { root (Group, feet at y=0, faces -z), bones{}, hatAnchor, turn(name, axis, angle), reset() } */
export function makeChadRig() {
  if (!_src) return null;
  const root = new THREE.Group(), model = cloneSkinned(_src);
  const box = new THREE.Box3().setFromObject(model), k = CHAD_HEIGHT / (box.max.y - box.min.y);
  model.scale.setScalar(k); model.rotation.y = Math.PI; model.position.y = -box.min.y * k; // the file faces +z
  root.add(model); root.updateMatrixWorld(true);
  const bones = {}, rest = {}, pq = {}, pqi = {};
  model.traverse((o) => {
    const n = o.name.replace(/^mixamorig:?/, '');
    if (!o.isBone || !BONES.includes(n)) return;
    bones[n] = o; rest[n] = o.quaternion.clone();
    pq[n] = o.parent.getWorldQuaternion(new THREE.Quaternion()); pqi[n] = pq[n].clone().invert();
  });
  // a rider-aligned spot on the head for hats
  const hatAnchor = new THREE.Group(), head = bones.Head;
  if (head) {
    const hq = head.getWorldQuaternion(new THREE.Quaternion()), hs = head.getWorldScale(new THREE.Vector3());
    hatAnchor.quaternion.copy(hq).invert(); hatAnchor.scale.setScalar(1 / hs.x); head.add(hatAnchor);
  }
  const rig = {
    root, bones, hatAnchor,
    reset() { for (const n in bones) bones[n].quaternion.copy(rest[n]); },
    /** turn a bone by `angle` about a rider-space axis ('x' | 'y' | 'z'), on top of what it already has this frame */
    turn(name, axis, angle) {
      const b = bones[name]; if (!b || !angle) return;
      _d.setFromAxisAngle(AX[axis], angle);
      _e.copy(pqi[name]).multiply(_d).multiply(pq[name]); // the same turn, seen from the bone's parent
      b.quaternion.premultiply(_e);
    },
  };
  return rig;
}
