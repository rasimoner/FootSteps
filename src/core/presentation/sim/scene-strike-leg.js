import * as THREE from 'three';
import { footClearance } from '../match3d/newview/actions.js';
import { boneOffset } from '../match3d/newview/rig.js';

const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0);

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

// No recorded motion moves the toes, so they stay as they were last put: straight, or flat on the grass under a raised heel.
export const bendToes = (actor, side, heelUp) => actor.bones[`${side}ToeBase`].quaternion.setFromAxisAngle(across, -heelUp);

// Between two poses that both clear the grass, the blended leg can still reach into it.
export function keepOffGrass(runtime, actor, side) {
  const depth = -footClearance(actor.bones, [side]);
  if (depth <= 0) return;
  const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  placeBoot(runtime, actor, { side, target: toe.setY(toe.y + depth), turn: 0, weight: 1 });
}

/* How far the hip is above the height from which the leg still reaches a boot that stands like that. A leg that is
   to stay bent reaches with a `share` of its length. */
export function hipAboveReach(actor, { share = 1, ...stance }) {
  const [hip, knee, foot] = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[stance.side + part].getWorldPosition(new THREE.Vector3()));
  const leg = share * (hip.distanceTo(knee) + knee.distanceTo(foot)), { ankle } = bootStance(actor, stance);
  return hip.y - ankle.y - Math.sqrt(Math.max(0, leg ** 2 - (ankle.x - hip.x) ** 2 - (ankle.z - hip.z) ** 2));
}

export const toeFromBody = (actor, side) => bodyFromWorld(actor, actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()));
// Where the last picture showed the boot; without one, where the run has it.
export const drawnToe = (actor, seen, side) => seen?.toes[side] ?? toeFromBody(actor, side);
// Measured from the grass he stands on: the body sinks into a strike, or gets up into it, and the boot does not.
const standsOn = actor => actor.model.position.clone().setY(0);
export const bodyFromWorld = (actor, point) => point.clone().sub(standsOn(actor)).applyAxisAngle(up, -actor.heading);
export const worldFromBody = (actor, point) => point.clone().applyAxisAngle(up, actor.heading).add(standsOn(actor));
