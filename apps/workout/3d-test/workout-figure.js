import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BODIES, reshapeBody, softenBody, tieHair } from "./bodies.js";
import { dressCharacter } from "./outfit.js";
import { aimBone, applyAthleticMaterials, clamp, collectBones, setBoneWorldQuaternion, solveTwoBoneIK } from "./rig.js";

/**
 * The dressed 3D figure for the workout timer.
 *
 * The exercises themselves live in index.html (ANIM): every frame they give a pose and the joint positions
 * of a simple skeleton, in centimetres. This module makes the character do the same thing, so each
 * movement is described only once and the stick figure and this one always match.
 *
 * Sides: the timer's "r" side is +X. This character faces +Z, so its own left side ("_l" bones) is at +X.
 */

const { degToRad, smoothstep } = THREE.MathUtils;

const CM = 0.0103; // timer centimetres to metres, for the character's slightly longer legs
const ANKLE_HEIGHT = 0.086;
const TIMER_ANKLE_HEIGHT = 5;
const HIP_Z = -0.036;
const ANKLE_Z = -0.07;
const TOE_REACH = 0.235; // from the ankle to the tip of the shoe
// The character's shoulders sit further back than the timer's, compared with the chest and head.
const BODY_FORWARD = 0.05;
const HORN_HEIGHT = 0.045; // from the sides of the kettlebell handle to its top bar
const BODY_CENTER = 0.158; // from the top of the handle to the middle of the round bell
const PALM_REACH = 0.09; // from the wrist to the middle of the palm

const CAMERA = { pitch: 0.16, fov: 39.7, shiftY: 0.06 };
const FRAMING = { full: { distance: 3.8, targetY: 1.06 }, close: { distance: 3.05, targetY: 0.86 }, low: { distance: 3.2, targetY: 0.52 } };

const SIDES = [
  { key: "r", suffix: "_l", sign: 1 },
  { key: "l", suffix: "_r", sign: -1 },
];
const FINGERS = ["index", "middle", "ring", "pinky"];
const GRIP = [1.05, 1.25, 0.7];
const RELAXED = [0.2, 0.3, 0.2];

// How much of the lean each bone takes on, adding up to the whole lean at the chest.
const SPINE = [
  { bone: "pelvis", pitch: 0.55, leanBack: 0.2, roll: 0.25, turn: 0 },
  { bone: "spine_01", pitch: 0.7, leanBack: 0.5, roll: 0.5, turn: 0.33 },
  { bone: "spine_02", pitch: 0.86, leanBack: 0.8, roll: 0.75, turn: 0.67 },
  { bone: "spine_03", pitch: 1, leanBack: 1, roll: 1, turn: 1 },
];

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const PALM_AT_REST = new THREE.Vector3(0, -1, 0);
const THUMB_AT_REST = Z;

const vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const turn = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);

/** Same rotation order as rotTorso() in the timer. */
function torsoRotation(pose, { pitch, leanBack, roll, turn: share }) {
  const pitchShare = pose.spinePitch < 0 ? leanBack : pitch;
  return turn(Y, pose.pelvisYaw + pose.torsoYaw * share)
    .multiply(turn(X, pose.pelvisPitch + pose.spinePitch * pitchShare))
    .multiply(turn(Z, -pose.spineRoll * roll))
    .multiply(turn(Y, pose.twist * share));
}

function createBell() {
  const bell = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0xe0662c, metalness: 0.15, roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b9095, metalness: 0.5, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.098, 28, 20), iron);
  body.position.y = -0.158;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.02, 24), iron);
  base.position.y = -0.25;
  const arch = new THREE.CatmullRomCurve3(
    [[-0.062, -0.095], [-0.098, -0.04], [-0.082, -0.004], [0, 0], [0.082, -0.004], [0.098, -0.04], [0.062, -0.095]].map(
      ([x, y]) => new THREE.Vector3(x, y, 0),
    ),
  );
  const handle = new THREE.Mesh(new THREE.TubeGeometry(arch, 32, 0.0145, 10, false), steel);
  for (const part of [body, base, handle]) {
    part.castShadow = true;
    bell.add(part);
  }
  return bell;
}

