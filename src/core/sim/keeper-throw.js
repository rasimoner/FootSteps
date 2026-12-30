import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { faceSimulationPlayer } from './player-movement.js';
import { simulationRuntime } from './simulation-runtime.js';

const { stepSeconds } = MATCH_SIM_DATA.clock;

/* A throw is a process like the punt: the keeper turns to his man, draws the arm back, lets go. */
export function beginKeeperThrow(simulation, keeper, outlet) {
  const offset = Math.atan2(outlet.target.y - keeper.position.y, outlet.target.x - keeper.position.x) - keeper.heading;
  const turnSeconds = Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset))) / keeper.limits.turnRate;
  const releaseTick = simulation.tick + simulationDurationTicks(Math.max(MATCH_SIM_DATA.goalkeeper.throwPrepareSeconds, turnSeconds));
  simulation.ball.keeperThrow = { keeperId: keeper.id, outlet, releaseTick };
  keeper.target = { ...keeper.position };
}

export function stepKeeperThrow(simulation, keeper) {
  const { ball, tick } = simulation, { outlet, releaseTick } = ball.keeperThrow;
  const receiver = simulationRuntime(simulation).byId.get(outlet.toId);
  if (!receiver || !simulationPlayerAvailable(receiver)) { delete ball.keeperThrow; return null; }
  faceSimulationPlayer(keeper, receiver.position);
  if (tick < releaseTick) return null;
  delete ball.keeperThrow;
  return { ...outlet, target: intoHisRun(receiver, outlet.leadSeconds ?? 0) };
}

const intoHisRun = ({ position, velocity }, seconds) => ({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds });

export const keeperThrowAt = keeperThrow => keeperThrow.releaseTick * stepSeconds;
