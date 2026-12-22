const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function fixture({ direction = 1, teamId = 'user' } = {}) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation;
  Object.assign(sim.match, { phase: 'playing', restart: null });
  const team = sim.teams.find(candidate => candidate.id === teamId);
  for (const candidate of sim.teams) candidate.direction = candidate === team ? direction : -direction;
  const [taker, nearest, contender] = team.players.filter(player => player.slot !== 'GK');
  Object.assign(taker.attributes, { technique: 99, passing: 99 });
  for (const player of team.players) player.position = { x: 15 * direction, y: 0 };
  nearest.position = { x: 41.5 * direction, y: 0 };
  contender.position = { x: 40.5 * direction, y: 0 };
  api.beginSimulationRestart(sim, { kind: 'corner', teamId, position: { x: 52.5 * direction, y: -34 }, taker });
  return { api, sim, nearest, contender, taker };
}

function aerialSkills(player, value) {
  Object.assign(player.attributes, { strength: value, positioning: value, pace: value, finishing: value });
}

for (const direction of [-1, 1]) for (const teamId of ['user', 'opponent']) {
  test(`${teamId} ${direction}: automatic career corner weighs aerial skill and serves its chosen runner`, () => {
    const { api, sim, nearest, contender } = fixture({ direction, teamId });
    const restart = sim.ball.restart;
    aerialSkills(nearest, 20);
    aerialSkills(contender, 90);
    assert.equal(api.planSimulationRestart(sim, restart).receiverId, contender.id);
    aerialSkills(nearest, 90);
    assert.equal(api.planSimulationRestart(sim, restart).receiverId, nearest.id);
    aerialSkills(nearest, 20);
    contender.position.y = 20;
    assert.equal(api.planSimulationRestart(sim, restart).receiverId, nearest.id, 'skill cannot override a large distance');
    contender.position.y = 0;
    for (let tick = 0; tick < 1500 && sim.ball.restart; tick++) api.stepSimulation(sim);
    assert.equal(sim.ball.restart, null);
    const cross = sim.events.find(event => event.type === 'cross');
    assert.equal(cross?.restartKind, 'corner');
    assert.equal(cross?.toId, contender.id);
  });
}

test('manual corner preparation and wide free-kick targeting retain nearest-runner behaviour', () => {
  const { api, sim, nearest, contender, taker } = fixture();
  aerialSkills(nearest, 20);
  aerialSkills(contender, 90);
  api.setCareerControl(api.M, true, () => ({}));
  const session = api.careerControl(api.M);
  for (let tick = 0; tick < 1500 && !session.waiting; tick++) api.stepDerby(session);
  assert.equal(session.waiting, 'corner');
  assert.equal(sim.ball.restart.delivery.receiverId, nearest.id);
  api.stepDerby(session, { action: 'pass', kind: 'normal', power: .1, x: -1, y: 1 });
  for (let tick = 0; tick < 1500 && sim.ball.restart; tick++) api.stepDerby(session);
  assert.equal(sim.ball.restart, null);
  const pass = sim.events.find(event => event.type === 'pass');
  assert.equal(pass?.restartKind, 'corner');
  assert.equal(pass?.lofted, false);

  taker.position = { x: 25, y: -25 };
  const freeKick = { kind: 'freeKick', teamId: 'user', takerId: taker.id, position: { ...taker.position }, indirect: true };
  assert.equal(api.planSimulationRestart(sim, freeKick).receiverId, nearest.id);
});

test('switching control while positioning replans the corner without applying manual inputs', () => {
  const { api, sim, nearest, contender } = fixture();
  aerialSkills(nearest, 20);
  aerialSkills(contender, 90);
  api.stepSimulation(sim);
  assert.equal(sim.ball.restart.delivery.receiverId, contender.id);
  api.setCareerControl(api.M, true, () => ({}));
  api.stepDerby(api.careerControl(api.M));
  assert.equal(sim.ball.restart.delivery.receiverId, nearest.id);
  api.setCareerControl(api.M, false);
  api.stepSimulation(sim);
  assert.equal(sim.ball.restart.delivery.receiverId, contender.id);
  assert.equal(sim.ball.restart.input, undefined);
});
