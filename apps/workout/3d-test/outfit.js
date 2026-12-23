import * as THREE from "three";

/**
 * Workout clothes, shoes and hair for the swing character.
 *
 * Nothing is downloaded: each fabric piece is cut out of the character's own
 * skin mesh in its rest pose (arms out to the sides), pushed outwards and
 * smoothed. It keeps the skin weights of the body, so it follows every pose.
 * Units are metres. Y is up, +Z is forward and X = 0 is the body's midline.
 */

const COLORS = {
  sock: 0xe9edf3,
  shoeTrim: 0xf0b429,
  sole: 0xffffff,
  lace: 0x2a3142,
};

/** What people can choose. The first colour of each part is the default. */
export const LOOK_COLORS = {
  shirt: [
    { id: "teal", name: "Teal", hex: "#1f9e94" },
    { id: "blue", name: "Blue", hex: "#2f6fd6" },
    { id: "red", name: "Red", hex: "#c8373f" },
    { id: "yellow", name: "Yellow", hex: "#f0b429" },
    { id: "purple", name: "Purple", hex: "#7b4fc4" },
    { id: "white", name: "White", hex: "#e6eaf0" },
    { id: "black", name: "Black", hex: "#23262e" },
  ],
  shorts: [
    { id: "slate", name: "Slate", hex: "#343c4e" },
    { id: "black", name: "Black", hex: "#1a1c22" },
    { id: "grey", name: "Grey", hex: "#7d8696" },
    { id: "blue", name: "Blue", hex: "#24509e" },
    { id: "red", name: "Red", hex: "#a02c34" },
    { id: "green", name: "Green", hex: "#3d6b45" },
  ],
  shoes: [
    { id: "white", name: "White", hex: "#dfe5ee" },
    { id: "black", name: "Black", hex: "#262a33" },
    { id: "red", name: "Red", hex: "#c8373f" },
    { id: "blue", name: "Blue", hex: "#2f6fd6" },
  ],
  hair: [
    { id: "brown", name: "Dark brown", hex: "#3a2417" },
    { id: "black", name: "Black", hex: "#15120f" },
    { id: "chestnut", name: "Chestnut", hex: "#6b3a1e" },
    { id: "blond", name: "Blond", hex: "#c79a52" },
    { id: "red", name: "Red", hex: "#a3451c" },
    { id: "grey", name: "Grey", hex: "#8d9096" },
  ],
};

/** Fills gaps and replaces unknown values with the defaults, so stored looks are always safe to use. */
export function normalizeLook(look) {
  const known = { shirtOn: look?.shirtOn !== false };
  for (const [part, colors] of Object.entries(LOOK_COLORS)) {
    known[part] = (colors.find((color) => color.id === look?.[part]) || colors[0]).id;
  }
  return known;
}

// Skin this far inside a garment is removed so it can never poke through.
const HIDDEN_SKIN_MARGIN = 0.03;

const { clamp, lerp, smoothstep } = THREE.MathUtils;

const SHIRT_HEM_Y = 0.915;
const SLEEVE_END_X = 0.375;
const NECK_CENTER = new THREE.Vector3(0, 1.578, -0.045);
const NECK_RADIUS = 0.1;
const CHIN_Y = 1.567;
// Just under the shirt hem: a higher waist would only be hidden and could poke through.
const SHORTS_WAIST_Y = 0.965;
const SHIRTLESS_WAIST_Y = 1.05;
const SHORTS_HEM_Y = 0.6;
const SOCK_TOP_Y = 0.19;

// Each "inside" function is positive where the garment covers the body, and
// its value is roughly the distance to the nearest edge of the garment.
function insideShirt(p) {
  return Math.min(
    p.y - SHIRT_HEM_Y,
    CHIN_Y - p.y,
    SLEEVE_END_X - Math.abs(p.x),
    p.distanceTo(NECK_CENTER) - NECK_RADIUS,
  );
}

function insideShorts(p, waistY) {
  return Math.min(waistY - p.y, p.y - SHORTS_HEM_Y);
}

function insideSock(p) {
  return Math.min(SOCK_TOP_Y - p.y, p.y - 0.04);
}

function shirtOffset(p) {
  const sleeve = smoothstep(Math.abs(p.x), 0.22, SLEEVE_END_X);
  const waist = 1 - smoothstep(p.y, SHIRT_HEM_Y, 1.2);
  const collar = smoothstep(p.distanceTo(NECK_CENTER), NECK_RADIUS, NECK_RADIUS + 0.07);
  return (0.006 + 0.008 * sleeve + 0.004 * waist) * lerp(0.3, 1, collar);
}

