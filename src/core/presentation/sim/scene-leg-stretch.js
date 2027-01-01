import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { legOf } from '../match3d/newview/leg-reach.js';

const { footing: settings } = FOOTING, up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0);

// From where to where a leg has to go for that boot, and how long it is.
export function stretchOf(actor, side, { toe, facing, heelUp, boot = standingBoot(facing, heelUp) }) {
  const { upper, sole, bones } = legOf(actor, side);
  return { hip: placeOf(upper, new THREE.Vector3()), ankle: sole.clone().applyQuaternion(boot).negate().add(toe), leg: settings.legShare * (bones.upper + bones.lower) };
}

export const standingBoot = (facing, heelUp) => new THREE.Quaternion().setFromAxisAngle(up, facing).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));

/* Where a boot in the air goes so that its leg does not snap straight: the nearer the leg gets to full stretch, the less it
   still gives, and the boot is as high as it was wanted but nearer to him. */
export function withinStride(actor, side, { toe, boot }) {
  const { hip, ankle, leg } = stretchOf(actor, side, { toe, boot }), way = ankle.sub(hip), length = way.length(), gives = leg * settings.easyStretch;
  if (length <= leg - gives) return toe;
  const reached = leg - gives * Math.exp((leg - gives - length) / gives), high = Math.max(-reached, way.y), flat = Math.hypot(way.x, way.z), near = flat > 0 ? Math.sqrt(Math.max(0, reached ** 2 - high ** 2)) / flat : 1;
  return new THREE.Vector3(way.x * (near - 1), high - way.y, way.z * (near - 1)).add(toe);
}
