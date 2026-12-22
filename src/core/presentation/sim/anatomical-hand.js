import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const resolution = 38;
const gridCenter = [0, .080, .010];
const gridHalf = [.065, .133, .072];
const digits = [
  { z: -.031, length: .062, radius: .0080, spread: -.005 },
  { z: -.010, length: .080, radius: .0090, spread: -.002 },
  { z: .012, length: .087, radius: .0093, spread: .001 },
  { z: .034, length: .078, radius: .0090, spread: .005 },
];

const length = Math.hypot;
function ellipsoid([x, y, z], center, radii) {
  const d = [x - center[0], y - center[1], z - center[2]];
  const k = length(...d.map((n, i) => n / radii[i]));
  const scale = length(...d.map((n, i) => n / (radii[i] ** 2)));
  return scale < 1e-6 ? -Math.min(...radii) : k * (k - 1) / scale;
}

function capsule(point, { a, b, radius, tip = radius }) {
  const delta = b.map((v, i) => v - a[i]), offset = point.map((v, i) => v - a[i]);
  const dot = offset.reduce((sum, v, i) => sum + v * delta[i], 0);
  const t = THREE.MathUtils.clamp(dot / delta.reduce((sum, v) => sum + v * v, 0), 0, 1);
  return length(...offset.map((v, i) => v - t * delta[i])) - THREE.MathUtils.lerp(radius, tip, t);
}

function softUnion(a, b, blend) {
  const h = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.min(a, b) - h * h * blend * .25;
}

function fingerDistance(point, digit) {
  const base = [0, .078, digit.z], joint = [-.006, .078 + digit.length * .55, digit.z + digit.spread * .55];
  const tip = [-.020, .078 + digit.length, digit.z + digit.spread];
  return softUnion(capsule(point, { a: base, b: joint, radius: digit.radius, tip: digit.radius * .91 }),
    capsule(point, { a: joint, b: tip, radius: digit.radius * .91, tip: digit.radius * .72 }), .004);
}

function handDistance(point) {
  let distance = softUnion(ellipsoid(point, [0, .039, .002], [.026, .053, .044]),
    ellipsoid(point, [0, -.003, .0], [.029, .031, .033]), .012);
  for (const digit of digits) distance = softUnion(distance, fingerDistance(point, digit), .0045);
  const thumb = softUnion(capsule(point, { a: [-.003, .035, .030], b: [-.012, .067, .052], radius: .013, tip: .011 }),
    capsule(point, { a: [-.012, .067, .052], b: [-.029, .091, .047], radius: .011, tip: .008 }), .005);
  return softUnion(distance, thumb, .009);
}

function sampleField(cubes) {
  for (let z = 0; z < resolution; z++) for (let y = 0; y < resolution; y++) for (let x = 0; x < resolution; x++) {
    const point = [x,y,z].map((n, i) => gridCenter[i] + (2 * n / resolution - 1) * gridHalf[i]);
    cubes.field[x + y * resolution + z * resolution ** 2] = -handDistance(point);
  }
}

let handSurface;
function createHandSurface() {
  if (handSurface) return handSurface;
  const material = new THREE.MeshBasicMaterial();
  const cubes = new MarchingCubes(resolution, material, false, false, 30000);
  cubes.isolation = 0;
  sampleField(cubes);
  cubes.update();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(cubes.positionArray.slice(0,cubes.count * 3), 3));
  handSurface = mergeVertices(geometry, .00001);
  cubes.geometry.dispose(); material.dispose(); geometry.dispose();
  return handSurface;
}

export function anatomicalHand({ side, tone, bone }) {
  const geometry = createHandSurface().clone(), positions = geometry.attributes.position;
  const color = new THREE.Color(tone).multiplyScalar(.94);
  const colors = [], uv = [], skin = [], weights = [];
  for (let i = 0; i < positions.count; i++) {
    const x = gridCenter[0] + positions.getX(i) * gridHalf[0];
    const y = gridCenter[1] + positions.getY(i) * gridHalf[1];
    const z = gridCenter[2] + positions.getZ(i) * gridHalf[2];
    positions.setXYZ(i, side * (.214 + x), .865 - y, z);
    colors.push(...color.toArray()); uv.push(.009,.015); skin.push(bone,0,0,0); weights.push(1,0,0,0);
  }
  // Reflecting the downward coordinate reverses the winding for the positive-X hand.
  if (side === 1) reverseWinding(geometry.index.array);
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return geometry;
}

function reverseWinding(indices) {
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
}
