import * as THREE from 'three';

// Bind-space cross sections, starting inside the jersey collar.
const rings = [
  { y: 1.483, x: .063, z: .056, center: -.006, head: 0 },
  { y: 1.511, x: .055, z: .05, center: -.003, head: .08 },
  { y: 1.548, x: .05, z: .049, center: .002, head: .32 },
  { y: 1.58, x: .046, z: .047, center: .006, head: .67 },
  { y: 1.61, x: .04, z: .036, center: .009, head: .95 },
];
const segments = 24;
// Measure fit in the actual rig bind space: pitch pivots through the skull base.
export const previousNeckFit = { drop: .020, forward: 0, pitch: 0 };
export const anatomicalNeckFit = { drop: .044, forward: .027, pitch: .112 };

export function fittedNeckVertex(ring, angle, fit) {
  const progress = (ring.y - rings[0].y) / (rings.at(-1).y - rings[0].y);
  const front = Math.sin(angle);
  const point = new THREE.Vector3(ring.x * Math.cos(angle), ring.y, ring.center + ring.z * front);
  // Lower cross sections remain behind the collar. Only the upper neck follows the skull correction.
  const pivotY = 1.595, pivotZ = -.008;
  point.sub(new THREE.Vector3(0, pivotY, pivotZ));
  point.applyAxisAngle(new THREE.Vector3(1, 0, 0), fit.pitch * progress);
  point.add(new THREE.Vector3(0, pivotY - progress * fit.drop, pivotZ + progress * fit.forward));
  return point;
}

export function createFictionalNeck(body, color, fit = anatomicalNeckFit) {
  const skeleton = body.skeleton;
  const neck = skeleton.bones.findIndex(bone => bone.name === 'Neck');
  const head = skeleton.bones.findIndex(bone => bone.name === 'Head');
  const geometry = neckGeometry(neck, head, fit);
  const material = new THREE.MeshStandardMaterial({ color, roughness: .78 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton, body.bindMatrix);
  return mesh;
}

function neckGeometry(neck, head, fit) {
  const position = [], indices = [], weights = [], skin = [];
  for (const ring of rings) {
    for (let index = 0; index < segments; index++) {
      const angle = index / segments * 2 * Math.PI;
      position.push(...fittedNeckVertex(ring, angle, fit).toArray());
      skin.push(neck, head, 0, 0);
      weights.push(1 - ring.head, ring.head, 0, 0);
    }
  }
  indexNeck(indices);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function indexNeck(indices) {
  for (let ring = 1; ring < rings.length; ring++) {
    for (let index = 0; index < segments; index++) {
      const a = (ring - 1) * segments + index, b = (ring - 1) * segments + (index + 1) % segments;
      indices.push(a, a + segments, b, b, a + segments, b + segments);
    }
  }
}
