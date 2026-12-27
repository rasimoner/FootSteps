import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { placeOf } from '../match3d/newview/body-matrices.js';

const { thighControl } = SIM_VIEW_DATA.pose, UP = new THREE.Vector3(0, 1, 0);
const CLOSEST = MATCH_SIM_DATA.ball.radius + thighControl.thighRadiusMetres;

/* A ball at the height of his thigh comes down on that: the thigh goes up until it lies under the ball, and his shin hangs from the
   knee. Gives where the toes of that leg are then, or null for a ball he takes with his boot: a lower one, or one beyond his knee. */
export function toesBelowThigh({ bones }, side, ball) {
  if (ball.y < thighControl.lowestCentreMetres) return null;
  const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map(part => placeOf(bones[side + part], new THREE.Vector3()));
  const way = new THREE.Vector3().copy(ball).sub(hip), distance = way.length(), thigh = hip.distanceTo(knee);
  if (distance > Math.hypot(thigh + thighControl.beyondKneeMetres, CLOSEST)) return null;
  const across = new THREE.Vector3().crossVectors(way, UP).normalize(), lifted = way.normalize().applyAxisAngle(across, -Math.asin(Math.min(1, CLOSEST / distance)));
  const ahead = lifted.clone().setY(0).normalize().multiplyScalar(thighControl.toesAheadMetres);
  return hip.addScaledVector(lifted, thigh).add(ahead).addScaledVector(UP, -knee.distanceTo(ankle) - thighControl.toesBelowMetres);
}
