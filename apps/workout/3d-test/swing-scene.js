import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { dressCharacter } from "./outfit.js";

const CYCLE_SECONDS = 1.5;
const PHASES = [
  { until: 0.22, id: "hinge", label: "Backswing / Hinge" },
  { until: 0.4, id: "snap", label: "Hip Snap" },
  { until: 0.64, id: "float", label: "Top Float" },
  { until: 0.74, id: "drop", label: "Drop" },
  { until: 1, id: "hinge", label: "Backswing / Hinge" },
];

const REST_BONES = [
  "root",
  "pelvis",
  "spine_01",
  "spine_02",
  "spine_03",
  "neck_01",
  "Head",
  "clavicle_l",
  "upperarm_l",
  "lowerarm_l",
  "hand_l",
  "clavicle_r",
  "upperarm_r",
  "lowerarm_r",
  "hand_r",
  "thigh_l",
  "calf_l",
  "foot_l",
  "ball_l",
  "thigh_r",
  "calf_r",
  "foot_r",
  "ball_r",
];

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _mA = new THREE.Matrix4();

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function smootherstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function easeInCubic(t) {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - (1 - x) ** 3;
}

function phaseInfo(u) {
  const wrapped = ((u % 1) + 1) % 1;
  for (const phase of PHASES) {
    if (wrapped <= phase.until) return { ...phase, u: wrapped };
  }
  return { ...PHASES[PHASES.length - 1], u: wrapped };
}

/**
 * Hardstyle swing drive in 0..1.
 * The cycle starts in the hike so a paused scrub at 0% already shows the hinge.
 * 1 = deepest hike / hinge, 0 = standing plank.
 *
 * Timing is intentionally asymmetric: a loaded hinge, a fast snap,
 * a short weightless float, then a late re-hinge on the drop.
 */
function hingeAmount(u) {
  if (u < 0.22) return 1;
  if (u < 0.4) return 1 - easeOutCubic((u - 0.22) / 0.18);
  if (u < 0.64) return 0;
  if (u < 0.74) return 0;
  return smootherstep((u - 0.74) / 0.26);
}

function snapAmount(u) {
  if (u < 0.22) return 0;
  if (u < 0.4) return easeOutCubic((u - 0.22) / 0.18);
  if (u < 0.66) return 1;
  if (u < 0.78) return 1 - smoothstep((u - 0.66) / 0.12);
  return 0;
}

function floatAmount(u) {
  if (u < 0.4) return 0;
  if (u < 0.48) return smootherstep((u - 0.4) / 0.08);
  if (u < 0.64) return 1;
  if (u < 0.74) return 1 - smootherstep((u - 0.64) / 0.1);
  return 0;
}

function createKettlebell() {
  const group = new THREE.Group();
  group.name = "kettlebell";

  const iron = new THREE.MeshStandardMaterial({
    color: 0x4a515a,
    metalness: 0.58,
    roughness: 0.34,
  });
  const ironDark = new THREE.MeshStandardMaterial({
    color: 0x1b1e22,
    metalness: 0.64,
    roughness: 0.46,
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 20), iron);
  body.castShadow = true;
  body.receiveShadow = true;
  body.position.y = -0.198;
  group.add(body);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.078, 0.02, 24), ironDark);
  base.castShadow = true;
  base.position.y = -0.298;
  group.add(base);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, -0.09, 0),
    new THREE.Vector3(-0.084, -0.024, 0),
    new THREE.Vector3(-0.062, 0.032, 0),
    new THREE.Vector3(0, 0.052, 0),
    new THREE.Vector3(0.062, 0.032, 0),
    new THREE.Vector3(0.084, -0.024, 0),
    new THREE.Vector3(0.07, -0.09, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 28, 0.015, 10, false), iron);
  handle.castShadow = true;
  group.add(handle);

  const hornL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.034, 12), iron);
  hornL.position.set(-0.07, -0.1, 0);
  hornL.castShadow = true;
  group.add(hornL);

  const hornR = hornL.clone();
  hornR.position.x = 0.07;
  group.add(hornR);

  group.userData.handleLocal = new THREE.Vector3(0, 0.012, 0);
  group.userData.bodyLocal = new THREE.Vector3(0, -0.198, 0);
  return group;
}

