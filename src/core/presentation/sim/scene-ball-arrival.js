import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { nearestBoot } from './scene-ball-reach.js';
import { rolled, rollOn } from './scene-rolling-ball.js';

const { settle } = DRIBBLE_VIEW, { touchSpeed } = FOOTING.footing, { max, min, sqrt } = Math, { clamp } = THREE.MathUtils;

// Which boot stops a ball that comes at a man who runs at `run`, and when both of them are there.
export function arrivalOf(ball, { actor, run, time }) {
  const { soonest, nearest } = secondsToLeg(ball.position.clone().sub(actor.pos).setY(0), ball.velocity.clone().sub(run)), met = rolled(ball, soonest), side = nearestBoot(actor, met);
  const bootSeconds = placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3()).distanceTo(met) / touchSpeed;
  return { side, time: time + max(soonest, min(nearest, bootSeconds)) };
}

// When the ball gets within reach of his leg, and when it is as near to him as it comes.
function secondsToLeg(off, closing) {
  const speed = closing.lengthSq(), nearest = max(0, -off.dot(closing) / speed), within = nearest ** 2 - (off.lengthSq() - settle.takenMetres ** 2) / speed;
  return { nearest, soonest: max(0, nearest - sqrt(max(0, within))) };
}

// The boot has been at it for `late` seconds of this picture, and from then on the ball goes along with him.
export function stopArriving(ball, { path, seconds, late }) {
  rollOn(ball, max(0, seconds - late));
  ball.velocity.copy(path.velocityAt(0));
  rollOn(ball, late);
  ball.touch = { ...ball.touch, arrives: false, rollsOnto: true };
}

/* The last bit it rolls by itself, onto the boot that gets no nearer, as fast as a pass rolls: `away` is where that is. Whether it has got there in the
   `seconds` of this picture. */
export function rollsOntoBoot(ball, { gap, away }, seconds) {
  const farthest = settle.closesSpeed * seconds;
  ball.position.addScaledVector(away.setY(0).normalize(), clamp(gap, 0, farthest));
  return gap <= farthest;
}
