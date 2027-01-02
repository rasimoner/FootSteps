import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { legOf, ratherForwards, reachWithLeg } from '../match3d/newview/leg-reach.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { aimAt, swingTowards } from './scene-boot-pace.js';
import { stretchOf } from './scene-leg-stretch.js';

const { pace: settings } = FOOTING, { clamp, smoothstep } = THREE.MathUtils, anyWay = way => way.clone();

/* A knee sets off and stops no more suddenly than the leg it belongs to. It goes round its leg that way, and as a leg that is
   nearly straight bends a lot for a little, the boot `gives` that little. A leg that `isReached` is as his joints let it be
   already; one of a recorded swing is not. */
export function steadyKnee(actor, side, { toe, boot, seconds, gives, isReached = false }) {
  if (!actor.sceneKnees || !(seconds > 0)) return;
  const wanted = placeOf(legOf(actor, side).lower, new THREE.Vector3()), knee = nextKnee(actor, side, { wanted, seconds });
  if (isReached && knee.distanceTo(wanted) < settings.kneeIsThere) return;
  const { hip, ankle, leg } = stretchOf(actor, side, { toe, boot }), way = ankle.sub(hip), line = way.clone().normalize(), beside = knee.sub(hip).projectOnPlane(line);
  const shift = gives > 0 ? bendFor(actor, side, { off: beside.length(), leg, length: way.length(), gives }) : 0;
  const given = toe.clone().addScaledVector(line, shift);
  // What the boot gives never has it drag along the grass.
  given.y = Math.max(given.y, Math.min(toe.y, STANDING_TOE + settings.glideHeight));
  reachWithLeg(actor, side, { toe: given, boot, poleWant: ratherForwards(actor, beside), stays: 1 });
}

// From where the last picture had it and as fast as it went, towards where this one wants it.
function nextKnee(actor, side, { wanted, seconds }) {
  const { sceneKnees, sceneKneePace, sceneKneeAims: aims, vel: velocity } = actor, toe = sceneKnees[side];
  aims[side] = aimAt(aims[side], wanted, { velocity, seconds });
  const pace = swingTowards({ toe, pace: sceneKneePace[side], aim: aims[side] }, { velocity, seconds, fastest: Infinity, ways: [anyWay] });
  return toe.clone().addScaledVector(pace.add(velocity), seconds);
}

// How much longer the leg has to be for its knee to be that far `off` the line from hip to ankle, as far as the boot gives.
function bendFor(actor, side, { off, leg, length, gives }) {
  const { bones } = legOf(actor, side), reached = Math.min(leg, length), share = gives * smoothstep(reached / leg, ...settings.givesFrom);
  const [thigh, shin] = [bones.upper, bones.lower].map(part => Math.sqrt(Math.max(0, part ** 2 - off ** 2))), wanted = thigh + shin;
  return Math.min(leg, clamp(wanted, reached - share, reached + share)) - length;
}
