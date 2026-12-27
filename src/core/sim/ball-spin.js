import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';

const { radius } = MATCH_SIM_DATA.ball, STRUCK_SPIN = BALL_DATA.slipCoupling / radius ** 2;

/* The spin of the ball in radians a second about the engine's own axes, x along the pitch, y across it and up. */
export const noSpin = () => ({ x: 0, y: 0, up: 0 });

// The spin of a ball that rolls over the grass without slipping, or `share` of it.
export const rollingSpin = ({ x, y }, share = 1) => ({ x: -y / radius * share, y: x / radius * share, up: 0 });

// What is most likely for a ball of which nobody says how it spins: on the grass it rolls, in the air it does not turn.
export const usualSpin = ({ velocity, height = 0, verticalVelocity = 0 }) => height > 0 || verticalVelocity > 0 ? noSpin() : rollingSpin(velocity);

/* A boot that meets the ball beside its middle sets it turning: `right` and `above` say how many metres off the line through the middle,
   seen by the man who strikes it. On the right of it the ball curls to the left, below it the ball spins back. */
export function struckSpin({ velocity: { x, y }, verticalVelocity }, { right = 0, above = 0 }) {
  const pace = Math.hypot(x, y) || 1, cosine = x / pace, sine = y / pace;
  return { x: STRUCK_SPIN * (right * cosine * verticalVelocity - above * y), y: STRUCK_SPIN * (right * sine * verticalVelocity + above * x), up: -STRUCK_SPIN * right * pace };
}
