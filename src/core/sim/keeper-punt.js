import MATCH_SIM_DATA from '../../data/match-sim.json';
import { emitSimulationEvent } from './ball-events.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { simulationRuntime } from './simulation-runtime.js';

const { ball: { gravity }, clock: { stepSeconds }, goalkeeper } = MATCH_SIM_DATA;
const settings = goalkeeper.punt;

export function beginKeeperPunt(simulation, keeper, outlet) {
  const turnSeconds = Math.abs(outletTurn(keeper, outlet.target)) / keeper.limits.turnRate;
  const dropTick = simulation.tick + simulationDurationTicks(Math.max(settings.prepareSeconds, turnSeconds));
  const fallSeconds = Math.sqrt(2 * (goalkeeper.carryHeight - settings.contactHeight) / gravity);
  const kickTick = dropTick + simulationDurationTicks(fallSeconds);
  simulation.ball.keeperPunt = { keeperId: keeper.id, outlet, dropTick, kickTick };
  keeper.target = { ...keeper.position };
}

export function stepKeeperPunt(simulation, keeper) {
  const { ball, tick } = simulation, punt = ball.keeperPunt;
  keeper.target = { ...keeper.position };
  if (!punt.dropPoint && !advanceHeldPunt(simulation, keeper)) return null;
  const seconds = (tick - punt.dropTick) * stepSeconds;
  ball.position = { ...punt.dropPoint };
  ball.height = Math.max(settings.contactHeight, goalkeeper.carryHeight - gravity * seconds ** 2 / 2);
  ball.velocity = { x: 0, y: 0 };
  ball.verticalVelocity = -gravity * seconds;
  return tick >= punt.kickTick ? finishKeeperPunt(simulation) : null;
}

function advanceHeldPunt(simulation, keeper) {
  const { ball: { keeperPunt: punt }, tick } = simulation;
  const error = outletTurn(keeper, punt.outlet.target), limit = keeper.limits.turnRate * stepSeconds;
  keeper.heading += Math.max(-limit, Math.min(limit, error));
  if (tick < punt.dropTick) return false;
  if (Math.abs(error) > limit + MATCH_SIM_DATA.clock.epsilon) {
    // Braking can move the body between the first aim calculation and release.
    punt.dropTick++;
    punt.kickTick++;
    return false;
  }
  dropKeeperPunt(simulation, keeper);
  return true;
}

function outletTurn(keeper, target) {
  const x = target.x - keeper.position.x, y = target.y - keeper.position.y;
  // The point of contact is beside the body's centre line, on the kicking side.
  const heading = Math.atan2(y, x) + Math.asin(settings.right / Math.max(settings.right, Math.hypot(x, y)));
  const error = heading - keeper.heading;
  return Math.atan2(Math.sin(error), Math.cos(error));
}

function dropKeeperPunt(simulation, keeper) {
  const { ball } = simulation, punt = ball.keeperPunt;
  const sine = Math.sin(keeper.heading), cosine = Math.cos(keeper.heading);
  punt.dropPoint = { x: keeper.position.x + cosine * settings.forward + sine * settings.right,
    y: keeper.position.y + sine * settings.forward - cosine * settings.right };
  emitSimulationEvent(simulation, { type: 'keeperPuntDrop', fromId: keeper.id, fromPos: { ...punt.dropPoint }, height: goalkeeper.carryHeight });
}

function finishKeeperPunt(simulation) {
  const { ball } = simulation, outlet = ball.keeperPunt.outlet;
  delete ball.keeperPunt;
  const receiver = simulationRuntime(simulation).byId.get(outlet.toId);
  if (receiver && simulationPlayerAvailable(receiver)) return outlet;
  ball.height = goalkeeper.carryHeight;
  ball.verticalVelocity = 0;
  return null;
}
