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

for (const direction of [-1, 1]) for (const teamId of ['user', 'opponent']) {
  test(`${teamId} ${direction}: one man of each team waits outside the area for a corner that is headed away`, () => {
    const { api, sim } = fixture({ direction, teamId });
    while (sim.ball.restart && sim.ball.restart.phase !== 'ready' && sim.time < 40) api.stepSimulation(sim);
    for (const team of sim.teams) {
      const waits = team.players.filter(({ slot, position }) => slot !== 'GK' && Math.abs(position.x * direction - 33.5) < 3 && Math.abs(position.y) < 6);
      assert.ok(waits.length >= 1, `${team.id}: ${team.players.map(({ position }) => `${(position.x * direction).toFixed(0)},${position.y.toFixed(0)}`).join(' ')}`);
    }
  });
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

test('a corner of the player is for the middle until he says otherwise', () => {
  const { api, sim, nearest, contender } = fixture();
  aerialSkills(nearest, 20);
  aerialSkills(contender, 90);
  api.setCareerControl(api.M, true, () => ({}));
  const session = api.careerControl(api.M);
  for (let tick = 0; tick < 1500 && !session.waiting; tick++) api.stepDerby(session);
  assert.equal(session.waiting, 'corner');
  const { receiverId, runs } = sim.ball.restart.delivery;
  assert.equal(receiverId, nearest.id);
  assert.equal(runs.centre, nearest.id);
  api.stepDerby(session, { action: 'pass', power: .1 });
  assert.equal(cornerPlayed(api, sim, session)?.toId, nearest.id);
});

// The kick itself, once it has been taken.
function cornerPlayed(api, sim, session) {
  for (let tick = 0; tick < 1500 && sim.ball.restart; tick++) api.stepDerby(session);
  return sim.events.find(({ type, restartKind }) => type === 'pass' && restartKind === 'corner');
}

// From the corner at the right of who attacks to the right: along the goal line, away over the goal, back from it, and down to the corner.
const SHOWN = [['nearPost', { x: 1, y: .1 }, 3.2], ['farPost', { x: .1, y: 1 }, -4.6], ['centre', { x: -.7, y: .7 }, -.6], ['short', { x: -.4, y: -1 }, null]];

for (const direction of [-1, 1]) for (const [name, thumb, aside] of SHOWN) test(`${direction}: the thumb sends the player's corner to the ${name}`, () => {
  const { api, sim } = fixture({ direction });
  api.setCareerControl(api.M, true, () => ({}));
  const session = api.careerControl(api.M), stick = { x: thumb.x * direction, y: thumb.y };
  for (let tick = 0; tick < 1500 && !(session.waiting && !session.othersMove); tick++) api.stepDerby(session);
  api.stepDerby(session, stick);
  assert.equal(session.cornerFor, name, 'it is shown before he kicks');
  const { receiverId } = session.meantPass;
  api.stepDerby(session, { ...stick, action: 'pass', power: .5 });
  const pass = cornerPlayed(api, sim, session);
  assert.equal(pass.toId, receiverId);
  assert.equal(pass.lofted, name !== 'short');
  if (aside != null) assert.ok(Math.abs(pass.toPos.y + aside) < 3, `played to ${pass.toPos.x.toFixed(1)}, ${pass.toPos.y.toFixed(1)}`);
});

test('a wide free kick of the player is for the nearest man', () => {
  const { api, sim, nearest, contender, taker } = fixture();
  aerialSkills(nearest, 20);
  aerialSkills(contender, 90);
  api.setCareerControl(api.M, true, () => ({}));
  taker.position = { x: 25, y: -25 };
  nearest.position = { x: 41.5, y: 0 };
  contender.position = { x: 40.5, y: 0 };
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
