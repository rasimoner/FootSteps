import * as THREE from 'three';
import { createFictionalNeck, anatomicalNeckFit } from './fictional-neck-pilot.js';

export async function loadFictionalHead() {
  const response = await fetch(new URL('../../../assets/models/fictional-head-pilot.json', import.meta.url));
  if (!response.ok) throw new Error('Pilot head asset could not be loaded.');
  return response.json();
}

export function attachFictionalHead(actor, asset, fit = anatomicalNeckFit) {
  actor.model.updateMatrixWorld(true);
  const bone = actor.bones.Head;
  const offset = bone.getWorldPosition(new THREE.Vector3()).sub(actor.model.position);
  const group = new THREE.Group();
  group.position.copy(offset).negate();

  group.add(faceMesh(asset));
  for (const eye of asset.eyes) group.add(eyeMesh(eye, asset.iris));
  const alignment = new THREE.Group();
  alignment.position.set(0, -fit.drop, fit.forward);
  alignment.rotation.x = fit.pitch;
  alignment.add(group);
  bone.add(alignment);
  actor.model.add(createFictionalNeck(actor.body, asset.tone, fit));
  return group;
}

function faceMesh(asset) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(asset.p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c, 3));
  geometry.setIndex(asset.i);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, emissive: asset.tone, emissiveIntensity: .13 });
  return new THREE.Mesh(geometry, material);
}

function eyeMesh(eye, iris) {
  const group = new THREE.Group();
  group.position.set(...eye.p);
  group.add(eyePart(eye.r, '#ddd1bf', { z: 0, thickness: .99 }));
  group.add(eyePart(eye.r * .48, iris, { z: eye.r * .9, thickness: .32 }));
  group.add(eyePart(eye.r * .23, '#160e0c', { z: eye.r * 1.027, thickness: .22 }));
  return group;
}

function eyePart(radius, color, { z, thickness }) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: .29 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), material);
  mesh.scale.z = thickness;
  mesh.position.z = z;
  return mesh;
}
