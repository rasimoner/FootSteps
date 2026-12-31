import * as THREE from 'three';
import LEAP_VIEW from '../../../data/match-sim-leap-view.json';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { turnHead } from './scene-gaze.js';

const { degToRad, clamp, lerp } = THREE.MathUtils, { forehead, tries } = LEAP_VIEW, tilt = degToRad(forehead.tiltDegrees);
const neck = { yaw: degToRad(LEAP_VIEW.neck.yawDegrees), up: degToRad(LEAP_VIEW.neck.upDegrees), down: degToRad(LEAP_VIEW.neck.downDegrees) }, twist = degToRad(LEAP_VIEW.twistDegrees), lean = degToRad(LEAP_VIEW.leanDegrees);
const upright = new THREE.Vector3(0, 1, 0), chest = new THREE.Quaternion(), turn = new THREE.Quaternion(), above = new THREE.Quaternion(), looks = new THREE.Vector3(), low = new THREE.Vector3(), axis = new THREE.Vector3();
const TRUNK = ['Spine', 'Spine1'], BENDS = [...TRUNK, 'Neck', 'Head'];

// The middle of his forehead in the world.
export const foreheadOf = ({ bones: { Head } }) => new THREE.Vector3(0, forehead.upMetres, forehead.aheadMetres).applyMatrix4(Head.matrixWorld);

/* Turns his forehead the `way` it is to look and leans his trunk until it is over, or beside, the point `at`: `share` of the way there, and no further
   than a neck and a back go. How high it is then is up to his legs. The body has to be up to date; it is again afterwards. Says where his forehead is. */
export function meetWithForehead(actor, { at, way, share }) {
  const { bones } = actor, posed = BENDS.map(name => bones[name].quaternion.clone()), from = foreheadOf(actor), wanted = { x: lerp(from.x, at.x, share), z: lerp(from.z, at.z, share) };
  let leant = { x: 0, z: 0 };
  for (let count = 0; count < tries; count++) {
    BENDS.forEach((name, index) => bones[name].quaternion.copy(posed[index]));
    refreshTrunk(bones);
    leanBy(bones, leant);
    turnForehead(bones, { way, share });
    leant = leanFurther(actor, { leant, wanted });
  }
  return foreheadOf(actor);
}

const refreshTrunk = ({ Spine }) => Spine.updateMatrixWorld(true);

// As far as his neck goes, and what is left of it from his chest.
export function turnForehead(bones, { way, share }) {
  const { yaw, pitch } = lookFrom(bones, way), rest = clamp(yaw - clamp(yaw, -neck.yaw, neck.yaw), -twist, twist) * share;
  if (rest !== 0) {
    for (const name of TRUNK) bones[name].quaternion.multiply(turn.setFromAxisAngle(upright, rest / TRUNK.length));
    refreshTrunk(bones);
  }
  turnHead({ bones }, { yaw: clamp(yaw - rest, -neck.yaw, neck.yaw), pitch: clamp(pitch + tilt, -neck.up, neck.down), weight: share });
  refreshTrunk(bones);
}

// Where that is, seen from his chest: how far to his left and how far down.
function lookFrom({ Spine2 }, way) {
  looks.copy(way).applyQuaternion(turnOf(Spine2, chest).invert());
  return { yaw: Math.atan2(looks.x, looks.z), pitch: -Math.atan2(looks.y, Math.hypot(looks.x, looks.z)) };
}

// `leant` is how far his head goes over by it for each metre that it is above his hips.
function leanFurther(actor, { leant, wanted }) {
  const reached = foreheadOf(actor), high = reached.y - placeOf(actor.bones.Spine, low).y, x = leant.x + (wanted.x - reached.x) / high, z = leant.z + (wanted.z - reached.z) / high;
  const most = Math.tan(lean), share = Math.min(1, most / (Math.hypot(x, z) || 1));
  return { x: x * share, z: z * share };
}

function leanBy(bones, { x, z }) {
  const angle = Math.atan(Math.hypot(x, z));
  if (angle === 0) return;
  axis.set(z, 0, -x).normalize();
  for (const name of TRUNK) turnInWorld(bones[name], turn.setFromAxisAngle(axis, angle / TRUNK.length));
  refreshTrunk(bones);
}

// The bones are read before any of them is turned: both go round the same axis.
function turnInWorld(bone, by) {
  turnOf(bone.parent, above);
  bone.quaternion.premultiply(above.clone().invert().multiply(by).multiply(above));
  bone.updateMatrixWorld(true);
}
