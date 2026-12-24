import * as THREE from "three";

/**
 * The people of the workout timer: a man, a woman, a girl and a boy.
 *
 * There is one character file, the man. The others are invented characters made from it in code, in its
 * rest pose (arms out to the sides): softenBody() smooths the muscles away before the clothes are cut, and
 * reshapeBody() then gives body, clothes, hair and bones their new proportions together. Legs and arms keep
 * their length, so every exercise works the same for everyone.
 * Units are metres. Y is up, +Z is forward and X = 0 is the body's midline.
 */

const { lerp, smoothstep } = THREE.MathUtils;

/**
 * soften: rounds of smoothing. head, foot, hand: overall size. arm, leg, calf: thickness of arms and legs. neck, neckLength: its thickness and length.
 * width, depth: size of the torso from the hips to the neck, as [height, factor].
 * face: rounds of smoothing for the nose, mouth and chin. jaw, chin: width and length of the lower face. eyes: how much larger they are. brow: thickness.
 * nose: how far it stands out. hairline: where the hair starts above the face. hairVolume: how thick it is on top.
 * chest: how far the chest comes forward. size: how tall the figure looks next to the man.
 */
export const BODIES = {
  man: { size: 1, foot: 1 },
  woman: {
    size: 0.95, soften: 36, head: 0.98, foot: 0.9, hand: 0.86, arm: 0.72, leg: 0.88, calf: 0.8, neck: 0.74, neckLength: 0.95,
    width: [[0.9, 1.0], [1.0, 0.99], [1.14, 0.8], [1.3, 0.8], [1.45, 0.78], [1.6, 0.76]],
    depth: [[0.9, 0.98], [1.0, 0.96], [1.14, 0.8], [1.3, 0.82], [1.5, 0.76]],
    face: 3, jaw: 0.9, chin: 0.95, cheeks: 0.001, nose: 0.75, eyes: 0.25, brow: 0.5, hairline: 1.768, hairVolume: 0.55, chest: 0.022, hair: "ponytail",
  },
  girl: {
    size: 0.8, soften: 60, head: 1.3, foot: 0.86, hand: 0.82, arm: 0.6, leg: 0.68, calf: 0.68, neck: 0.64, neckLength: 0.7,
    width: [[0.9, 0.76], [1.0, 0.75], [1.14, 0.88], [1.3, 0.71], [1.45, 0.68], [1.6, 0.66]],
    depth: [[0.9, 0.8], [1.0, 0.8], [1.14, 0.82], [1.3, 0.72], [1.5, 0.7]],
    face: 7, jaw: 0.95, chin: 0.8, cheeks: 0.005, nose: 0.4, eyes: 0.42, brow: 0.42, hairline: 1.742, hairVolume: 0.35, chest: 0, hair: "pigtails",
  },
  boy: {
    size: 0.8, soften: 60, head: 1.3, foot: 0.88, hand: 0.84, arm: 0.62, leg: 0.7, calf: 0.7, neck: 0.66, neckLength: 0.7,
    width: [[0.9, 0.76], [1.0, 0.75], [1.14, 0.88], [1.3, 0.73], [1.45, 0.71], [1.6, 0.67]],
    depth: [[0.9, 0.8], [1.0, 0.8], [1.14, 0.82], [1.3, 0.73], [1.5, 0.71]],
    face: 7, jaw: 0.97, chin: 0.82, cheeks: 0.0045, nose: 0.42, eyes: 0.38, brow: 0.55, hairline: 1.746, hairVolume: 0.6, chest: 0, hair: "short",
  },
};

const CHIN = 1.578; // the neck ends and the face begins
const MOUTH_Y = 1.623;
const EYE = { x: 0.034, y: 1.6986 };

function curve(points, y) {
  if (y <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [y1, v1] = points[i];
    const [y0, v0] = points[i - 1];
    if (y <= y1) return lerp(v0, v1, smoothstep(y, y0, y1));
  }
  return points[points.length - 1][1];
}

/** Moves every point towards the middle of its neighbours, or away from it when `step` is negative. */
function relax(points, links, amount, step) {
  const before = points.map((q) => q.clone());
  const mean = new THREE.Vector3();
  points.forEach((q, i) => {
    if (!amount[i]) return;
    mean.set(0, 0, 0);
    for (const n of links[i]) mean.add(before[n]);
    q.addScaledVector(mean.divideScalar(links[i].length).sub(before[i]), step * amount[i]);
  });
}

