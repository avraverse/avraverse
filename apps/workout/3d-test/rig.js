import * as THREE from "three";

// Helpers for posing the character, shared by the swing test page and the workout timer.

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function applyAthleticMaterials(root) {
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xc49672,
    metalness: 0.04,
    roughness: 0.62,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1b1410,
    metalness: 0.02,
    roughness: 0.74,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1a2433,
    metalness: 0.08,
    roughness: 0.28,
  });

  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    // Bones move the mesh away from its stored bounds, which made the eyes and eyebrows vanish in close-ups.
    node.frustumCulled = false;
    const name = node.material?.name || node.name;
    if (name === "MI_Hair_1" || node.name === "Eyebrows") node.material = hairMat;
    else if (name === "MI_Eyes" || node.name === "Eyes") node.material = eyeMat;
    else node.material = bodyMat;
  });
}

export function collectBones(root) {
  const bones = {};
  root.traverse((node) => {
    if (node.isBone) bones[node.name] = node;
  });
  return bones;
}

export function setBoneWorldQuaternion(bone, worldQuat) {
  bone.parent.getWorldQuaternion(_qA);
  bone.quaternion.copy(_qA.invert().multiply(worldQuat));
}

export function aimBone(bone, child, targetWorld) {
  bone.updateWorldMatrix(true, false);
  child.updateWorldMatrix(true, false);
  bone.getWorldPosition(_vA);
  child.getWorldPosition(_vB);
  _vC.copy(_vB).sub(_vA);
  if (_vC.lengthSq() < 1e-10) return;
  _vC.normalize();
  _vD.copy(targetWorld).sub(_vA);
  if (_vD.lengthSq() < 1e-10) return;
  _vD.normalize();
  _qA.setFromUnitVectors(_vC, _vD);
  bone.getWorldQuaternion(_qB);
  _qB.premultiply(_qA);
  setBoneWorldQuaternion(bone, _qB);
  bone.updateWorldMatrix(true, true);
}

export function solveTwoBoneIK(rootBone, midBone, endBone, targetWorld, poleWorld) {
  rootBone.updateWorldMatrix(true, true);
  rootBone.getWorldPosition(_vA);
  midBone.getWorldPosition(_vB);
  endBone.getWorldPosition(_vC);

  const len1 = _vA.distanceTo(_vB);
  const len2 = _vB.distanceTo(_vC);
  _vD.copy(targetWorld).sub(_vA);
  let dist = _vD.length();
  const maxDist = len1 + len2 - 0.001;
  const minDist = Math.abs(len1 - len2) + 0.001;
  dist = clamp(dist, minDist, maxDist);
  if (_vD.lengthSq() < 1e-10) _vD.set(0, -1, 0);
  _vD.normalize();

  const cosRoot = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const rootAngle = Math.acos(cosRoot);

  _vE.copy(poleWorld).sub(_vA);
  _vE.addScaledVector(_vD, -_vE.dot(_vD));
  if (_vE.lengthSq() < 1e-8) {
    _vE.set(0, 0, 1).addScaledVector(_vD, -_vD.z);
    if (_vE.lengthSq() < 1e-8) _vE.set(1, 0, 0);
  }
  _vE.normalize();

  const midTarget = _vA
    .clone()
    .addScaledVector(_vD, Math.cos(rootAngle) * len1)
    .addScaledVector(_vE, Math.sin(rootAngle) * len1);

  aimBone(rootBone, midBone, midTarget);
  aimBone(midBone, endBone, targetWorld);
}
