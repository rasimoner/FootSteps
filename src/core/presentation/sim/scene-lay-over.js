import * as THREE from 'three';
import { applyAction } from '../match3d/newview/actions.js';

const { lerp, smoothstep, degToRad } = THREE.MathUtils;
const ahead = new THREE.Vector3(0, 0, 1), across = new THREE.Vector3(1, 0, 0), standing = new THREE.Vector3(0, 1, 0);

/* A pose of a man who is not upright: the `action` for his limbs, and how far his whole body is over at that moment of it, forwards and to his `side`
   (acrobatic-actions.js). */
export function layOver(bones, { action, tilts, moments, moment, weight, side = 1 }) {
  const [pitch, roll] = tiltAt({ tilts, moments }, moment), { Hips } = bones;
  const over = new THREE.Quaternion().setFromAxisAngle(ahead, -degToRad(roll) * side).multiply(new THREE.Quaternion().setFromAxisAngle(across, degToRad(pitch)));
  Hips.quaternion.slerp(over, weight);
  Hips.position.lerp(standing, weight);
  applyAction(bones, action, moment, weight);
}

function tiltAt({ tilts, moments }, moment) {
  const next = Math.max(1, moments.findIndex(at => moment <= at)), share = smoothstep(moment, moments[next - 1], moments[next]);
  return tilts[next].map((degrees, index) => lerp(tilts[next - 1][index], degrees, share));
}