/** Smooths the muscles of the arms, legs and torso. Hands and feet keep their detail, and so do the eyes and ears. */
export function softenBody(mesh, { soften, face }) {
  if (!soften) return;
  const { position } = mesh.geometry.attributes;
  const { index } = mesh.geometry;
  const ids = new Map();
  const points = [];
  const of = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    if (!ids.has(key)) {
      ids.set(key, points.length);
      points.push(p.clone());
    }
    of.push(ids.get(key));
  }
  const near = points.map(() => new Set());
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => of[index.getX(i + k)]);
    near[a].add(b).add(c);
    near[b].add(a).add(c);
    near[c].add(a).add(b);
  }
  const links = near.map((set) => [...set]);
  const amount = points.map((q) =>
    Math.min(1 - smoothstep(q.y, 1.5, 1.58), 1 - smoothstep(Math.abs(q.x), 0.6, 0.68), smoothstep(q.y, 0.1, 0.16)));
  // A step in and a slightly larger step out, so the body gets smoother but not thinner.
  for (let round = 0; round < soften; round += 1) {
    relax(points, links, amount, 0.5);
    relax(points, links, amount, -0.52);
  }
  const faceAmount = points.map((q) => {
    const eye = ((Math.abs(q.x) - EYE.x) / 0.022) ** 2 + ((q.y - EYE.y) / 0.015) ** 2;
    return smoothstep(eye, 1, 2.2) * smoothstep(q.z, 0.0, 0.03) * smoothstep(q.y, 1.585, 1.6) * (1 - smoothstep(q.y, 1.74, 1.76));
  });
  for (let round = 0; round < face; round += 1) relax(points, links, faceAmount, 0.5);
  of.forEach((id, i) => position.setXYZ(i, ...points[id].toArray()));
  position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

const TORSO = /^(root|pelvis|spine_0[123]|clavicle)/;

/** The size of each bone's part, sideways / up / forward, or null for the torso, which follows its curves. */
function partScale(name, body) {
  if (TORSO.test(name)) return null;
  if (/^neck/.test(name)) return [body.neck, body.neckLength, body.neck];
  if (/^(Head|head)/.test(name)) return [body.head, body.head, body.head];
  if (/^thigh/.test(name)) return [body.leg, 1, body.leg];
  if (/^calf/.test(name)) return [body.calf, 1, body.calf];
  if (/^(foot|ball)/.test(name)) return [body.foot, body.foot, body.foot];
  if (/^(upperarm|lowerarm)/.test(name)) return [1, body.arm, body.arm];
  return [body.hand, body.hand, body.hand];
}

/** Gives the face its new shape, before the head is resized. */
function shapeFace(p, body) {
  if (p.y < CHIN - 0.05) return;
  const jawline = smoothstep(p.y, CHIN - 0.05, CHIN);
  const low = (1 - smoothstep(p.y, 1.61, 1.69)) * jawline;
  p.x *= lerp(1, body.jaw, low);
  // A shorter lower face: everything below the eyes moves up a little
  if (p.y < 1.69) p.y += (1.69 - p.y) * (1 - body.chin) * jawline * smoothstep(p.z, -0.03, 0.05);
  // A smaller nose
  if (p.z > 0.1 && p.y > 1.632 && p.y < 1.7) p.z = lerp(p.z, 0.1 + (p.z - 0.1) * body.nose, smoothstep(p.y, 1.632, 1.64));
  // A small smile: the corners of the mouth go up
  p.y += 0.005 * smoothstep(Math.abs(p.x), 0.008, 0.024) * Math.exp(-(((p.y - MOUTH_Y) / 0.012) ** 2)) * smoothstep(p.z, 0.05, 0.07);
  // Round cheeks
  const cheek = Math.exp(-(((p.y - 1.648) / 0.028) ** 2) - ((Math.abs(p.x) - 0.045) / 0.025) ** 2);
  p.x += Math.sign(p.x) * body.cheeks * cheek * smoothstep(p.z, -0.01, 0.04);
  p.z += body.cheeks * 0.6 * cheek * smoothstep(p.z, 0.02, 0.05);
  // Larger eyes, together with everything around them
  const dx = p.x - (Math.sign(p.x) || 1) * EYE.x;
  const dy = p.y - EYE.y;
  const grow = body.eyes * Math.exp(-(dx * dx + dy * dy) / 0.0006) * smoothstep(p.z, 0.02, 0.05);
  p.x += dx * grow * 0.8;
  p.y += dy * grow;
}