// Around the hips the shirt also has to clear the shorts underneath it.
function shirtMinGap(p) {
  return lerp(0.016, 0.005, smoothstep(p.y, 0.97, 1.08));
}

function shortsOffset(p) {
  return 0.003 + 0.017 * (1 - smoothstep(p.y, SHORTS_HEM_Y, 0.95));
}

// Lowest point of the hair by direction around the head, in degrees from the
// face (0) to the back of the head (180).
const HAIRLINE = [
  [0, 1.766],
  [30, 1.764],
  [48, 1.75],
  [60, 1.728],
  [70, 1.695],
  [80, 1.695],
  [88, 1.738],
  [108, 1.738],
  [122, 1.69],
  [140, 1.64],
  [180, 1.625],
];
const HEAD_AXIS_Z = -0.012;

function sampleCurve(points, x) {
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return lerp(y0, y1, smoothstep(x, x0, x1));
    }
  }
  return points[points.length - 1][1];
}

function insideHair(p) {
  const degrees = THREE.MathUtils.radToDeg(Math.atan2(Math.abs(p.x), p.z - HEAD_AXIS_Z));
  return p.y - sampleCurve(HAIRLINE, degrees);
}

function hairOffset(p) {
  const top = smoothstep(p.y, 1.735, 1.8);
  const front = smoothstep(p.z, 0.0, 0.08) * top;
  const thickness = 0.007 + 0.017 * top + 0.008 * front;
  // Fine ridges read as combed strands: front to back on top, downwards on the sides.
  const around = Math.atan2(p.x, p.z - HEAD_AXIS_Z);
  const topStrand = Math.sin(p.x * 560 + Math.sin(p.z * 45) * 1.6) + 0.6 * Math.sin(p.x * 310 + p.z * 38);
  const sideStrand = Math.sin(around * 46 + Math.sin(p.y * 90)) * 0.7;
  const strands = lerp(sideStrand * 0.0007, topStrand * 0.0009, top);
  const edge = smoothstep(insideHair(p), 0, 0.022);
  return 0.0015 + (thickness + strands) * edge;
}

/** Reads a skinned geometry into welded points and triangles (UV seams closed). */
function readBody(mesh) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  const byKey = new Map();
  const points = [];
  const remap = [];
  for (let i = 0; i < position.count; i += 1) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i);
    const key = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    if (!byKey.has(key)) {
      const weights = new Map();
      for (let c = 0; c < 4; c += 1) {
        const weight = skinWeight.getComponent(i, c);
        if (weight > 0) weights.set(skinIndex.getComponent(i, c), weight);
      }
      byKey.set(key, points.length);
      points.push({ p, weights });
    }
    remap.push(byKey.get(key));
  }
  const triangles = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [remap[index.getX(i)], remap[index.getX(i + 1)], remap[index.getX(i + 2)]];
    if (new Set(tri).size === 3) triangles.push(tri);
  }
  return { points, triangles };
}

function mixPoints(a, b, t) {
  const weights = new Map();
  for (const [bone, weight] of a.weights) weights.set(bone, weight * (1 - t));
  for (const [bone, weight] of b.weights) weights.set(bone, (weights.get(bone) || 0) + weight * t);
  return { p: a.p.clone().lerp(b.p, t), weights };
}

/** Keeps the part of the surface where `inside` is positive, with a clean cut edge. */
function cutPiece(body, inside) {
  const values = body.points.map((point) => inside(point.p));
  const points = [];
  const kept = new Map();
  const cuts = new Map();
  const keep = (i) => {
    if (!kept.has(i)) {
      kept.set(i, points.length);
      points.push(body.points[i]);
    }
    return kept.get(i);
  };
  const cut = (i, j) => {
    const key = i < j ? `${i},${j}` : `${j},${i}`;
    if (!cuts.has(key)) {
      cuts.set(key, points.length);
      points.push(mixPoints(body.points[i], body.points[j], values[i] / (values[i] - values[j])));
    }
    return cuts.get(key);
  };

  const triangles = [];
  for (const tri of body.triangles) {
    const polygon = [];
    for (let e = 0; e < 3; e += 1) {
      const i = tri[e];
      const j = tri[(e + 1) % 3];
      if (values[i] > 0) polygon.push(keep(i));
      if (values[i] > 0 !== values[j] > 0) polygon.push(cut(i, j));
    }
    for (let k = 2; k < polygon.length; k += 1) triangles.push([polygon[0], polygon[k - 1], polygon[k]]);
  }
  return { points, triangles };
}

