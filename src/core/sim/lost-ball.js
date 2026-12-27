import MATCH_SIM_DATA from '../../data/match-sim.json';
import { endSimulationCarry } from './dribbling.js';
import { rollingAlong } from './ball-motion.js';

const { looseSpeedShare } = MATCH_SIM_DATA.duels.ownedBallShoulder;

/* A body moves the man, not the ball: it rolls on without him, and he needs a moment before he can play it again. */
export function loseTheBall(simulation, carrier) {
  const { ball, tick } = simulation;
  endSimulationCarry(simulation);
  delete ball.strike;
  Object.assign(ball, rollingAlong({ x: carrier.velocity.x * looseSpeedShare, y: carrier.velocity.y * looseSpeedShare }), { ownerId: null,
    lastTouchId: carrier.id, lastTouchTeamId: carrier.teamId, excludedId: carrier.id, controlAfterTick: tick + carrier.limits.reactionTicks });
  if (ball.control) ball.control = null;
}
