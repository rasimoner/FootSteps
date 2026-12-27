import MATCH_SIM_DATA from '../../../data/match-sim.json';

const { rollingDeceleration } = MATCH_SIM_DATA.ball;

// Where a ball that nobody touches has got to, and how fast it still is then.
export function rolled({ position, velocity }, seconds) {
  const speed = velocity.length(), rolls = Math.min(seconds, speed / rollingDeceleration);
  return speed > 0 ? position.clone().addScaledVector(velocity, rolls - rollingDeceleration * rolls ** 2 / (2 * speed)) : position.clone();
}

export const slowed = (velocity, seconds) => velocity.clone().setLength(Math.max(0, velocity.length() - rollingDeceleration * seconds));

export function rollOn(ball, seconds) {
  ball.position.copy(rolled(ball, seconds));
  ball.velocity.copy(slowed(ball.velocity, seconds));
}
