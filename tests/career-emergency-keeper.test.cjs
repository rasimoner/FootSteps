const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function penaltyIncident({ teamId, direction, manual }) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation;
  const defending = sim.teams.find(team => team.id === teamId);
  const attacking = sim.teams.find(team => team !== defending);
  defending.direction = direction;
  attacking.direction = -direction;
  const keeper = defending.players.find(player => player.slot === 'GK'), victim = attacking.players.at(-1);
  const outfield = defending.players.filter(player => player !== keeper);
  const [backup, grounded] = outfield;
  for (const player of outfield) player.position = { x: 0, y: 0 };
  backup.position.x = -45 * direction;
  grounded.position.x = -49 * direction;
  Object.assign(grounded.duel, { state: 'grounded', untilTick: sim.tick + 1 });
  Object.assign(victim, { position: { x: -42 * direction, y: 0 }, heading: direction > 0 ? Math.PI : 0 });
  keeper.position = { x: -37 * direction, y: 0 };
  api.placeSimulationBall(sim, { position: { ...victim.position }, teamId: victim.teamId, ownerId: victim.id });
  const session = api.careerControl(api.M);
  session.manual = manual;
  return { api, game, sim, defending, backup, keeper, victim, session };
}

function dismissKeeper({ api, sim, keeper, victim }) {
  api.recordSimulationFoul(sim, keeper, { victim, kind: 'sliding', speed: 16 });
  api.consumeExperimentalEvents(sim.time);
}

function assertEmergencyRoster({ api, game, defending, backup, keeper }) {
  assert.equal(keeper.sentOff, true);
  assert.equal(defending.players.filter(player => !player.sentOff).length, 10);
  assert.deepEqual(Array.from(defending.players.filter(player => player.slot === 'GK'), player => player.id), [backup.id]);
  assert.ok(backup.attributes.gk.handling <= 30);
  assert.equal(api.isKeeper(defending.id === 'user' ? 'user' : 'opp', backup.id), true);
  api.save();
  const restored = loadGame({ storage: new Map(game.storage), quiet: true }).api;
  const restoredTeam = restored.M.simulation.teams.find(team => team.id === defending.id);
  assert.equal(restoredTeam.players.find(player => player.slot === 'GK').id, backup.id);
}

function kickPenalty({ api, sim, session, defending }) {
  for (let i = 0; i < 1000 && sim.ball.restart && !session.waiting; i++) api.stepDerby(session);
  if (session.manual && defending.id === 'opponent') {
    assert.equal(session.waiting, 'penalty');
    api.stepDerby(session, { action: 'shot', power: .55, x: 0, y: -1 });
    for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepDerby(session);
  }
}

for (const teamId of ['user', 'opponent']) for (const direction of [-1, 1]) for (const manual of [false, true]) {
  test(`${teamId} ${direction}, manual=${manual}: a dismissed keeper is replaced without adding a player`, () => {
    const incident = penaltyIncident({ teamId, direction, manual });
    dismissKeeper(incident);
    assert.equal(incident.sim.ball.restart.kind, 'penalty');
    assertEmergencyRoster(incident);
    kickPenalty(incident);
    assert.equal(incident.sim.ball.restart, null);
    assert.ok(incident.sim.events.find(event => event.type === 'shot')?.keeper, 'the emergency keeper reacts to the real shot');
    assert.ok(incident.backup.position.x * direction < -45);
  });
}
