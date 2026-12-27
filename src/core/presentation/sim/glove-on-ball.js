import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { placeOf, refreshBone } from '../match3d/newview/body-matrices.js';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';

const { gloves: settings } = KEEPER_VIEW, BALL_RADIUS = MATCH_SIM_DATA.ball.radius;
const up = new THREE.Vector3(0, 1, 0);

/* A glove whose palm is on the ball, `out` of its middle, the fingers going on the way the arm comes: where its wrist is and how the hand
   is turned. */
export function gloveAt(actor, side, { ball, out }) {
  const size = sizeOf(actor), palm = out.normalize(), way = ball.clone().sub(placeOf(actor.bones[`${side}Arm`], new THREE.Vector3())).normalize();
  const fingers = way.addScaledVector(palm, -way.dot(palm));
  if (fingers.lengthSq() < Number.EPSILON) fingers.copy(up).addScaledVector(palm, -palm.y);
  fingers.normalize();
  const along = side === 'Left' ? fingers.clone() : fingers.clone().negate(), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, palm, along.clone().cross(palm)));
  return { wrist: ball.clone().addScaledVector(palm, BALL_RADIUS + settings.palmMetres * size).addScaledVector(fingers, -settings.alongMetres * size), turn };
}

export function putGlove(runtime, actor, { side, ball, out, weight }) {
  const { wrist, turn } = gloveAt(actor, side, { ball, out }), hand = actor.bones[`${side}Hand`];
  runtime.handIK(actor, side, wrist, weight);
  hand.quaternion.slerp(turnOf(hand.parent, new THREE.Quaternion()).invert().multiply(turn), weight);
  refreshBone(hand);
}

// The middle of the ball that a glove holds.
export function ballInGlove({ bones, model }, side) {
  const hand = bones[`${side}Hand`], size = model.scale.y;
  return placeOf(hand, new THREE.Vector3()).add(new THREE.Vector3((side === 'Left' ? 1 : -1) * settings.alongMetres * size, -(BALL_RADIUS + settings.palmMetres * size), 0).applyQuaternion(turnOf(hand, new THREE.Quaternion())));
}

// The middle of the ball that both of them hold.
export const ballInGloves = actor => ballInGlove(actor, 'Left').lerp(ballInGlove(actor, 'Right'), 0.5);