function createFloor(scene) {
  const ring = new THREE.Group();
  scene.add(ring);
  const material = new THREE.LineBasicMaterial({ toneMapped: false });
  const circle = [];
  for (let i = 0; i < 64; i += 1) {
    const angle = (i / 64) * Math.PI * 2;
    circle.push(new THREE.Vector3(Math.cos(angle) * 0.7, 0, Math.sin(angle) * 0.7));
  }
  ring.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circle), material));
  const ticks = [];
  for (let k = 0; k < 4; k += 1) {
    const angle = (k * Math.PI) / 2;
    for (const r of [0.64, 0.76]) ticks.push(new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r));
  }
  ring.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), material));

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.receiveShadow = true;
  scene.add(shadow);
  return { material, ring };
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b6660, 1.5));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { near: 0.5, far: 9, left: -1.5, right: 1.5, top: 1.7, bottom: -1.5 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.012;
  key.target.position.set(0, 0.8, 0);
  const rim = new THREE.DirectionalLight(0xffe2c0, 0.9);
  scene.add(key, key.target, rim);
  // The light travels with the camera, so the side people look at is never in the dark.
  return (yaw) => {
    key.position.set(Math.sin(yaw + 0.55) * 2.6, 4.4, Math.cos(yaw + 0.55) * 2.6);
    rim.position.set(Math.sin(yaw + 2.7) * 3, 2.6, Math.cos(yaw + 2.7) * 3);
  };
}

