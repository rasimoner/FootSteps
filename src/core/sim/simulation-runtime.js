import { R } from '../random.js';

// Runtime indices and the generator belong to one simulation, never to the career or a snapshot.
const runtimes = new WeakMap();

export function simulationRuntime(simulation) {
  let runtime = runtimes.get(simulation);
  if (!runtime) {
    const players = simulation.teams.flatMap(team => team.players);
    giveSameFields(players);
    runtime = { random: R(simulation.rngState), players, byId: new Map(players.map(player => [player.id, player])),
      previousPositions: new Float64Array(players.length * 2), chaseTicks: new Map() };
    runtimes.set(simulation, runtime);
  }
  return runtime;
}

/* These come to some players and not to others in the course of a match, and a JavaScript engine is much slower with objects that differ in their
   fields. Undefined ones are not saved. Whoever has them already is left alone: V8 takes a field that is written for the second time for one that changes, and
   compiles whatever reads it again. */
function giveSameFields(players) {
  for (const player of players) for (const field of ['instruction', 'push']) if (!(field in player)) player[field] = undefined;
}

export function invalidateSimulationRuntime(simulation) {
  runtimes.delete(simulation);
}

export function drawSimulationRandom(simulation) {
  const random = simulationRuntime(simulation).random;
  const value = random();
  simulation.rngState = random.state;
  return value;
}