/** Splits every triangle in four. */
function subdivide(piece) {
  const points = [...piece.points];
  const middles = new Map();
  const middle = (i, j) => {
    const key = i < j ? `${i},${j}` : `${j},${i}`;
    if (!middles.has(key)) {
      middles.set(key, points.length);
      points.push(mixPoints(points[i], points[j], 0.5));
    }
    return middles.get(key);
  };
  const triangles = [];
  for (const [a, b, c] of piece.triangles) {
    const ab = middle(a, b);
    const bc = middle(b, c);
    const ca = middle(c, a);
    triangles.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  return { points, triangles };
}

/** Edges used by one triangle only, in the direction that triangle runs. */
function findOpenEdges(triangles) {
  const edges = new Map();
  for (const tri of triangles) {
    for (let e = 0; e < 3; e += 1) {
      const i = tri[e];
      const j = tri[(e + 1) % 3];
      const key = i < j ? `${i},${j}` : `${j},${i}`;
      if (edges.has(key)) edges.set(key, null);
      else edges.set(key, [i, j]);
    }
  }
  return [...edges.values()].filter(Boolean);
}

function pointNormals(positions, triangles) {
  const normals = positions.map(() => new THREE.Vector3());
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (const [a, b, c] of triangles) {
    ab.subVectors(positions[b], positions[a]);
    ac.subVectors(positions[c], positions[a]);
    ab.cross(ac);
    normals[a].add(ab);
    normals[b].add(ab);
    normals[c].add(ab);
  }
  for (const normal of normals) normal.normalize();
  return normals;
}

/**
 * Pulls the surface tight like stretched fabric: every round relaxes it, then
 * pushes it back out wherever it came closer to the skin than allowed. Hollows
 * get bridged and bumps stay covered.
 */
function drape(skin, skinNormals, triangles, openEdges, { rounds, minGap }) {
  const neighbours = skin.map(() => new Set());
  for (const [a, b, c] of triangles) {
    neighbours[a].add(b).add(c);
    neighbours[b].add(a).add(c);
    neighbours[c].add(a).add(b);
  }
  // Points on a hem only follow the hem, so it stays straight.
  const hem = new Map();
  for (const [i, j] of openEdges) {
    if (!hem.has(i)) hem.set(i, new Set());
    if (!hem.has(j)) hem.set(j, new Set());
    hem.get(i).add(j);
    hem.get(j).add(i);
  }
  const links = neighbours.map((around, i) => [...(hem.get(i) || around)]);
  const gaps = skin.map((p) => minGap(p));
  const toSkin = new THREE.Vector3();
  let current = skin.map((p) => p.clone());
  let next = skin.map((p) => p.clone());
  for (let round = 0; round < rounds; round += 1) {
    for (let i = 0; i < current.length; i += 1) {
      const point = next[i].set(0, 0, 0);
      for (const n of links[i]) point.add(current[n]);
      point.divideScalar(links[i].length).lerp(current[i], 0.5);
      const gap = toSkin.subVectors(point, skin[i]).dot(skinNormals[i]);
      if (gap < gaps[i]) point.addScaledVector(skinNormals[i], gaps[i] - gap);
    }
    [current, next] = [next, current];
  }
  return current;
}

/** Turns a cut piece of skin into fabric that hangs `offset` metres outside the body. */
function inflate(piece, { offset, rounds, minGap, hemDepth = 0.008 }) {
  const { points, triangles } = piece;
  const openEdges = findOpenEdges(triangles);
  const skin = points.map((point) => point.p);
  const draped = drape(skin, pointNormals(skin, triangles), triangles, openEdges, { rounds, minGap });
  const normals = pointNormals(draped, triangles);

  const outer = draped.map((p, i) => {
    const out = p.addScaledVector(normals[i], offset(skin[i]));
    // Keep the inner sides of the two legs from crossing the midline.
    if (skin[i].x > 0.004) out.x = Math.max(out.x, 0.002);
    if (skin[i].x < -0.004) out.x = Math.min(out.x, -0.002);
    return out;
  });

  // Fold the open edges back towards the body so the fabric has a visible thickness.
  const allPoints = outer.map((p, i) => ({ p, weights: points[i].weights }));
  const allTriangles = [...triangles];
  const folded = new Map();
  const fold = (i) => {
    if (!folded.has(i)) {
      folded.set(i, allPoints.length);
      allPoints.push({ p: outer[i].clone().addScaledVector(normals[i], -hemDepth), weights: points[i].weights });
    }
    return folded.get(i);
  };
  for (const [i, j] of openEdges) allTriangles.push([j, i, fold(i)], [j, fold(i), fold(j)]);
  return { points: allPoints, triangles: allTriangles };
}

function toGeometry({ points, triangles }) {
  const position = new Float32Array(points.length * 3);
  const skinIndex = new Uint16Array(points.length * 4);
  const skinWeight = new Float32Array(points.length * 4);
  points.forEach((point, i) => {
    point.p.toArray(position, i * 3);
    const strongest = [...point.weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = strongest.reduce((sum, [, weight]) => sum + weight, 0);
    strongest.forEach(([bone, weight], c) => {
      skinIndex[i * 4 + c] = bone;
      skinWeight[i * 4 + c] = weight / total;
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(triangles.flat());
  geometry.computeVertexNormals();
  return geometry;
}

function fabric(color, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, side: THREE.DoubleSide });
}

function withShadows(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addSkinned(bodyMesh, name, piece, material) {
  const mesh = withShadows(new THREE.SkinnedMesh(toGeometry(piece), material));
  mesh.name = name;
  mesh.frustumCulled = false;
  bodyMesh.parent.add(mesh);
  mesh.bind(bodyMesh.skeleton, bodyMesh.bindMatrix);
  return mesh;
}

/** The body's triangles without the skin that is fully covered, which could show through the clothes. */
function visibleSkin(geometry, shirtOn) {
  const { position } = geometry.attributes;
  const { index } = geometry;
  const waistY = shirtOn ? SHORTS_WAIST_Y : SHIRTLESS_WAIST_Y;
  const p = new THREE.Vector3();
  const covered = [];
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const depth = Math.max(shirtOn ? insideShirt(p) : 0, insideShorts(p, waistY), SOCK_TOP_Y - p.y);
    covered.push(depth > HIDDEN_SKIN_MARGIN);
  }
  const visible = [];
  for (let i = 0; i < index.count; i += 3) {
    const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!tri.every((vertex) => covered[vertex])) visible.push(...tri);
  }
  return new THREE.BufferAttribute(new Uint16Array(visible), 1);
}

const SHOE = {
  heelZ: -0.158,
  toeZ: 0.152,
  soleTopY: 0.026,
  // Position along the shoe (0 heel, 1 toe) against centre X, half width and height.
  centerX: [[0, 0.119], [0.5, 0.125], [0.75, 0.13], [1, 0.124]],
  halfWidth: [[0, 0.046], [0.35, 0.048], [0.72, 0.062], [1, 0.056]],
  height: [[0, 0.102], [0.38, 0.106], [0.62, 0.078], [0.8, 0.06], [1, 0.05]],
};

function shoeSection(t) {
  const s = Math.abs(t * 2 - 1);
  return {
    z: lerp(SHOE.heelZ, SHOE.toeZ, t),
    x: sampleCurve(SHOE.centerX, t),
    halfWidth: sampleCurve(SHOE.halfWidth, t) * (1 - s ** 3.4) ** (1 / 2.4),
    height: SHOE.soleTopY + (sampleCurve(SHOE.height, t) - SHOE.soleTopY) * (1 - s ** 6) ** (1 / 2.4),
  };
}

function shoeUpperPoint(t, across) {
  const { x, z, halfWidth, height } = shoeSection(t);
  const angle = across * Math.PI;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return new THREE.Vector3(
    x + halfWidth * 0.95 * Math.sign(cos) * Math.abs(cos) ** 0.75,
    SHOE.soleTopY - 0.004 + (height - SHOE.soleTopY + 0.004) * sin ** 0.8,
    z,
  );
}

function gridGeometry(rows, columns, pointAt) {
  const vertices = [];
  const indices = [];
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= columns; c += 1) vertices.push(...pointAt(r / rows, c / columns).toArray());
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const a = r * (columns + 1) + c;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function soleGeometry(bottomY, topY, grow) {
  const outline = [];
  const steps = 40;
  // Cosine spacing puts more points on the rounded heel and toe.
  for (let i = 0; i <= steps; i += 1) {
    const { x, z, halfWidth } = shoeSection((1 - Math.cos((i / steps) * Math.PI)) / 2);
    outline.push([x, z, halfWidth]);
  }
  const shape = new THREE.Shape([
    ...outline.map(([x, z, w]) => new THREE.Vector2(x + w + grow, -z)),
    ...outline.reverse().map(([x, z, w]) => new THREE.Vector2(x - w - grow, -z)),
  ]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: topY - bottomY, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bottomY, 0);
  return geometry;
}

/** A left training shoe in the character's rest position on the floor. */
function createShoe(upperMat) {
  const shoe = new THREE.Group();
  const trimMat = fabric(COLORS.shoeTrim, 0.7);
  const laceMat = fabric(COLORS.lace, 0.8);

  const upper = gridGeometry(48, 24, (along, across) => shoeUpperPoint((1 - Math.cos(along * Math.PI)) / 2, across));
  shoe.add(withShadows(new THREE.Mesh(upper, upperMat)));
  shoe.add(withShadows(new THREE.Mesh(soleGeometry(0.001, 0.02, 0.003), fabric(COLORS.sole, 0.6))));
  shoe.add(withShadows(new THREE.Mesh(soleGeometry(0.02, 0.026, 0.0015), trimMat)));

  const collarPoints = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    const forward = Math.cos(angle);
    collarPoints.push(new THREE.Vector3(0.118 + Math.sin(angle) * 0.04, 0.1 + 0.004 * forward, -0.07 + forward * 0.063));
  }
  const collar = new THREE.CatmullRomCurve3(collarPoints, true);
  shoe.add(withShadows(new THREE.Mesh(new THREE.TubeGeometry(collar, 40, 0.0095, 8, true), laceMat)));

  for (const t of [0.52, 0.58, 0.64, 0.7]) {
    const lace = [0.3, 0.4, 0.5, 0.6, 0.7].map((across) => {
      const p = shoeUpperPoint(t, across);
      p.y += 0.001;
      return p;
    });
    const curve = new THREE.CatmullRomCurve3(lace);
    shoe.add(withShadows(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0032, 6, false), laceMat)));
  }
  return shoe;
}

