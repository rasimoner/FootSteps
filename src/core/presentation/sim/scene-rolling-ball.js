import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { metresRolled, paceLeft } from '../../sim/ball-rolling.js';

// Where a ball that nobody touches has got to, and how fast it still is then.
export function rolled({ position, velocity }, seconds) {
  const speed = velocity.length();
  return speed > 0 ? position.clone().addScaledVector(velocity, metresRolled(speed, seconds) / speed) : position.clone();
}

// How fast it has to start to come to rest so many metres further on.
export const paceToRest = metres => Math.sqrt(2 * MATCH_SIM_DATA.ball.rollingDeceleration * metres);

export const slowed = (velocity, seconds) => velocity.clone().setLength(paceLeft(velocity.length(), seconds));

export function rollOn(ball, seconds) {
  ball.position.copy(rolled(ball, seconds));
  ball.velocity.copy(slowed(ball.velocity, seconds));
}
