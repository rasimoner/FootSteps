const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function fixture(teamId, direction, kind = 'freeKick') {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation;
  const team = sim.teams.find(candidate => candidate.id === teamId);
  for (const candidate of sim.teams) candidate.direction = candidate === team ? direction : -direction;
  const spot = { x: (kind === 'penalty' ? 41.5 : 27) * direction, y: 0 };
  const field = team.players.filter(player => player.slot !== 'GK');
  for (const player of field) Object.assign(player.attributes, { finishing: 30, technique: 30, composure: 30 });
  const [nearest, penalty, freeKick, unavailable] = field;
  Object.assign(penalty.attributes, { finishing: 91, composure: 99, technique: 55 });
  Object.assign(freeKick.attributes, { finishing: 90, technique: 99, composure: 40 });
  Object.assign(unavailable.attributes, { finishing: 100, technique: 100, composure: 100 });
  unavailable.sentOff = true;
  Object.assign(team.players.find(player => player.slot === 'GK').attributes, { finishing: 100, technique: 100, composure: 100 });
  nearest.position = { ...spot };
  penalty.position = { x: -10 * direction, y: 5 };
  freeKick.position = { x: -15 * direction, y: -5 };
  api.placeSimulationBall(sim, { teamId, position: spot });
  return { api, sim, team, spot, nearest, penalty, freeKick, unavailable, kind };
}

function whistle({ api, sim, team, spot, kind }) {
  api.stopSimulationForFoul(sim, { teamId: team.id, restartPosition: spot, toPos: spot, penaltyPending: kind === 'penalty' });
}

for (const teamId of ['user', 'opponent']) for (const direction of [-1, 1]) for (const kind of ['penalty', 'freeKick']) {
  test(`${teamId} ${direction} ${kind}: a real foul selects the eligible specialist and releases from the spot`, () => {
    const context = fixture(teamId, direction, kind);
    const { api, sim, spot } = context, expected = context[kind];
    whistle(context);
    assert.equal(sim.ball.restart.takerId, expected.id);
    assert.equal(sim.referee.stoppage.takerId, expected.id);
    assert.notEqual(sim.ball.restart.receiverId, expected.id);
    for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
    assert.equal(sim.ball.restart, null);
    const shot = sim.events.find(event => event.type === 'shot');
    assert.ok(shot, 'a close central free kick or penalty is struck at goal');
    assert.equal(shot.fromId, expected.id);
    assert.equal(shot.fromPos.x, spot.x);
    assert.equal(Math.sign(shot.target.x), direction);
  });
}

test('manual career selects the specialist, waits for a user shot and preserves aim', () => {
  const context = fixture('user', -1, 'penalty'), { api, sim, penalty } = context;
  whistle(context);
  const session = api.careerControl(api.M);
  session.manual = true;
  for (let i = 0; i < 1000 && !session.waiting; i++) api.stepDerby(session);
  assert.equal(session.selectedId, penalty.id);
  assert.equal(session.waiting, 'penalty');
  api.stepDerby(session, { action: 'shot', power: .55, x: 0, y: -1 });
  for (let i = 0; i < 100 && sim.ball.restart; i++) api.stepDerby(session);
  const shot = sim.events.find(event => event.type === 'shot');
  assert.equal(shot.fromId, penalty.id);
  assert.equal(Math.sign(shot.target.x), -1);
});

test('indirect and distant free kicks retain nearest selection; explicit valid takers remain respected', () => {
  const { api, sim, team, spot, nearest } = fixture('user', 1);
  const input = { teamId: team.id, kind: 'freeKick', position: spot };
  api.beginSimulationRestart(sim, { ...input, indirect: true });
  assert.equal(sim.ball.restart.takerId, nearest.id);
  const far = { x: 0, y: 0 };
  nearest.position = far;
  api.beginSimulationRestart(sim, { ...input, position: far });
  assert.equal(sim.ball.restart.takerId, nearest.id);
  api.beginSimulationRestart(sim, { ...input, taker: nearest });
  assert.equal(sim.ball.restart.takerId, nearest.id);
});

test('equal specialist ratings select the same active player without consuming random state', () => {
  const context = fixture('user', 1, 'penalty'), { sim, team, penalty, freeKick } = context;
  freeKick.attributes.finishing = penalty.attributes.finishing;
  freeKick.attributes.composure = penalty.attributes.composure;
  const rng = sim.rngState;
  whistle(context);
  assert.equal(sim.ball.restart.takerId, penalty.id);
  assert.equal(sim.rngState, rng);
  assert.ok(team.players.some(player => player.id === sim.ball.restart.takerId && !player.sentOff));
});

test('a departing penalty specialist is replaced by the best remaining player, not automatically by the substitute', () => {
  const context = fixture('user', 1, 'penalty'), { api, sim, team, penalty, freeKick } = context;
  whistle(context);
  api.stepSimulation(sim);
  api.requestSimulationSubstitution(sim, { teamId: team.id, outId: penalty.id,
    player: { id: 'new-kicker', number: 99, attributes: { ...penalty.attributes, finishing: 20, composure: 20 } } });
  api.stepSimulation(sim);
  assert.equal(sim.ball.restart.takerId, freeKick.id);
  assert.equal(sim.referee.stoppage.takerId, freeKick.id);
  assert.notEqual(sim.ball.restart.receiverId, freeKick.id);
  for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
  assert.equal(sim.events.find(event => event.type === 'shot').fromId, freeKick.id);
});

test('a selected specialist survives saving and restoring the pending free kick', () => {
  const context = fixture('user', 1), { api, sim, freeKick } = context;
  whistle(context);
  api.stepSimulation(sim);
  const restored = api.restoreSimulation(api.snapshotSimulation(sim));
  assert.equal(restored.ball.restart.takerId, freeKick.id);
  for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
  for (let i = 0; i < 1000 && restored.ball.restart; i++) api.stepSimulation(restored);
  assert.deepEqual(api.readSimulation(restored), api.readSimulation(sim));
});

test('the close free kick specialist is selected in Player mode without changing the manual shot command', () => {
  const context = fixture('user', 1), { api, sim, freeKick } = context;
  whistle(context);
  const session = api.careerControl(api.M);
  session.manual = true;
  for (let i = 0; i < 1000 && !session.waiting; i++) api.stepDerby(session);
  assert.equal(session.selectedId, freeKick.id);
  assert.equal(session.waiting, 'freeKick');
  api.stepDerby(session, { action: 'shot', power: .65, x: 1, y: 0 });
  for (let i = 0; i < 100 && sim.ball.restart; i++) api.stepDerby(session);
  const shot = sim.events.find(event => event.type === 'shot');
  assert.equal(shot.fromId, freeKick.id);
  assert.equal(Math.sign(shot.target.x), 1);
});
