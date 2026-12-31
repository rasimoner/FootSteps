import * as THREE from 'three';
import KEEPER_ANIMATION_DATA from '../../../data/match-sim-keeper-animation.json';
import SAVES from '../../../data/match-sim-keeper-saves.json';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { bodyAtSave, fallsWith } from '../../sim/keeper-save-technique.js';
import { ACTIONS, applyAction, footClearance } from '../match3d/newview/actions.js';
import { placeOf, refreshBody } from '../match3d/newview/body-matrices.js';
import { kneeWay, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { applyKeeperAngles, blendKeeperPoses, mirrorKeeperPose, sampleKeeperClip } from './keeper-rig-pose.js';
import { eased, progressOf, shownAttempts } from './keeper-save-timing.js';
import { ballMetBy, reachMissing } from './keeper-gloves.js';
import { leaveGrass, planTakeOff } from './keeper-take-off.js';

const { contact, fall, rise, push, jump } = KEEPER_VIEW, { clamp, lerp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), REACH_PASSES = 2, BEARS_HIM = Object.keys(KEEPER_ANIMATION_DATA.clearance).filter(name => !/Arm|Hand/.test(name));

/* Has the keeper go for the ball, get to it at the very moment it is there, come down and get up again, wherever the motor has it pass
   him. The motor says all of that beforehand; here it is only shown. What he does with his gloves comes once he has his feet. */
export function poseKeeperSave(actor, { sample, frame: { physicsTime: time } }) {
  const attempts = shownAttempts(sample, time), standing = bodyOf(actor);
  Object.assign(actor, { sceneSaves: attempts, sceneDiving: false });
  if (!attempts.length) return;
  const body = attempts.reduce((before, attempt) => bodyDuring(actor, attempt, { before, standing, time }), standing), { goes } = progressOf(attempts.at(-1), time);
  leaveGrass(actor, body, goes);
  planTakeOff(actor, body, goes);
  layBody(actor, body);
  if (body.liesOnGrass) keepOffGrass(actor);
  actor.sceneDiving = body.isOffFeet;
}

// The way he is in now: where his hips are in the world and how they are turned, and how everything else hangs on them.
function bodyOf(actor) {
  const limbs = Object.fromEntries(Object.entries(actor.bones).map(([name, { quaternion, position }]) => [name, { quaternion: quaternion.clone(), position: position.clone() }]));
  return { limbs, hips: placeOf(actor.bones.Hips, new THREE.Vector3()), turn: turnOf(actor.bones.Hips, new THREE.Quaternion()), isOffFeet: false, liesOnGrass: false };
}

function layBody(actor, { limbs, hips, turn }) {
  const { bones, model } = actor;
  for (const [name, { quaternion }] of Object.entries(limbs)) bones[name].quaternion.copy(quaternion);
  const frame = turnOf(model, new THREE.Quaternion()).invert();
  bones.Hips.quaternion.copy(frame.clone().multiply(turn));
  bones.Hips.position.copy(hips).sub(model.position).applyQuaternion(frame).divideScalar(sizeOf(actor));
  refreshBody(actor);
}

// What of him lies on the grass bears him; an arm gives way, and a leg bends.
function keepOffGrass(actor) {
  const size = sizeOf(actor), place = new THREE.Vector3(), lowest = Math.min(...BEARS_HIM.map(name => placeOf(actor.bones[name], place).y - KEEPER_ANIMATION_DATA.clearance[name] * size));
  if (lowest < fall.groundClearance) {
    actor.bones.Hips.position.y += (fall.groundClearance - lowest) / size;
    refreshBody(actor);
  }
  for (const side of ['Left', 'Right']) keepBootOffGrass(actor, side);
}

function keepBootOffGrass(actor, side) {
  const { bones } = actor, missing = fall.groundClearance - footClearance(bones, [side]);
  if (missing <= 0) return;
  const toe = placeOf(bones[`${side}ToeBase`], new THREE.Vector3());
  toe.y += missing;
  reachWithLeg(actor, side, { toe, boot: turnOf(bones[`${side}Foot`], new THREE.Quaternion()), poleWant: kneeWay(actor, side) });
}

function between(from, to, share) {
  return { limbs: blendKeeperPoses(from.limbs, to.limbs, share), hips: from.hips.clone().lerp(to.hips, share), turn: from.turn.clone().slerp(to.turn, share), isOffFeet: to.isOffFeet, liesOnGrass: to.liesOnGrass };
}

function bodyDuring(actor, attempt, { before, standing, time }) {
  const { goes, falls, rises } = progressOf(attempt, time), falling = attempt.landing && fallsWith(attempt.technique);
  if (attempt.fromGround && !falling) return reachingFromGround(actor, attempt, { before, share: goes < 1 ? goes : 1 - eased(rises) });
  const met = attempt.fromGround ? withHandsAtBall(actor, attempt, before) : bodyAtBall(actor, attempt, standing);
  if (goes < 1) return goingFor(before, met, goes);
  if (!falling) return backOnHisFeet(met, standing, rises);
  if (rises === 0) return comingDown(met, lyingBody(attempt, met), falls);
  return gettingUp(actor, { attempt, lying: lyingBody(attempt, met), standing, rises });
}

// There is no time to get to his feet first: from where he lies he throws himself as far towards the ball as his arms leave him to go.
function reachingFromGround(actor, attempt, { before, share }) {
  return { ...before, hips: before.hips.clone().lerp(withHandsAtBall(actor, attempt, before).hips, share) };
}

// He goes down a little to push himself off.
function goingFor(before, met, goes) {
  const body = between(before, met, goes);
  body.hips.y -= push.dipMetres * Math.sin(Math.PI * goes) * (1 - goes);
  body.isOffFeet = before.isOffFeet || met.isOffFeet && goes > push.liftsOffAt;
  body.liesOnGrass = body.isOffFeet;
  return body;
}

function backOnHisFeet(met, standing, rises) {
  const body = between(met, standing, eased(rises)), falls = Math.min(1, rises / jump.landsAt);
  if (!met.isOffFeet) return body;
  body.hips.y = lerp(met.hips.y, standing.hips.y, falls * falls) - landingDip(rises);
  body.isOffFeet = body.liesOnGrass = falls < 1;
  return body;
}

// His knees give as he lands, instead of stopping him dead.
function landingDip(rises) {
  const lands = Math.max(0, rises - jump.landsAt) / (1 - jump.landsAt);
  return jump.dipMetres * 4 * lands * (1 - lands);
}

function comingDown(met, lying, falls) {
  const body = between(met, lying, falls);
  body.hips.y = lerp(met.hips.y, lying.hips.y, falls * falls);
  return body;
}

/* His body when his hands are at the ball. The motor knows how far everybody reaches; what a man of his size still lacks, his hips
   go further. */
function bodyAtBall(actor, attempt, standing) {
  return withHandsAtBall(actor, attempt, fallsWith(attempt.technique) ? divingBody(attempt, standing) : uprightBody(attempt, standing));
}

function withHandsAtBall(actor, attempt, { hips, ...pose }) {
  const body = { ...pose, hips: hips.clone() };
  for (let pass = 0; pass < REACH_PASSES; pass++) {
    layBody(actor, body);
    body.hips.add(reachMissing(actor, attempt));
  }
  return body;
}

function divingBody(attempt, { limbs: standing }) {
  const { stood, side, lateral, height, forward } = attempt, { hips, lateral: across } = bodyAtSave({ lateral, height }), leans = side * forward;
  const limbs = blendKeeperPoses(standing, standing, 0), ball = ballMetBy(attempt);
  applyAction(limbs, leans > 0 ? 'diveRight' : 'diveLeft', ACTIONS.diveRight.contact, 1);
  const place = new THREE.Vector3(stood.x + forward * contact.forwardMetres, hips, stood.y + side * across);
  return { limbs, hips: place, turn: turnedOver(forward, leans * clamp(Math.atan2(Math.abs(ball.z - place.z), ball.y - place.y), 0, contact.maximumRoll)), isOffFeet: true, liesOnGrass: true };
}

// He faces the field and goes over to the side.
function turnedOver(forward, roll) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(contact.forwardPitch, forward * Math.PI / 2, roll, 'YXZ'));
}

