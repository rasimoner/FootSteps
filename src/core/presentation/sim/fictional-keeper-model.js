import * as THREE from 'three';
import { distantFaceGeometry } from './portrait-distance-geometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { faceGeometry, alignedEyes, attachSkinnedSurface } from './santra-face-fit.js';
import { createPortraitSkinMaterial } from './portrait-skin-light.js';

// Keeper contact and glove geometry remain on the original full animation skeleton.
export function dressFictionalKeeper(actor, asset, fit) {
  const profile = keeperCollar(fit.neckProfile);
  const face = faceGeometry(asset, { ...fit, neckProfile: profile, forward: 0 });
  const eyes = alignedEyes(asset, fit.proportions, 0);
  const farFace = distantFaceGeometry(face);
  const nearPortrait = mergeGeometries([face, ...eyes]);
  const farEyes = alignedEyes({ ...asset, distant:true }, fit.proportions, 0);
  const farPortrait = mergeGeometries([farFace, ...farEyes]);
  [face, farFace, ...eyes, ...farEyes].forEach(part => part.dispose());
  for (const geometry of [nearPortrait,farPortrait]) bindKeeperPortrait(geometry, actor.body.skeleton);
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 16 });
  actor.body.material.addEventListener('dispose', () => material.dispose());
  const portrait = createPortraitSkinMaterial(material);
  const surface = attachSkinnedSurface(actor.body, farPortrait, portrait);
  actor.body.userData.ownedPortraitGeometries = [nearPortrait,farPortrait];
  actor.body.userData.portraitDetail = { distant:actor.body.geometry, detail:actor.body.geometry, surface, nearPortrait, farPortrait };
}

function bindKeeperPortrait(geometry,skeleton) {
  const boneNames = ['Hips','Spine2','Head'];
  boneNames[13] = 'Neck';
  const indices = geometry.attributes.skinIndex;
  const map = boneNames.map(name => skeleton.bones.findIndex(bone => bone.name === name));
  for (let index = 0; index < indices.count; index++) {
    indices.setXYZW(index, map[indices.getX(index)], map[indices.getY(index)], map[indices.getZ(index)], map[indices.getW(index)]);
  }

}

function keeperCollar(profile) {
  const rings = profile.rings.map((ring,index) => {
    const blend = index / (profile.rings.length - 1);
    return {...ring, width: THREE.MathUtils.lerp(ring.width,.067,blend),
      depth: THREE.MathUtils.lerp(ring.depth,.061,blend), y: ring.y + .012 * blend};
  });
  return {...profile,rings};
}
