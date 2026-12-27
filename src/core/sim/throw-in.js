import MATCH_SIM_DATA from '../../data/match-sim.json';
import { noSpin } from './ball-spin.js';

const settings = MATCH_SIM_DATA.deadBalls;

/* Both hands let go of it over the head, so it does not spin. How far it goes is in its pace over the ground, or in the `power` behind it. */
export function throwBallIn(ball, { pace, power = 1 } = {}) {
  const share = pace ? pace / Math.hypot(ball.velocity.x, ball.velocity.y) : 1;
  Object.assign(ball, { velocity: { x: ball.velocity.x * share, y: ball.velocity.y * share }, height: settings.throwHeight,
    verticalVelocity: settings.throwVerticalSpeed * power, spin: noSpin() });
}