/* On his feet he gets his body behind the ball: he goes down to a low one, leans across to one beside him, and jumps for a high one. */
function uprightBody(attempt, standing) {
  const { stood, side, lateral, height, forward, technique } = attempt, isFoot = technique === 'foot', body = bodyAtSave({ lateral, height });
  const low = isFoot ? contact.foot.hips : Math.min(body.hips, height > contact.bendFrom ? Infinity : contact.standingHips), across = isFoot ? contact.foot.lateralShare * lateral : body.lateral;
  const hips = new THREE.Vector3(stood.x + forward * contact.forwardMetres, low, stood.y + side * across), ball = ballMetBy(attempt);
  const lean = isFoot ? contact.foot.lean : clamp(contact.leanShare * Math.atan2(Math.abs(ball.z - hips.z), Math.max(ball.y - low, contact.forwardMetres)), 0, contact.maximumLean);
  const bend = isFoot ? 0 : contact.bendPitch * clamp((contact.bendFrom - ball.y) / (contact.bendFrom - contact.bendTo), 0, 1);
  const over = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(standing.turn), bend).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(forward, 0, 0), side * forward * lean));
  const isOffFeet = low > standing.hips.y + contact.airborneMetres;
  return { limbs: blendKeeperPoses(standing.limbs, standing.limbs, 0), hips, turn: over.multiply(standing.turn), isOffFeet, liesOnGrass: isOffFeet };
}

