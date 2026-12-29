const { loadGame } = require('./game.cjs');

const CALMED_DOWN_TICKS = 51;

function puntFixture({ manual = false, opponent = false, direction = 1, turn = 0 } = {}) {
  const { api, run } = loadGame({ quiet: true });
  run('S=fresh();init();S.matchSalt=73;startMatch()');
  const sim = api.M.simulation;
  const team = sim.teams.find(t => t.id === (opponent ? 'opponent' : 'user'));
  for (const side of sim.teams) side.direction = side === team ? direction : -direction;
  const keeper = team.players.find(p => p.slot === 'GK');
  const receiver = team.players.find(p => p.slot === 'ST');
  keeper.position = { x: -44 * direction, y: 0 };
  keeper.heading = (direction > 0 ? 0 : Math.PI) + turn;
  keeper.instruction = 'longGK';
  receiver.position = { x: 3 * direction, y: 4 };
  // The other keeper is at his own goal, not in the way of the kick.
  sim.teams.find(side => side !== team).players.find(p => p.slot === 'GK').position = { x: 50 * direction, y: 0 };
  api.claimSimulationKeeperBall(sim, keeper);
  sim.tick += CALMED_DOWN_TICKS;
  sim.physicsTime = sim.time = sim.tick * .1;
  const control = manual ? { derby: true, playerId: keeper.id, receiver, request: { kind: 'loft' } } : undefined;
  api.advanceSimulationKeeperPossession(sim, control);
  return { api, sim, keeper, receiver };
}

function advance(api, sim) {
  sim.tick++;
  sim.physicsTime = sim.time = sim.tick * .1;
  api.advanceSimulationKeeperPossession(sim);
}

module.exports = { puntFixture, advance };
