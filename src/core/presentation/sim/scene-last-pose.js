import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { moveToe } from '../match3d/newview/leg-reach.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';

const { footing: settings } = FOOTING, { smoothstep, lerp } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0), heading = new THREE.Quaternion();
const SIDES = ['Left', 'Right'], LEG_BONES = SIDES.flatMap(side => ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(part => side + part));

// How the picture has his whole body, whoever did that. The next picture may have to go on from there.
export function rememberPose(actor) {
  const { bones, model } = actor, last = actor.sceneLastPose ??= { turns: new Map(Object.keys(bones).map(name => [name, new THREE.Quaternion()])), hips: new THREE.Vector3(), tilt: new THREE.Quaternion(), height: 0 };
  for (const [name, turn] of last.turns) turn.copy(bones[name].quaternion);
  last.hips.copy(bones.Hips.position);
  last.height = model.position.y;
  last.tilt.copy(model.quaternion).premultiply(turnedBack(actor));
}

/* A slide or a fall begins from the way he stood or ran, and takes a moment to throw him down. A dive and an overhead
   kick time their own bodies; only his legs go over to those. */
export function leaveLastPose(actor, seconds) {
  const legsOnly = !!(actor.sceneDiving || actor.sceneBicycle || actor.sceneAcrobatics);
  if (!actor.sceneLeaving) { actor.sceneLeaving = { age: 0, from: actor.sceneLastPose }; actor.sceneLastPose = null; }
  const { from } = actor.sceneLeaving, age = actor.sceneLeaving.age += seconds, left = 1 - smoothstep(age, 0, legsOnly ? settings.leaveSeconds : settings.fallSeconds);
  if (!from || left <= 0) return;
  if (legsOnly) for (const name of LEG_BONES) actor.bones[name].quaternion.slerp(from.turns.get(name), left);
  else blendBody(actor, from, left);
  actor.model.updateMatrixWorld(true);
}

function blendBody(actor, { turns, hips, tilt, height }, left) {
  const { bones, model } = actor;
  for (const [name, turn] of turns) bones[name].quaternion.slerp(turn, left);
  bones.Hips.position.lerp(hips, left);
  model.quaternion.premultiply(turnedBack(actor)).slerp(tilt, left).premultiply(heading.setFromAxisAngle(up, actor.heading));
  model.position.y = lerp(model.position.y, height, left);
  model.updateMatrixWorld(true);
  for (const side of SIDES) drawUpLeg(actor, side);
}

// Halfway between standing and lying the legs would reach into the grass: the knee gives.
function drawUpLeg(actor, side) {
  const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  if (toe.y < STANDING_TOE) moveToe(actor, side, toe.setY(STANDING_TOE));
}

const turnedBack = actor => heading.setFromAxisAngle(up, -actor.heading);
