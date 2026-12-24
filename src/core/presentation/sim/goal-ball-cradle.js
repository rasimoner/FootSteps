import { MathUtils, Quaternion, Vector3 } from 'three';
import RIG from '../santra/rig.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const pose = SIM_VIEW_DATA.goalCelebration.retrieve;
const up = new Vector3(0, 1, 0);

export function cradleGoalBall(actor, resting, cue) {
  const forward = new Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const right = new Vector3(-Math.cos(actor.heading), 0, Math.sin(actor.heading));
  const carry = carryInFrontOfTorso(actor, forward);
  const centre = resting.clone().lerp(carry, cue.weight);
  const grip = { centre, forward, right, strength: cue.reach ?? 1 };
  for (const side of ['Left', 'Right']) supportBall(actor, side, grip);
  return centre;
}

function carryInFrontOfTorso(actor, forward) {
  const hips = actor.bones.Hips.getWorldPosition(new Vector3());
  const chest = actor.bones.Spine2.getWorldPosition(new Vector3());
  // Keep the height at the waist, but follow the shirt as the runner leans forward.
  const lean = Math.max(0, chest.sub(hips).dot(forward));
  return hips.addScaledVector(forward, pose.carryForward + lean).addScaledVector(up, pose.carryRise);
}

function supportBall(actor, side, { centre, forward, right, strength }) {
  const direction = side === 'Right' ? 1 : -1;
  const outer = right.clone().multiplyScalar(direction);
  const target = wristTarget({ centre, forward, outer });
  const bones = ['Arm', 'ForeArm', 'Hand'].map(name => actor.bones[side + name]);
  const tip = bones[2].position;
  aimSupportArm(bones, { target, tip, outer, strength });
  const fingers = new Vector3(-direction, 0, 0);
  const towardsBall = forward.clone().addScaledVector(outer, -pose.fingerIn).addScaledVector(up, pose.fingerUp);
  turnBoneTowards(bones[2], fingers, towardsBall);
}

function wristTarget({ centre, forward, outer }) {
  return centre.clone().addScaledVector(outer, pose.wristSide)
    .addScaledVector(up, -pose.wristDrop).addScaledVector(forward, -pose.wristBack);
}

export function alignRenderedGoalPalms(actor, centre, weight) {
  if (!actor.syncBody || weight <= 0) return;
  actor.model.updateMatrixWorld(true);
  const bones = actor.body.skeleton.bones;
  const forward = new Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const right = new Vector3(-Math.cos(actor.heading), 0, Math.sin(actor.heading));
  const tip = new Vector3(0, -pose.renderedPalmMetres, 0);
  for (const { s, upper, lower } of RIG.arms) {
    const outer = right.clone().multiplyScalar(-s);
    const target = wristTarget({ centre, forward, outer }).addScaledVector(forward, pose.wristBack);
    aimSupportArm([bones[upper], bones[lower]], { target, tip, outer, strength: weight });
  }
}

export function aimRenderedRightPalm(actor, target, weight) {
  if (!actor.syncBody) return;
  const { upper, lower } = RIG.arms[1];
  const bones = actor.body.skeleton.bones;
  const tip = new Vector3(0, -pose.renderedPalmMetres, 0);
  const outer = new Vector3(-Math.cos(actor.heading), 0, Math.sin(actor.heading));
  aimSupportArm([bones[upper], bones[lower]], { target, tip, outer, strength: weight });
}

function aimSupportArm([arm, forearm], { target, tip, outer, strength }) {
  const shoulder = arm.getWorldPosition(new Vector3()), reach = forearm.localToWorld(tip.clone());
  const delta = reach.clone().lerp(target, strength).sub(shoulder);
  const elbow = forearm.getWorldPosition(new Vector3()), upper = shoulder.distanceTo(elbow), lower = elbow.distanceTo(reach);
  const distance = MathUtils.clamp(delta.length(), pose.armMargin, upper + lower - pose.armMargin);
  const axis = delta.normalize();
  const pole = outer.clone().addScaledVector(up, -pose.elbowDown);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const bend = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const bent = shoulder.clone().addScaledVector(axis, along).addScaledVector(pole, bend);
  turnBoneTowards(arm, forearm.position, bent.clone().sub(shoulder));
  turnBoneTowards(forearm, tip, shoulder.clone().addScaledVector(axis, distance).sub(bent));
}

function turnBoneTowards(bone, localAxis, direction) {
  const world = bone.getWorldQuaternion(new Quaternion());
  const from = localAxis.clone().normalize().applyQuaternion(world);
  const turn = new Quaternion().setFromUnitVectors(from, direction.normalize());
  const parent = bone.parent.getWorldQuaternion(new Quaternion()).invert();
  bone.quaternion.copy(parent.multiply(world.premultiply(turn)));
  bone.updateWorldMatrix(false, true);
}
