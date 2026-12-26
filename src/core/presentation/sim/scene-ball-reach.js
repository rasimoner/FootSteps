import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { placeOf } from '../match3d/newview/body-matrices.js';

/* How much of its way to the ball a boot makes in one picture. A ball that arrives in the middle of a step can be
   known of too late: a far boot is then still on its way when it is touched. */
export function reachPace(actor, { side, target, seconds }) {
  if (!(seconds > 0 && seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds)) return 1;
  const way = placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3()).distanceTo(target);
  return SIM_VIEW_DATA.pose.reachMetresPerSecond * seconds / Math.max(way, Number.EPSILON);
}

// The boot stretches towards a ball that is just out of reach, and gives up on it little by little as it rolls away.
export function withinReach(actor, { position, weight }) {
  const { maximumFootReachMetres, footReachFadeMetres, plantHeight } = SIM_VIEW_DATA.pose;
  const offset = new THREE.Vector3().copy(position).setY(0).sub(actor.pos), beyond = offset.length() - maximumFootReachMetres;
  return { target: offset.clampLength(0, maximumFootReachMetres).add(actor.pos).setY(Math.max(plantHeight, position.y - MATCH_SIM_DATA.ball.radius)),
    share: weight * (1 - THREE.MathUtils.smoothstep(beyond, 0, footReachFadeMetres)) };
}

export function nearestBoot(actor, target) {
  const distance = side => placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3()).distanceTo(target);
  return distance('Left') < distance('Right') ? 'Left' : 'Right';
}