export async function createWorkoutFigure(canvas, { body: firstBody = "man", look } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 12);
  const { material: floorLines, ring } = createFloor(scene);
  const aimLights = addLights(scene);
  const bell = createBell();
  scene.add(bell);

  let body;
  let character;
  let bones;
  let outfit;
  let hangHair;
  let rest;
  let restWorld;
  let upperArm;
  let forearm;
  let curlAxes;
  let ankleHeight;
  let toeReach;
  const at = (name) => bones[name].getWorldPosition(new THREE.Vector3());

  /** Loads the character and turns it into one of BODIES. */
  async function setBody(name, nextLook) {
    const wanted = BODIES[name] || BODIES.man;
    const { scene: loaded } = await new GLTFLoader().loadAsync(new URL("./character.glb", import.meta.url).href);
    if (character) removeCharacter();
    body = wanted;
    character = loaded;
    applyAthleticMaterials(character);
    scene.add(character);
    character.updateMatrixWorld(true);
    bones = collectBones(character);
    const bodyMesh = character.getObjectByName("SuperHero_Male");
    softenBody(bodyMesh, body);
    outfit = dressCharacter({ character, bodyMesh, bones, hairline: body.hairline, hairVolume: body.hairVolume });
    const headY = at("Head").y;
    reshapeBody({ character, bones, body });
    if (body.hair) character.getObjectByName("Eyebrows").material = outfit.hairMaterial;
    hangHair = tieHair({ bones, body, headY, material: outfit.hairMaterial });
    outfit.setLook(nextLook);
    ankleHeight = ANKLE_HEIGHT * body.foot;
    toeReach = TOE_REACH * body.foot;
    measure();
  }

  function removeCharacter() {
    scene.remove(character);
    character.traverse((node) => {
      node.geometry?.dispose();
      node.material?.dispose();
      node.skeleton?.dispose();
    });
  }

  function measure() {
    rest = Object.entries(bones).map(([name, bone]) => ({
      name,
      bone,
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
    }));
    restWorld = Object.fromEntries(rest.map(({ name, bone }) => [name, bone.getWorldQuaternion(new THREE.Quaternion())]));
    upperArm = at("upperarm_l").distanceTo(at("lowerarm_l"));
    forearm = at("lowerarm_l").distanceTo(at("hand_l")) + PALM_REACH;
    // In the rest pose the arms point sideways with the palms down, so fingers curl around the front-back axis.
    curlAxes = {};
    for (const { suffix } of SIDES) {
      for (const finger of FINGERS) {
        for (const joint of ["01", "02", "03"]) {
          const name = `${finger}_${joint}${suffix}`;
          curlAxes[name] = Z.clone().applyQuaternion(restWorld[name].clone().invert());
        }
      }
    }
  }

  await setBody(firstBody, look);

  /** Turns a bone to `rotation` relative to how it stands in the rest pose. */
  function turnFromRest(name, rotation) {
    setBoneWorldQuaternion(bones[name], rotation.clone().multiply(restWorld[name]));
    bones[name].updateWorldMatrix(false, true);
  }

  function poseTorso(pose, sk) {
    for (const part of SPINE) turnFromRest(part.bone, torsoRotation(pose, part));
    const head = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(...headBasis(sk)),
    );
    const chest = torsoRotation(pose, SPINE[3]);
    turnFromRest("neck_01", chest.clone().slerp(head, 0.5));
    turnFromRest("Head", head);

    // Put the middle of the hip joints where the timer has the pelvis.
    const hips = at("thigh_l").add(at("thigh_r")).multiplyScalar(0.5);
    const wanted = new THREE.Vector3(
      sk.pel[0] * CM,
      ankleHeight + (sk.pel[1] - TIMER_ANKLE_HEIGHT) * CM,
      sk.pel[2] * CM + HIP_Z,
    );
    const pelvis = at("pelvis").add(wanted.sub(hips));
    bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(pelvis));
    character.updateMatrixWorld(true);
    return chest;
  }

  function headBasis(sk) {
    const forward = vec(sk.headFwd).normalize();
    const right = vec(sk.headR);
    right.addScaledVector(forward, -right.dot(forward)).normalize();
    return [right, new THREE.Vector3().crossVectors(forward, right), forward];
  }

  function poseLeg(pose, sk, { key, suffix }) {
    const ankleCm = sk[`${key}Ankle`];
    const kneeCm = sk[`${key}Knee`];
    const hipCm = sk[`${key}Hip`];
    const ankle = new THREE.Vector3(
      ankleCm[0] * CM,
      ankleHeight + (ankleCm[1] - TIMER_ANKLE_HEIGHT) * CM,
      ankleCm[2] * CM + ANKLE_Z,
    );
    const middle = vec(hipCm).add(vec(ankleCm)).multiplyScalar(0.5);
    const kneeOut = vec(kneeCm).sub(middle).normalize();
    const pole = at(`thigh${suffix}`).lerp(ankle, 0.5).add(kneeOut);
    solveTwoBoneIK(bones[`thigh${suffix}`], bones[`calf${suffix}`], bones[`foot${suffix}`], ankle, pole);

    if (pose.footPitch !== null) {
      turnFromRest(`foot${suffix}`, turn(Y, pose.pelvisYaw).multiply(turn(X, pose.footPitch)));
      return;
    }
    // When the heel is up, tip the shoe forward until its toe touches the floor.
    const lifted = at(`foot${suffix}`).y - pose.air * CM;
    const toeAngle = Math.atan2(ankleHeight, toeReach);
    const tip = Math.asin(clamp(lifted / Math.hypot(ankleHeight, toeReach), 0, 1)) - toeAngle;
    turnFromRest(`foot${suffix}`, turn(Y, pose.pelvisYaw).multiply(turn(X, Math.max(0, tip))));
  }

  /** Lifts the shoulder with the arm, as a real one does above shoulder height. */
  function raiseShoulder(chest, sk, { key, suffix, sign }) {
    const arm = vec(sk[`${key}Hand`]).sub(vec(sk[`${key}Shoulder`])).normalize();
    const up = arm.dot(Y.clone().applyQuaternion(chest));
    const lift = degToRad(26) * smoothstep(up, -0.1, 1);
    turnFromRest(`clavicle${suffix}`, chest.clone().multiply(turn(Z, sign * lift)));
  }

  function poseArm(sk, { key, suffix }, hand) {
    const shoulder = at(`upperarm${suffix}`);
    const shoulderCm = vec(sk[`${key}Shoulder`]);
    const elbowOut = vec(sk[`${key}Elbow`]).sub(shoulderCm.clone().add(vec(sk[`${key}Hand`])).multiplyScalar(0.5));

    const reach = hand.clone().sub(shoulder);
    const distance = clamp(reach.length(), Math.abs(upperArm - forearm) + 0.01, upperArm + forearm - 0.001);
    const direction = reach.normalize();
    const palm = shoulder.clone().addScaledVector(direction, distance);
    elbowOut.addScaledVector(direction, -elbowOut.dot(direction)).normalize();
    const along = (upperArm ** 2 + distance ** 2 - forearm ** 2) / (2 * distance);
    const out = Math.sqrt(Math.max(0, upperArm ** 2 - along ** 2));
    const elbow = shoulder.addScaledVector(direction, along).addScaledVector(elbowOut, out);

    aimBone(bones[`upperarm${suffix}`], bones[`lowerarm${suffix}`], elbow);
    aimBone(bones[`lowerarm${suffix}`], bones[`hand${suffix}`], palm);
    return palm;
  }

  /** A hand flat on the floor, fingers ahead. The arm ends at the wrist, which stands just above the palm. */
  function plantHand(sk, side, handCm) {
    const { suffix, sign } = side;
    const wrist = new THREE.Vector3(handCm[0] * CM, handCm[1] * CM, handCm[2] * CM + HIP_Z);
    const pole = at(`upperarm${suffix}`).lerp(wrist, 0.5);
    const middle = vec(sk[`${side.key}Shoulder`]).add(vec(sk[`${side.key}Hand`])).multiplyScalar(0.5);
    pole.add(vec(sk[`${side.key}Elbow`]).sub(middle).normalize());
    solveTwoBoneIK(bones[`upperarm${suffix}`], bones[`lowerarm${suffix}`], bones[`hand${suffix}`], wrist, pole);
    turnFromRest(`hand${suffix}`, turn(Y, (-sign * Math.PI) / 2));
  }

  /** Rolls the forearm and hand around the arm so that `atRest` (palm or thumb side) turns to `wanted`. */
  function rollHand({ suffix }, atRest, wanted, amount = 1) {
    const axis = at(`hand${suffix}`).sub(at(`lowerarm${suffix}`)).normalize();
    // Half of the roll happens along the forearm and the rest at the wrist.
    for (const [name, share] of [[`lowerarm${suffix}`, 0.5], [`hand${suffix}`, 1]]) {
      const world = bones[name].getWorldQuaternion(new THREE.Quaternion());
      const now = atRest.clone().applyQuaternion(world.clone().multiply(restWorld[name].clone().invert()));
      const from = now.addScaledVector(axis, -now.dot(axis));
      const to = wanted.clone().addScaledVector(axis, -wanted.dot(axis));
      if (from.length() < 0.05 || to.length() < 0.05) continue;
      const angle = Math.atan2(from.clone().cross(to).dot(axis), from.dot(to));
      setBoneWorldQuaternion(bones[name], turn(axis, angle * share * amount).multiply(world));
      bones[name].updateWorldMatrix(false, true);
    }
  }

  function curlFingers({ suffix, sign }, angles) {
    for (const finger of FINGERS) {
      ["01", "02", "03"].forEach((joint, i) => {
        const name = `${finger}_${joint}${suffix}`;
        bones[name].quaternion.multiply(turn(curlAxes[name], -sign * angles[i]));
      });
    }
  }

  function poseArms(pose, sk, chest) {
    for (const side of SIDES) raiseShoulder(chest, sk, side);
    if (pose.handWorld) {
      for (const side of SIDES) plantHand(sk, side, pose[`${side.key}Hand`]);
      bell.visible = false;
      return;
    }
    // Hands keep the timer's distance from the shoulders. Two hands on one bell must move as a pair.
    const shift = SIDES.map(({ key, suffix }) => at(`upperarm${suffix}`).sub(vec(sk[`${key}Shoulder`]).multiplyScalar(0.01)));
    const chestForward = Z.clone().applyQuaternion(chest);
    if (sk.kb) {
      shift[0].add(shift[1]).multiplyScalar(0.5);
      shift[1].copy(shift[0]);
    }
    const palms = SIDES.map((side, i) => {
      const handCm = vec(sk[`${side.key}Hand`]);
      const bent = 1 - smoothstep(handCm.distanceTo(vec(sk[`${side.key}Shoulder`])), 42, 56);
      const hand = handCm.multiplyScalar(0.01).add(shift[i]).addScaledVector(chestForward, BODY_FORWARD * bent);
      return poseArm(sk, side, hand);
    });

    const across = vec(sk.rHand).sub(vec(sk.lHand)).normalize();
    const bellUp = sk.kb ? vec(sk.kbDirW).negate() : Y.clone();
    bellUp.addScaledVector(across, -bellUp.dot(across)).normalize();
    SIDES.forEach((side) => {
      // Around the top bar the thumbs point to each other; around the sides of the handle they point to its top.
      // On the wide body the palms face the bell so the fingers can cup its sides.
      if (sk.kb) {
        if (pose.bodyGrip) rollHand(side, PALM_AT_REST, across.clone().multiplyScalar(-side.sign));
        else rollHand(side, THUMB_AT_REST, pose.horns ? bellUp : across.clone().multiplyScalar(-side.sign));
      }
      const palm = pose[`${side.key}Palm`];
      if (palm) rollHand(side, PALM_AT_REST, vec(palm).applyQuaternion(chest), Math.min(1, vec(palm).length()));
      curlFingers(side, sk.kb ? GRIP : RELAXED);
    });

    bell.visible = Boolean(sk.kb);
    if (sk.kb) {
      bell.position.copy(palms[0]).add(palms[1]).multiplyScalar(0.5);
      if (pose.bodyGrip) bell.position.addScaledVector(bellUp, BODY_CENTER);
      else if (pose.horns) bell.position.addScaledVector(bellUp, HORN_HEIGHT);
      const front = new THREE.Vector3().crossVectors(across, bellUp);
      bell.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, bellUp, front));
    }
  }

  function resize() {
    const size = canvas.clientWidth;
    if (!size) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(size * ratio) || renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(size, size, false);
      camera.setViewOffset(size, size, 0, -size * CAMERA.shiftY, size, size);
    }
    return true;
  }

  return {
    setBody,
    setLook: (next) => outfit.setLook(next),
    /** Draws one frame. `yaw` is the camera angle, `lineColor` the colour of the floor ring, `framing` a key of FRAMING. */
    render({ pose, sk, yaw, lineColor, framing = "full" }) {
      if (!resize()) return;
      for (const { bone, position, quaternion } of rest) {
        bone.position.copy(position);
        bone.quaternion.copy(quaternion);
      }
      character.updateMatrixWorld(true);
      const chest = poseTorso(pose, sk);
      for (const side of SIDES) poseLeg(pose, sk, side);
      poseArms(pose, sk, chest);
      hangHair();

      // A smaller person is the same figure seen from further away, on the same floor.
      const distance = FRAMING[framing].distance / body.size;
      const targetY = FRAMING[framing].targetY / body.size;
      ring.scale.setScalar(1 / body.size);
      const flat = Math.cos(CAMERA.pitch) * distance;
      camera.position.set(Math.sin(yaw) * flat, targetY + Math.sin(CAMERA.pitch) * distance, Math.cos(yaw) * flat);
      camera.lookAt(0, targetY, 0);
      aimLights(yaw);
      floorLines.color.set(lineColor);
      renderer.render(scene, camera);
    },
  };
}