/** Call it once, after dressing the character and while it is still in its rest pose. */
export function reshapeBody({ character, bones, body }) {
  if (!body.head) return;
  character.updateMatrixWorld(true);
  const oldAt = new Map();
  const newAt = new Map();
  const spineZ = bones.spine_02.getWorldPosition(new THREE.Vector3()).z;

  const torso = (p) => {
    const w = curve(body.width, p.y);
    const d = curve(body.depth, p.y);
    const out = new THREE.Vector3(p.x * w, p.y, spineZ + (p.z - spineZ) * d);
    if (body.chest) {
      const dx = (Math.abs(p.x) - 0.085) / 0.075;
      const dy = (p.y - 1.33) / 0.075;
      out.z += body.chest * Math.exp(-dx * dx - dy * dy) * smoothstep(p.z, 0, 0.06);
    }
    return out;
  };
  const place = (name, p) => {
    const scale = partScale(name, body);
    if (!scale) return torso(p);
    return p.clone().sub(oldAt.get(name)).multiply(new THREE.Vector3(...scale)).add(newAt.get(name));
  };

  // Parents come before children, so every bone can be put where its parent's part now ends.
  const chain = [];
  character.traverse((node) => node.isBone && chain.push(node));
  for (const bone of chain) oldAt.set(bone.name, bone.getWorldPosition(new THREE.Vector3()));
  for (const bone of chain) {
    const parent = bone.parent.isBone ? bone.parent.name : null;
    newAt.set(bone.name, parent ? place(parent, oldAt.get(bone.name)) : oldAt.get(bone.name).clone());
  }

  const meshes = [];
  character.traverse((node) => node.isSkinnedMesh && meshes.push(node));
  paintFace(character.getObjectByName("SuperHero_Male"));
  const browY = new THREE.Vector3();
  for (const mesh of meshes) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const names = mesh.skeleton.bones.map((bone) => bone.name);
    if (mesh.name === "Eyebrows") {
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox.getCenter(browY);
    }
    const p = new THREE.Vector3();
    const sum = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      if (mesh.name === "Eyebrows") {
        // Thinner, a little higher, and with the inner ends up, so the face looks kind
        p.y = browY.y + (p.y - browY.y) * body.brow + 0.004 + (0.036 - Math.abs(p.x)) * 0.16;
        p.z += 0.0015;
      }
      shapeFace(p, body);
      sum.set(0, 0, 0);
      let total = 0;
      for (let c = 0; c < 4; c += 1) {
        const weight = skinWeight.getComponent(i, c);
        if (!weight) continue;
        sum.addScaledVector(place(names[skinIndex.getComponent(i, c)], p), weight);
        total += weight;
      }
      position.setXYZ(i, ...sum.divideScalar(total || 1).toArray());
    }
    position.needsUpdate = true;
    // The body has seams where its texture is cut, so its own normals are kept smooth across them.
    smoothNormals(mesh.geometry);
  }

  paintEyes(character.getObjectByName("Eyes"), body);

  for (const bone of chain) {
    if (!bone.parent.isBone) continue;
    bone.parent.updateWorldMatrix(true, false);
    bone.position.copy(bone.parent.worldToLocal(newAt.get(bone.name).clone()));
    bone.updateWorldMatrix(false, false);
  }
  for (const side of ["l", "r"]) {
    for (const shoe of bones[`foot_${side}`].children.filter((child) => !child.isBone)) {
      shoe.position.multiplyScalar(body.foot);
      shoe.scale.multiplyScalar(body.foot);
    }
  }
  character.updateMatrixWorld(true);
  for (const skeleton of new Set(meshes.map((mesh) => mesh.skeleton))) skeleton.calculateInverses();
}

/** Normals that ignore doubled points, so a seam does not show as a line. */
function smoothNormals(geometry) {
  geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const sums = new Map();
  const keys = [];
  for (let i = 0; i < position.count; i += 1) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join();
    keys.push(key);
    if (!sums.has(key)) sums.set(key, new THREE.Vector3());
    sums.get(key).add(new THREE.Vector3().fromBufferAttribute(normal, i));
  }
  for (const sum of sums.values()) sum.normalize();
  keys.forEach((key, i) => normal.setXYZ(i, ...sums.get(key).toArray()));
}

/** Brown eyes. The man's are one plain colour, which is too dark for a larger eye. */
function paintEyes(mesh, body) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const g = canvas.getContext("2d");
  const dot = (x, y, radius, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
  };
  g.fillStyle = "#f4f1ec";
  g.fillRect(0, 0, 128, 128);
  dot(64, 64, 31, "#3b2415");
  dot(64, 64, 27, "#6d4526");
  dot(64, 64, 14, "#120c08");
  dot(74, 53, 6, "#ffffff");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  mesh.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.3 });

  // Flat projection from the front, centred on each eye
  const { position } = mesh.geometry.attributes;
  const boxes = [new THREE.Box3(), new THREE.Box3()];
  const p = new THREE.Vector3();
  const sideOf = () => (p.x > 0 ? 0 : 1);
  for (let i = 0; i < position.count; i += 1) boxes[sideOf(p.fromBufferAttribute(position, i))].expandByPoint(p);
  const centers = boxes.map((box) => box.getCenter(new THREE.Vector3()));
  const reach = 0.0165 * body.head * (1 + body.eyes * 0.8);
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const center = centers[sideOf()];
    uv[i * 2] = 0.5 + (p.x - center.x) / reach / 2;
    uv[i * 2 + 1] = 0.5 + (p.y - center.y) / reach / 2;
  }
  mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** Lips and cheeks get a little colour. Call it before the face changes shape. */
