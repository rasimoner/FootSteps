// Where the boots are in a kept picture. Between two of them the bones alone would put a boot that stands on the grass a
// little beside or below its spot, so the leg is made to reach the place in between.
import * as THREE from 'three';
import { moveToe } from './leg-reach.js';
import { STANDING_TOE } from './standing-foot.js';

const SIDES = ['Left', 'Right'], NEAR_THE_GRASS = 0.01, toe = new THREE.Vector3(), before = new THREE.Vector3(), after = new THREE.Vector3();

export const BOOT_VALUES = SIDES.length * 3;

export function writeBoots(actor, data, offset) {
  SIDES.forEach((side, index) => actor.bones[`${side}ToeBase`].getWorldPosition(toe).toArray(data, offset + index * 3));
}

// `from` and `to` are where the boots of the two pictures begin in `data`, `share` is how far it is from one to the other.
export function placeBoots(actor, data, { from, to, share }) {
  if (from === to || share === 0) return;
  actor.model.updateMatrixWorld(true);
  SIDES.forEach((side, index) => {
    before.fromArray(data, from + index * 3); after.fromArray(data, to + index * 3);
    moveToe(actor, side, bootBetween(share));
  });
}

// A boot that leaves the grass gets off it before it goes anywhere, and one that lands is over its spot first.
function bootBetween(share) {
  const leaves = stands(before), lands = stands(after), early = 1 - (1 - share) ** 2, late = share ** 2;
  if (leaves === lands) return toe.lerpVectors(before, after, share);
  toe.lerpVectors(before, after, leaves ? late : early);
  return toe.setY(THREE.MathUtils.lerp(before.y, after.y, leaves ? early : late));
}

const stands = ({ y }) => y < STANDING_TOE + NEAR_THE_GRASS;