function mirrored(shoe) {
  const right = shoe.clone();
  right.scale.x = -1;
  return right;
}

/**
 * Dresses the character. Call it once, while the character is still in its rest pose.
 * Returns `setLook`, which can change the colours and the shirt at any time.
 */
export function dressCharacter({ character, bodyMesh, bones }) {
  const body = readBody(bodyMesh);
  const materials = {
    shirt: fabric(0xffffff),
    shorts: fabric(0xffffff),
    shoes: fabric(0xffffff, 0.7),
    hair: fabric(0xffffff, 0.6),
  };

  const cutShorts = (waistY) =>
    inflate(cutPiece(body, (p) => insideShorts(p, waistY)), {
      offset: shortsOffset,
      rounds: 40,
      minGap: () => 0.004,
    });

  const shirt = addSkinned(
    bodyMesh,
    "Shirt",
    inflate(cutPiece(body, insideShirt), { offset: shirtOffset, rounds: 60, minGap: shirtMinGap }),
    materials.shirt,
  );
  const shorts = addSkinned(bodyMesh, "Shorts", cutShorts(SHORTS_WAIST_Y), materials.shorts);
  const shirtlessShorts = addSkinned(bodyMesh, "Shorts_Shirtless", cutShorts(SHIRTLESS_WAIST_Y), materials.shorts);
  addSkinned(
    bodyMesh,
    "Socks",
    inflate(cutPiece(body, insideSock), {
      offset: () => 0.001,
      rounds: 4,
      minGap: () => 0.003,
      hemDepth: 0.004,
    }),
    fabric(COLORS.sock),
  );
  addSkinned(
    bodyMesh,
    "Hair",
    inflate(cutPiece(subdivide(subdivide(cutPiece(body, (p) => insideHair(p) + 0.02))), insideHair), {
      offset: hairOffset,
      rounds: 6,
      minGap: () => 0.001,
      hemDepth: 0.003,
    }),
    materials.hair,
  );

  const leftShoe = createShoe(materials.shoes);
  const rightShoe = mirrored(leftShoe);
  leftShoe.name = "Shoe_L";
  rightShoe.name = "Shoe_R";
  character.add(leftShoe, rightShoe);
  character.updateMatrixWorld(true);
  bones.foot_l.attach(leftShoe);
  bones.foot_r.attach(rightShoe);

  const skinWithShirt = visibleSkin(bodyMesh.geometry, true);
  const skinWithoutShirt = visibleSkin(bodyMesh.geometry, false);

  function setLook(look) {
    const next = normalizeLook(look);
    for (const [part, material] of Object.entries(materials)) {
      material.color.set(LOOK_COLORS[part].find((color) => color.id === next[part]).hex);
    }
    shirt.visible = next.shirtOn;
    shorts.visible = next.shirtOn;
    shirtlessShorts.visible = !next.shirtOn;
    bodyMesh.geometry.setIndex(next.shirtOn ? skinWithShirt : skinWithoutShirt);
  }

  return { setLook };
}
