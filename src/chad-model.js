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

let _promise = null, _src = null, _mat = null;
/** Start (or reuse) the download. Resolves to true when Chad is ready, false if the file is missing. */
export function loadChad(gradientMap) {
  return _promise || (_promise = new GLTFLoader().loadAsync(new URL('../models/chad.glb', import.meta.url).href).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const map = o.material.map; if (map) map.anisotropy = 4;
      _mat = _mat || new THREE.MeshToonMaterial({ map, gradientMap: gradientMap || null });
      o.material = _mat; o.frustumCulled = false;
    });
    _src = g.scene; return true;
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
