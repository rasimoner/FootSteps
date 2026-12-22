import * as THREE from 'three';

export async function loadReferenceHead() {
  const response = await fetch(new URL('../../../assets/models/fictional-head-reference.json', import.meta.url));
  if (!response.ok) throw new Error('Pilot head asset could not be loaded.');
  return response.json();
}

export function attachReferenceHead(actor, asset) {
  actor.model.updateMatrixWorld(true);
  const bone = actor.bones.Head;
  const offset = bone.getWorldPosition(new THREE.Vector3()).sub(actor.model.position);
  const group = new THREE.Group();
  group.position.copy(offset).negate();
  group.add(faceMesh(asset));
  for (const eye of asset.eyes) group.add(eyeMesh(eye, asset.iris));
  bone.add(group);
  return group;
}

function faceMesh(asset) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(asset.p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c, 3));
  geometry.setIndex(asset.i);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
  return new THREE.Mesh(geometry, material);
}

function eyeMesh(eye, iris) {
  const group = new THREE.Group();
  group.position.set(...eye.p);
  group.add(eyePart(eye.r, '#c9b9a9', { z: 0, thickness: 1 }));
  group.add(eyePart(eye.r * .46, iris, { z: eye.r * .88, thickness: .42 }));
  group.add(eyePart(eye.r * .24, '#1d0e0d', { z: eye.r * 1.04, thickness: .27 }));
  return group;
}

function eyePart(radius, color, { z, thickness }) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: .38 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), material);
  mesh.scale.z = thickness;
  mesh.position.z = z;
  return mesh;
}