function lyingBody({ landing, side, forward }, { limbs }) {
  const leans = side * forward, lying = leans > 0 ? blendKeeperPoses(limbs, limbs, 0) : mirrorKeeperPose(limbs);
  applyKeeperAngles(lying, KEEPER_ANIMATION_DATA.landingAngles, 1);
  return { limbs: leans > 0 ? lying : mirrorKeeperPose(lying), hips: new THREE.Vector3(landing.x, SAVES.body.groundHips, landing.y), turn: turnedOver(forward, leans * fall.landRoll), isOffFeet: true, liesOnGrass: true };
}

/* He pushes himself up on the arm he lies on, and with the rest of the recorded get-up to his feet. The grass goes on bearing him after
   his boots have found it, or he would sink as they do. */
function gettingUp(actor, { attempt: { side, forward }, lying, standing, rises }) {
  const mirrored = side * forward > 0, { duration } = actor.A.gkGetUp.getClip();
  if (rises < rise.sitsAt) return between(lying, recordedBody(actor, rise.fromSeconds, mirrored), eased(rises / rise.sitsAt));
  const along = clamp((rises - rise.sitsAt) / (rise.standsAt - rise.sitsAt), 0, 1), risen = recordedBody(actor, lerp(rise.fromSeconds, duration, along), mirrored);
  return { ...between(risen, standing, eased((rises - rise.standsAt) / (1 - rise.standsAt))), isOffFeet: rises < rise.feetFrom, liesOnGrass: true };
}

function recordedBody(actor, time, mirrored) {
  const clip = sampleKeeperClip(actor, 'gkGetUp', time), limbs = mirrored ? mirrorKeeperPose(clip) : clip, frame = new THREE.Quaternion().setFromAxisAngle(up, actor.heading);
  return { limbs, hips: limbs.Hips.position.clone().multiplyScalar(sizeOf(actor)).applyQuaternion(frame).add(actor.pos), turn: frame.multiply(limbs.Hips.quaternion), isOffFeet: true, liesOnGrass: true };
}
