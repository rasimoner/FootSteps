// The two-bone reach of a leg: hip and knee turned so that the ankle gets where the boot needs it.
import * as THREE from 'three';
import { boneOffset } from './rig.js';

const SHORTEST = 0.08, SLACK = 0.005, STRAIGHT = 1e-5, PARALLEL = 0.01, FORWARDS = 0.05;
const up = new THREE.Vector3(0, 1, 0), place = new THREE.Vector3(), size = new THREE.Vector3();
const hip = new THREE.Vector3(), knee = new THREE.Vector3(), heel = new THREE.Vector3(), ankle = new THREE.Vector3(), way = new THREE.Vector3(), pole = new THREE.Vector3(), bend = new THREE.Vector3(), from = new THREE.Vector3();
const swing = new THREE.Quaternion(), world = new THREE.Quaternion(), parent = new THREE.Quaternion();

/* Puts the toe joint at `toe` with the boot turned as `boot` says, both in the world. The knee bends to where
   `poleWant` points, forwards without one. Only this leg's own bones are moved and brought up to date. */
export function reachWithLeg(actor, side, { toe, boot, poleWant = null }) {
  const [upper, lower, foot] = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part]);
  ankle.copy(toe).sub(boneOffset(actor, `${side}ToeBase`).applyQuaternion(boot));
  placeOf(upper, hip); placeOf(lower, knee); placeOf(foot, heel);
  bendKnee(actor, poleWant);
  pointBone(upper, { child: knee, to: bend });
  placeOf(lower, knee);
  pointBone(lower, { child: placeOf(foot, heel), to: ankle });
  foot.quaternion.copy(turnOf(foot.parent, parent).invert().multiply(boot));
  foot.updateMatrixWorld(true);
}

/* Which way the knee points in the pose he is in now. A leg that is nearly straight does not tell; that one bends
   forwards. */
export function kneeWay(actor, side) {
  const [top, middle, low] = ['UpLeg', 'Leg', 'Foot'].map(part => placeOf(actor.bones[side + part], new THREE.Vector3()));
  const line = low.sub(top).normalize(), out = middle.sub(top);
  out.addScaledVector(line, -out.dot(line));
  return out.add(place.set(Math.sin(actor.heading), 0, Math.cos(actor.heading)).multiplyScalar(FORWARDS)).normalize();
}

// Puts the toe joint somewhere else, with the boot and the knee turned the way the pose has them.
export function moveToe(actor, side, toe) {
  reachWithLeg(actor, side, { toe, boot: turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion()), poleWant: kneeWay(actor, side) });
}

// Where the knee gets to on the way to the ankle.
function bendKnee(actor, poleWant) {
  const upper = hip.distanceTo(knee), lower = knee.distanceTo(heel);
  way.copy(ankle).sub(hip);
  const distance = THREE.MathUtils.clamp(way.length(), SHORTEST, upper + lower - SLACK);
  way.normalize();
  if (poleWant) pole.copy(poleWant); else pole.set(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  pole.addScaledVector(way, -pole.dot(way));
  if (pole.lengthSq() < PARALLEL) pole.set(1, 0, 0);
  pole.normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance), high = Math.sqrt(Math.max(STRAIGHT, upper * upper - along * along));
  bend.copy(hip).addScaledVector(way, along).addScaledVector(pole, high);
}

// Turns a bone about its own joint until its child lies on the way to a point.
function pointBone(bone, { child, to }) {
  placeOf(bone, place);
  swing.setFromUnitVectors(from.copy(child).sub(place).normalize(), way.copy(to).sub(place).normalize());
  bone.quaternion.copy(turnOf(bone.parent, parent).invert().multiply(turnOf(bone, world).premultiply(swing)));
  bone.updateMatrixWorld(true);
}

const placeOf = (bone, out) => out.setFromMatrixPosition(bone.matrixWorld);

// How a bone is turned in the world, as its matrices were last brought up to date.
export function turnOf(bone, out) {
  bone.matrixWorld.decompose(spare, out, size);
  return out;
}

const spare = new THREE.Vector3();

export const headingTurn = (yaw, out) => out.setFromAxisAngle(up, yaw);
