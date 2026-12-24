import * as THREE from 'three';

export function layBroadcastGrass(scene, image, full = true) {
  const turf = new THREE.Texture(image);
  turf.colorSpace = THREE.SRGBColorSpace;
  turf.needsUpdate = true;
  turf.anisotropy = 8;
  if (full) {
    turf.offset.x = 19 / 80;
    turf.repeat.x = 61 / 80;
  }
  const surface = new THREE.MeshBasicMaterial({ map: turf, side: THREE.DoubleSide });
  surface.userData.outlineParameters = { visible:false };
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(full ? 61 : 80, 80), surface);
  scene.add(grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.x = full ? 30.5 : 21;
  if (!full) return [grass];
  const opposite = grass.clone();
  opposite.position.x *= -1;
  opposite.scale.x = -1;
  scene.add(opposite);
  return [grass, opposite];
}
