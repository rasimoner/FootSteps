import * as THREE from 'three';
import GAZE from '../../../data/match-sim-gaze.json';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { isShownByClock } from './scene-action-entry.js';
import { isOffHisFeet } from './scene-off-feet.js';

const { clamp, degToRad } = THREE.MathUtils, { abs, min, max, sign, hypot, atan2 } = Math;
const neck = { yaw: degToRad(GAZE.neck.yawDegrees), up: degToRad(GAZE.neck.upDegrees), down: degToRad(GAZE.neck.downDegrees) }, eyes = degToRad(GAZE.eyesDegrees);
const trunkLimits = { from: degToRad(GAZE.trunk.fromDegrees), most: degToRad(GAZE.trunk.maximumDegrees) }, pace = degToRad(GAZE.pace.degreesPerSecond);
const behindFrom = degToRad(GAZE.behind.fromDegrees), farthest = neck.yaw + trunkLimits.most + eyes, TRUNK = ['Spine', 'Spine1'];
const upright = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), chest = new THREE.Quaternion(), asPosed = new THREE.Quaternion(), wanted = new THREE.Quaternion(), turn = new THREE.Quaternion(), looks = new THREE.Euler();

/* Everybody follows the ball with his head, and helps with his chest when it is far to the side; what is left of the way his eyes do.
   Neither goes further than a man's does, nor faster. Whoever has the ball, or does something with his whole body, looks as that has
   him look. The body has to be up to date; from the chest upwards it no longer is afterwards. */
export function poseGaze(actor, { sample, frame, seconds }) {
  const ball = wayToBall(actor, frame.ball), gaze = followBall(actor, { ball, weight: attention(actor, { sample, frame, yaw: ball.yaw }), seconds });
  if (gaze.weight === 0) return;
  const trunk = isOffHisFeet(actor) ? 0 : trunkShare(gaze.yaw) * gaze.weight;
  for (const name of TRUNK) actor.bones[name].quaternion.multiply(turn.setFromAxisAngle(upright, trunk / TRUNK.length));
  turnHead(actor, { ...withinNeck({ yaw: gaze.yaw - trunk, pitch: gaze.pitch }), weight: gaze.weight });
}

// Where the ball is, seen from his chest: how far to his left and how far down.
function wayToBall({ bones }, { position }) {
  placeOf(bones.Head, way).sub(position).negate().applyQuaternion(turnOf(bones.Spine2, chest).invert());
  return { yaw: atan2(way.x, way.z), pitch: -atan2(way.y, hypot(way.x, way.z)) };
}

// How much of it he does: all, but nothing with the ball at his feet, in a recorded move or with a goal to cheer.
function attention(actor, { sample, frame, yaw }) {
  if (actor.sceneAcrobatics) return 0;
  if (actor.sceneLeap) return actor.sceneLeap.share > 0 ? 0 : 1;
  return hasTheBall(sample, frame) || isActing(actor, { sample, frame }) || isLookingAhead(actor, { yaw, time: frame.physicsTime }) ? 0 : 1;
}

const hasTheBall = ({ id }, { ball }) => ball.ownerId === id || ball.heldBy === id;

const isActing = (actor, { sample, frame }) => sample.celebration || frame.goalScene || actor.act || actor.motion || isShownByClock(actor) || isOffHisFeet(actor) && !actor.sceneDiving;

// A man who runs away from the ball looks over his shoulder for it, and where he is going in between.
function isLookingAhead({ vel, idleT = 0 }, { yaw, time }) {
  const { runningSpeed, periodSeconds, looksShare } = GAZE.behind;
  return abs(yaw) > behindFrom && vel.length() > runningSpeed && (time + idleT) / periodSeconds % 1 > looksShare;
}

// A ball behind his back stays over the shoulder he has looked over.
function followBall(actor, { ball, weight, seconds }) {
  const last = actor.sceneGaze;
  if (!last) return actor.sceneGaze = { ...ball, weight };
  const side = abs(ball.yaw) > behindFrom && last.yaw !== 0 ? sign(last.yaw) : sign(ball.yaw), yaw = side * min(abs(ball.yaw), farthest);
  return actor.sceneGaze = { yaw: followed(last.yaw, yaw, seconds), pitch: followed(last.pitch, ball.pitch, seconds), weight: last.weight + clamp(weight - last.weight, -GAZE.pace.weightPerSecond * seconds, GAZE.pace.weightPerSecond * seconds) };
}

const followed = (from, to, seconds) => from + clamp((to - from) * min(1, GAZE.pace.sharePerSecond * seconds), -pace * seconds, pace * seconds);

const trunkShare = yaw => sign(yaw) * min(trunkLimits.most, max(0, abs(yaw) - trunkLimits.from) * GAZE.trunk.share);

// A head that is turned all the way to the side cannot be bent as far down or up as well.
function withinNeck({ yaw, pitch }) {
  const aside = max(0, abs(yaw) - eyes), stretch = max(1, hypot(aside / neck.yaw, pitch / (pitch < 0 ? neck.up : neck.down)));
  return { yaw: sign(yaw) * aside / stretch, pitch: pitch / stretch };
}

// The neck takes its part of the turn and the head the rest.
export function turnHead({ bones: { Neck, Head } }, { yaw, pitch, weight }) {
  asPosed.copy(Neck.quaternion).multiply(Head.quaternion).slerp(wanted.setFromEuler(looks.set(pitch, yaw, 0, 'YXZ')), weight);
  Neck.quaternion.slerp(asPosed, GAZE.neck.share);
  Head.quaternion.copy(Neck.quaternion).invert().multiply(asPosed);
}