function paintFace(mesh) {
  const { position } = mesh.geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const skin = new THREE.Color(1, 1, 1);
  const lips = new THREE.Color(0.82, 0.5, 0.48);
  const blush = new THREE.Color(1, 0.8, 0.76);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const color = skin.clone();
    if (p.z > 0.04) {
      const cheek = ((Math.abs(p.x) - 0.042) / 0.02) ** 2 + ((p.y - 1.652) / 0.017) ** 2;
      color.lerp(blush, Math.exp(-cheek) * 0.7);
      const mouth = (p.x / 0.027) ** 2 + ((p.y - MOUTH_Y) / 0.0085) ** 2;
      color.lerp(lips, 1 - smoothstep(mouth, 0.7, 1.2));
    }
    color.toArray(colors, i * 3);
  }
  mesh.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  mesh.material.vertexColors = true;
}

/** One tied lock of hair that hangs from the origin along -Y. */
function createLock(material, length, radius) {
  const profile = [[0, 0.35], [0.06, 0.6], [0.2, 0.95], [0.45, 1], [0.75, 0.72], [0.93, 0.34], [1, 0]];
  const points = [];
  for (let i = 0; i <= 28; i += 1) points.push(new THREE.Vector2(Math.max(0, curve(profile, i / 28)) * radius, -(i / 28) * length));
  const geometry = new THREE.LatheGeometry(points, 28);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const t = -position.getY(i) / length;
    // Combed ridges, and a soft bend at the tip
    const ridge = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 9 + t * 5);
    position.setXYZ(i, x * ridge, position.getY(i), z * ridge * 0.85 + 0.018 * t * t);
  }
  geometry.computeVertexNormals();
  const lock = new THREE.Group();
  const hair = new THREE.Mesh(geometry, material);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.48, 0.007, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xf0b429, roughness: 0.7 }),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = -length * 0.045;
  for (const part of [hair, band]) {
    part.castShadow = true;
    part.receiveShadow = true;
    lock.add(part);
  }
  return lock;
}

const HAIR = {
  short: [],
  ponytail: [{ at: [0, 1.762, -0.112], out: [0, 0.1, -1], length: 0.27, radius: 0.036 }],
  pigtails: [-1, 1].map((side) => ({ at: [side * 0.083, 1.722, -0.05], out: [side, 0, -0.35], length: 0.17, radius: 0.027 })),
};

/** Ties up the hair. Returns a function that lets it hang down, to call after each pose. */
export function tieHair({ bones, body, headY, material }) {
  const head = bones.Head;
  head.updateWorldMatrix(true, false);
  const origin = head.getWorldPosition(new THREE.Vector3());
  const restHead = head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const locks = (HAIR[body.hair] || []).map(({ at, out, length, radius }) => {
    const lock = createLock(material, length * body.head, radius * body.head);
    // `at` is a place on the man's head, which may have moved and grown with its joint
    lock.position.copy(head.worldToLocal(new THREE.Vector3(...at).sub(origin.clone().setY(headY)).multiplyScalar(body.head).add(origin)));
    head.add(lock);
    return { lock, out: new THREE.Vector3(...out).normalize() };
  });
  const turn = new THREE.Quaternion();
  const now = new THREE.Quaternion();
  const down = new THREE.Vector3();
  const away = new THREE.Vector3();
  const nape = new THREE.Vector3();
  return () => {
    head.getWorldQuaternion(now);
    for (const { lock, out } of locks) {
      away.copy(out).applyQuaternion(turn.copy(now).multiply(restHead));
      // Hair falls straight down, but it never goes through the head: there it lies along it.
      down.set(0, -1, 0).addScaledVector(nape.set(0, -1, 0).applyQuaternion(turn), 0.15);
      const outwards = down.dot(away);
      if (outwards < 0.35) down.addScaledVector(away, -outwards).normalize().addScaledVector(away, 0.35);
      down.normalize();
      turn.setFromUnitVectors(new THREE.Vector3(0, -1, 0), down);
      lock.quaternion.copy(now).invert().multiply(turn);
    }
  };
}