function applyAthleticMaterials(root) {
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

function collectBones(root) {
  const bones = {};
  root.traverse((node) => {
    if (node.isBone) bones[node.name] = node;
  });
  return bones;
}

function storeRestPose(bones) {
  const rest = {};
  for (const name of REST_BONES) {
    const bone = bones[name];
    rest[name] = {
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
    };
  }
  return rest;
}

function restoreRestPose(bones, rest) {
  for (const name of REST_BONES) {
    bones[name].position.copy(rest[name].position);
    bones[name].quaternion.copy(rest[name].quaternion);
  }
}

function rotateLocalAxis(bone, restQuat, axis, radians) {
  bone.quaternion.copy(restQuat);
  _qA.setFromAxisAngle(axis, radians);
  bone.quaternion.multiply(_qA);
}

function setBoneWorldQuaternion(bone, worldQuat) {
  bone.parent.getWorldQuaternion(_qA);
  bone.quaternion.copy(_qA.invert().multiply(worldQuat));
}

function aimBone(bone, child, targetWorld) {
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

function solveTwoBoneIK(rootBone, midBone, endBone, targetWorld, poleWorld) {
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

function restoreWorldQuaternion(bone, worldQuat) {
  bone.updateWorldMatrix(true, false);
  setBoneWorldQuaternion(bone, worldQuat);
  bone.updateWorldMatrix(true, true);
}

export async function createSwingScene(canvas, hooks = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x0a1432, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1432);
  scene.fog = new THREE.Fog(0x0a1432, 6.5, 12);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);
  camera.position.set(2.15, 1.35, 2.35);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 0.92, 0.04);
  controls.minDistance = 1.4;
  controls.maxDistance = 6.5;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const hemi = new THREE.HemisphereLight(0xd7e4ff, 0x1a140f, 0.72);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff1dc, 2.15);
  key.position.set(2.4, 4.2, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 12;
  key.shadow.camera.left = -2.2;
  key.shadow.camera.right = 2.2;
  key.shadow.camera.top = 2.6;
  key.shadow.camera.bottom = -1.2;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 3.5;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x9eb6ff, 0.55);
  fill.position.set(-2.8, 2.2, 1.4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffd7a8, 0.85);
  rim.position.set(-0.4, 2.6, -3.1);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 48),
    new THREE.MeshStandardMaterial({
      color: 0x101a38,
      metalness: 0.02,
      roughness: 0.92,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const shadowCatcher = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 48),
    new THREE.ShadowMaterial({ opacity: 0.38 }),
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.002;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  const kettlebell = createKettlebell();
  scene.add(kettlebell);

  const loadStarted = performance.now();
  const gltf = await new GLTFLoader().loadAsync("/3d-test/character.glb");
  const loadMs = performance.now() - loadStarted;

  const character = gltf.scene;
  applyAthleticMaterials(character);
  scene.add(character);
  character.updateMatrixWorld(true);

  const bones = collectBones(character);
  const missing = REST_BONES.filter((name) => !bones[name]);
  if (missing.length) {
    throw new Error(`Missing bones: ${missing.join(", ")}`);
  }

  const outfit = dressCharacter({ character, bodyMesh: character.getObjectByName("SuperHero_Male"), bones });
  outfit.setLook(hooks.look);

  const rest = storeRestPose(bones);
  const restWorld = {};
  for (const name of ["pelvis", "foot_l", "foot_r", "ball_l", "ball_r", "hand_l", "hand_r", "upperarm_l", "upperarm_r"]) {
    restWorld[name] = {
      position: bones[name].getWorldPosition(new THREE.Vector3()),
      quaternion: bones[name].getWorldQuaternion(new THREE.Quaternion()),
    };
  }
  const armLength =
    restWorld.upperarm_l.position.distanceTo(bones.lowerarm_l.getWorldPosition(new THREE.Vector3())) +
    bones.lowerarm_l.getWorldPosition(new THREE.Vector3()).distanceTo(restWorld.hand_l.position);

  const axisX = new THREE.Vector3(1, 0, 0);
  const footTargetL = restWorld.foot_l.position.clone();
  const footTargetR = restWorld.foot_r.position.clone();

  const state = {
    playing: true,
    speed: 1,
    phase: 0,
    autoOrbit: false,
    cameraPreset: "threeq",
    fps: 0,
    loadMs,
  };

  const cameras = {
    threeq: { position: new THREE.Vector3(2.15, 1.35, 2.35), target: new THREE.Vector3(0, 0.92, 0.04) },
    side: { position: new THREE.Vector3(3.15, 1.22, 0.08), target: new THREE.Vector3(0, 0.9, 0.02) },
    front: { position: new THREE.Vector3(0.02, 1.28, 3.25), target: new THREE.Vector3(0, 0.95, 0.04) },
  };

  function applyCamera(preset) {
    const view = cameras[preset] || cameras.threeq;
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
    state.cameraPreset = preset;
  }

  applyCamera("threeq");

  function poseKettlebell(hinge, snap, floated) {
    const shoulderL = bones.upperarm_l.getWorldPosition(new THREE.Vector3());
    const shoulderR = bones.upperarm_r.getWorldPosition(new THREE.Vector3());
    const midShoulder = shoulderL.clone().add(shoulderR).multiplyScalar(0.5);
    const pelvisPos = bones.pelvis.getWorldPosition(new THREE.Vector3());

    const hikeDir = new THREE.Vector3(0, -0.97, -0.24).normalize();
    const snapDir = new THREE.Vector3(0, -0.28, 0.96).normalize();
    const floatDir = new THREE.Vector3(0, -0.08, 1).normalize();
    const dropDir = new THREE.Vector3(0, -0.78, 0.62).normalize();

    const armDir = new THREE.Vector3();
    if (hinge > 0.55 && snap < 0.25) armDir.copy(hikeDir);
    else if (floated > 0.45) armDir.copy(floatDir);
    else if (snap > 0.2) armDir.copy(hikeDir).lerp(floatDir, snap).normalize();
    else armDir.copy(floatDir).lerp(dropDir, 1 - floated).lerp(hikeDir, hinge).normalize();

    const reach = armLength * 0.985;
    const handle = midShoulder.clone().addScaledVector(armDir, reach);

    if (hinge > 0.45) {
      const hikeHandle = new THREE.Vector3(0, pelvisPos.y - 0.14, pelvisPos.z + 0.06);
      handle.lerp(hikeHandle, 0.55 * hinge);
      const fromShoulder = handle.clone().sub(midShoulder);
      if (fromShoulder.length() > reach) {
        handle.copy(midShoulder).addScaledVector(fromShoulder.normalize(), reach);
      }
    }

    const hangBody = new THREE.Vector3(0, -1, 0.02);
    const hikeBody = new THREE.Vector3(0, -0.92, -0.38).normalize();
    const floatBody = new THREE.Vector3(0, 0.06, 1).normalize();
    const bodyDir = new THREE.Vector3();
    if (hinge > 0.55 && snap < 0.25) bodyDir.copy(hikeBody);
    else if (floated > 0.45) bodyDir.copy(floatBody);
    else if (snap > 0.15) bodyDir.copy(hikeBody).lerp(floatBody, snap).normalize();
    else bodyDir.copy(floatBody).lerp(hangBody, 0.65).lerp(hikeBody, hinge).normalize();

    kettlebell.position.copy(handle);
    const yAxis = bodyDir.clone().negate().normalize();
    const xAxis = new THREE.Vector3(1, 0, 0);
    if (Math.abs(yAxis.dot(xAxis)) > 0.92) xAxis.set(0, 0, 1);
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
    xAxis.crossVectors(yAxis, zAxis).normalize();
    _mA.makeBasis(xAxis, yAxis, zAxis);
    kettlebell.quaternion.setFromRotationMatrix(_mA);
    kettlebell.updateMatrixWorld(true);

    const handleWorld = kettlebell.localToWorld(kettlebell.userData.handleLocal.clone());
    kettlebell.position.add(handle.clone().sub(handleWorld));
    kettlebell.updateMatrixWorld(true);
    return {
      handle: kettlebell.localToWorld(kettlebell.userData.handleLocal.clone()),
      armDir,
    };
  }

  function poseCharacter(u) {
    restoreRestPose(bones, rest);
    character.updateMatrixWorld(true);

    const hinge = hingeAmount(u);
    const snap = snapAmount(u);
    const floated = floatAmount(u);
    const hingeRad = THREE.MathUtils.degToRad(lerp(2, 48, hinge));
    const spineShare = hingeRad * 0.42;
    const pelvisShare = hingeRad * 0.58;

    const pelvis = bones.pelvis;
    const pelvisWorld = restWorld.pelvis.position.clone();
    pelvisWorld.y -= 0.07 * hinge;
    pelvisWorld.z -= 0.27 * hinge;
    pelvisWorld.z += 0.015 * snap;
    pelvis.parent.updateWorldMatrix(true, false);
    pelvis.position.copy(pelvis.parent.worldToLocal(pelvisWorld.clone()));

    rotateLocalAxis(pelvis, rest.pelvis.quaternion, axisX, pelvisShare);
    rotateLocalAxis(bones.spine_01, rest.spine_01.quaternion, axisX, spineShare * 0.38);
    rotateLocalAxis(bones.spine_02, rest.spine_02.quaternion, axisX, spineShare * 0.34);
    rotateLocalAxis(bones.spine_03, rest.spine_03.quaternion, axisX, spineShare * 0.28);
    rotateLocalAxis(bones.neck_01, rest.neck_01.quaternion, axisX, -hingeRad * 0.28);
    rotateLocalAxis(bones.Head, rest.Head.quaternion, axisX, -hingeRad * 0.22);
    rotateLocalAxis(bones.clavicle_l, rest.clavicle_l.quaternion, axisX, THREE.MathUtils.degToRad(6 * hinge));
    rotateLocalAxis(bones.clavicle_r, rest.clavicle_r.quaternion, axisX, THREE.MathUtils.degToRad(6 * hinge));

    character.updateMatrixWorld(true);

    const kneePoleL = new THREE.Vector3(0.16, 0.45, 0.55);
    const kneePoleR = new THREE.Vector3(-0.16, 0.45, 0.55);
    solveTwoBoneIK(bones.thigh_l, bones.calf_l, bones.foot_l, footTargetL, kneePoleL);
    solveTwoBoneIK(bones.thigh_r, bones.calf_r, bones.foot_r, footTargetR, kneePoleR);
    restoreWorldQuaternion(bones.foot_l, restWorld.foot_l.quaternion);
    restoreWorldQuaternion(bones.foot_r, restWorld.foot_r.quaternion);

    const kbPose = poseKettlebell(hinge, snap, floated);
    const handle = kbPose.handle;
    const leftHand = handle.clone().add(new THREE.Vector3(0.05, 0.0, 0));
    const rightHand = handle.clone().add(new THREE.Vector3(-0.05, 0.0, 0));

    const elbowOut = lerp(0.12, 0.18, hinge);
    const elbowPoleL = bones.upperarm_l.getWorldPosition(new THREE.Vector3());
    const elbowPoleR = bones.upperarm_r.getWorldPosition(new THREE.Vector3());
    elbowPoleL.x += elbowOut;
    elbowPoleR.x -= elbowOut;
    elbowPoleL.y -= 0.34;
    elbowPoleR.y -= 0.34;
    elbowPoleL.z += lerp(-0.22, 0.08, snap + floated);
    elbowPoleR.z += lerp(-0.22, 0.08, snap + floated);
    solveTwoBoneIK(bones.upperarm_l, bones.lowerarm_l, bones.hand_l, leftHand, elbowPoleL);
    solveTwoBoneIK(bones.upperarm_r, bones.lowerarm_r, bones.hand_r, rightHand, elbowPoleR);

    character.updateMatrixWorld(true);
    return { hinge, snap, floated, handle };
  }

  function resize() {
    const width = canvas.clientWidth || canvas.parentElement.clientWidth;
    const height = canvas.clientHeight || canvas.parentElement.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }

  let lastTime = performance.now();
  let fpsWindowStart = lastTime;
  let fpsFrames = 0;
  let raf = 0;
  let disposed = false;

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (state.playing) {
      state.phase = (state.phase + (dt * state.speed) / CYCLE_SECONDS) % 1;
    }

    poseCharacter(state.phase);

    if (state.autoOrbit) {
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      spherical.theta += dt * 0.85;
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
    }

    controls.update();
    renderer.render(scene, camera);

    fpsFrames += 1;
    const fpsElapsed = now - fpsWindowStart;
    if (fpsElapsed >= 250) {
      state.fps = (fpsFrames * 1000) / fpsElapsed;
      fpsFrames = 0;
      fpsWindowStart = now;
    }
    hooks.onFrame?.(getStatus());
  }

  function getStatus() {
    const info = phaseInfo(state.phase);
    return {
      playing: state.playing,
      speed: state.speed,
      phase: state.phase,
      phaseLabel: info.label,
      phaseId: info.id,
      fps: state.fps,
      loadMs: state.loadMs,
      autoOrbit: state.autoOrbit,
      cameraPreset: state.cameraPreset,
    };
  }

  resize();
  poseCharacter(0);
  renderer.render(scene, camera);
  raf = requestAnimationFrame(frame);

  const api = {
    getStatus,
    setPlaying(playing) {
      state.playing = Boolean(playing);
    },
    setSpeed(speed) {
      state.speed = speed;
    },
    setLook(look) {
      outfit.setLook(look);
      renderer.render(scene, camera);
    },
    setPhase(phase) {
      state.phase = ((phase % 1) + 1) % 1;
      poseCharacter(state.phase);
      renderer.render(scene, camera);
    },
    setCamera(preset) {
      state.autoOrbit = preset === "orbit";
      if (preset !== "orbit") applyCamera(preset);
      else state.cameraPreset = "orbit";
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      controls.dispose();
      renderer.dispose();
    },
    inspect() {
      character.updateMatrixWorld(true);
      const sample = {};
      for (const name of ["pelvis", "thigh_l", "calf_l", "foot_l", "hand_l", "hand_r", "Head"]) {
        sample[name] = bones[name].getWorldPosition(new THREE.Vector3()).toArray();
      }
      sample.kb = kettlebell.position.toArray();
      sample.handle = kettlebell.localToWorld(kettlebell.userData.handleLocal.clone()).toArray();
      sample.shoulder_l = bones.upperarm_l.getWorldPosition(new THREE.Vector3()).toArray();
      sample.shoulder_r = bones.upperarm_r.getWorldPosition(new THREE.Vector3()).toArray();
      sample.lowerarm_l = bones.lowerarm_l.getWorldPosition(new THREE.Vector3()).toArray();
      sample.kbBody = kettlebell.localToWorld(kettlebell.userData.bodyLocal.clone()).toArray();
      sample.armLength = armLength;
      return sample;
    },
  };

  hooks.onReady?.(getStatus());
  return api;
}

export { CYCLE_SECONDS, phaseInfo };
