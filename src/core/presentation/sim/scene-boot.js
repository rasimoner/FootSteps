import * as THREE from 'three';
import { footClearance } from '../match3d/newview/actions.js';
import FOOTING from '../../../data/match-sim-footing.json';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { hipAboveReach, settleOnFoot, STANDING_TOE } from '../match3d/newview/standing-foot.js';

const { clamp } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0);

/* How a boot stands with its toe at `target`: turned `turn` of the way from where the leg has it to flat on the grass,
   facing `yaw` off the way the body looks, its heel raised by `heelUp`. The ankle follows from that. */
function bootStance(actor, { side, target, yaw = 0, turn = 1, heelUp = 0 }) {
  const foot = actor.bones[`${side}Foot`], drawn = foot.getWorldQuaternion(new THREE.Quaternion());
  const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()).sub(foot.getWorldPosition(new THREE.Vector3())).applyQuaternion(drawn.clone().invert());
  const stood = new THREE.Quaternion().setFromAxisAngle(up, actor.heading - yaw).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));
  const boot = drawn.slerp(stood, turn);
  return { boot, ankle: target.clone().sub(toe.applyQuaternion(boot)) };
}

/* The rig's reach puts a flat boot down where it is asked for, looking where the body looks, so it is asked for the
   spot that brings the ankle to where the boot needs it. The whole leg is then blended towards that by `weight`: a
   reach that has only just begun leaves the leg where it was. */
export function placeBoot(runtime, actor, { weight, ...stance }) {
  if (weight <= 0) return;
  const { side } = stance, leg = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part]), foot = leg.at(-1), free = leg.map(bone => bone.quaternion.clone());
  const { boot, ankle } = bootStance(actor, stance);
  runtime.footIK(actor, side, ankle.add(boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading)), 1);
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(boot));
  leg.forEach((bone, index) => bone.quaternion.copy(free[index].slerp(bone.quaternion, Math.min(1, weight))));
  actor.model.updateMatrixWorld(true);
}

// The leg goes over into the run with its boot clear of the grass, or with all of it on there; it never drags along.
export function raiseBoot(runtime, actor, { side, lowest, weight = 1, ...stance }) {
  const target = worldFromBody(actor, toeFromBody(actor, side));
  if (target.y < lowest) placeBoot(runtime, actor, { side, target: target.setY(lowest), weight, turn: 0, ...stance });
}

// No recorded motion moves the toes, so they stay as they were last put: straight, or flat on the grass under a raised heel.
export const bendToes = (actor, side, heelUp) => actor.bones[`${side}ToeBase`].quaternion.setFromAxisAngle(across, -heelUp);

// How far the heel is up over the toe joint, as an angle.
export const raisedHeel = boot => Math.asin(clamp(-new THREE.Vector3(0, 0, 1).applyQuaternion(boot).y, -1, 1));

// The front of a boot that is low stays off the grass, or flat on it, while its heel comes up over it.
export function layToes(actor, side, clear = 0) {
  const height = new THREE.Vector3().setFromMatrixPosition(actor.bones[`${side}ToeBase`].matrixWorld).y - STANDING_TOE - clear;
  const room = Math.asin(clamp(height / (FOOTING.footing.toeMetres * sizeOf(actor)), 0, 1));
  bendToes(actor, side, Math.max(0, raisedHeel(turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion())) - room));
  actor.bones[`${side}ToeBase`].updateMatrixWorld(true);
}

// Between two poses that both clear the grass, the blended leg can still reach into it.
export function keepOffGrass(runtime, actor, side) {
  const depth = -footClearance(actor.bones, [side]);
  if (depth <= 0) return;
  const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  placeBoot(runtime, actor, { side, target: toe.setY(toe.y + depth), turn: 0, weight: 1 });
}

/* He stands on this foot at `spot`, flat on the grass, while the other one plays. The body comes down onto it first, so
   the other boot has to be placed after it. Says how much of the boot stands there: he may have gone too far past it. */
export function standOnGrass(runtime, actor, { side, spot, weight }) {
  if (weight <= 0) return 0;
  const target = spot.clone().setY(STANDING_TOE), held = settleOnFoot(actor, { side, target, weight });
  placeBoot(runtime, actor, { side, target, weight: held });
  if (held > 0) actor.sceneStandsOn = side;
  return held;
}

// The same for a boot that stands as told, with its heel up or turned.
export const hipAboveStance = (actor, { share, ...stance }) => hipAboveReach(actor, { side: stance.side, ankle: bootStance(actor, stance).ankle, share });

export const hipHeight = actor => actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).add(actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3())).y / 2;
export const toeFromBody = (actor, side) => bodyFromWorld(actor, actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()));
// Where the last picture showed the boot; without one, where the run has it.
export const drawnToe = (actor, seen, side) => seen?.toes[side] ?? toeFromBody(actor, side);
// Measured from the grass he stands on: the body sinks into a strike, or gets up into it, and the boot does not.
const standsOn = actor => actor.model.position.clone().setY(0);
export const bodyFromWorld = (actor, point) => point.clone().sub(standsOn(actor)).applyAxisAngle(up, -actor.heading);
export const worldFromBody = (actor, point) => point.clone().applyAxisAngle(up, actor.heading).add(standsOn(actor));
