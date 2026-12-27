import MATCH_SIM_DATA from '../../data/match-sim.json';

export function createSimulationDuelState() {
  return { state: 'idle', untilTick: 0, nextTackleTick: 0, nextPlanTick: 0, tackle: null };
}

export function simulationPlayerAvailable(player) {
  return !player.sentOff && player.duel?.state !== 'grounded';
}

// While he looks for his balance nobody has to fear him: the man on the ball can go past him.
export const isOnHisFeet = player => simulationPlayerAvailable(player) && !player.duel?.unsteady;

// He leans on the man with the ball while both run: whose it is they settle with their shoulders before he can put a foot to it.
export const isInShoulderRun = ({ defending: { shoulderRun } }, { id }) => shoulderRun?.defenderId === id;

export function simulationDurationTicks(seconds) {
  return Math.ceil(seconds / MATCH_SIM_DATA.clock.stepSeconds);
}

function regainBalance({ tick }, { duel }) {
  if (duel.unsteady && tick >= duel.unsteady.untilTick) delete duel.unsteady;
}

function getUp({ duel, keeper }) {
  duel.state = 'idle';
  if (keeper?.down) delete keeper.down;
}

export function recoverSimulationDefender(simulation, player) {
  regainBalance(simulation, player);
  if (player.duel.state === 'grounded' && simulation.tick >= player.duel.untilTick) getUp(player);
  if (simulationPlayerAvailable(player)) return;
  player.target = { ...player.position };
  player.role = player.sentOff ? 'sentOff' : 'grounded';
  player.gait = 'walk';
}
