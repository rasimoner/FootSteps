const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function goalLane(direction, option) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation, session = api.careerControl(api.M);
  const defense = sim.teams.find(team => team !== session.team);
  session.team.direction = direction;
  defense.direction = -direction;
  const [shooter, runner] = session.team.players.slice(-2);
  const keeper = defense.players.find(player => player.slot === 'GK');
  holdDistantPlayers(sim, direction);
  const spot = { x: 41 * direction, y: 0 };
  shooter.position = { ...spot };
  keeper.position = { x: 43 * direction, y: -9 };
  placeRunner(runner, direction, option.alreadyInLane);
  api.placeSimulationBall(sim, { ownerId: shooter.id, teamId: session.team.id, position: spot });
  api.requestSimulationShot(sim);
  assert.ok(sim.offside.candidates.includes(runner.id));
  Object.assign(sim.ball, { velocity: { x: 20 * direction, y: option.wide ? 12 : 0 }, verticalVelocity: 0.6 });
  Object.assign(session, { manual: true, selectedId: option.manualRunner ? runner.id : shooter.id });
  return { api, sim, session, runner };
}

function holdDistantPlayers(sim, direction) {
  for (const player of sim.teams.flatMap(team => team.players)) {
    player.position = { x: 26 * direction, y: -22 };
    player.nextDecisionTick = Infinity;
  }
}

function placeRunner(runner, direction, alreadyInLane) {
  runner.position = { x: 48 * direction, y: alreadyInLane ? 0 : 1.35 };
  runner.target = { x: 51 * direction, y: 0 };
  runner.velocity = { x: direction, y: -2 };
  runner.heading = -Math.PI / 2;
  runner.limits.reactionTicks = 0;
}

for (const direction of [-1, 1]) test(`an offside AI teammate stays out of an open shot lane, direction ${direction}`, () => {
  const { api, sim, session } = goalLane(direction, {});
  for (let tick = 0; tick < 10 && sim.match.phase === 'playing' && !sim.ball.restart; tick++) api.stepDerby(session);
  assert.equal(sim.events.some(event => event.type === 'offside'), false);
  assert.equal(sim.events.filter(event => event.type === 'goal').length, 1);
});

test('a user-controlled offside player who actually touches the ball remains offside', () => {
  const { api, sim, session } = goalLane(1, { alreadyInLane: true, manualRunner: true });
  for (let tick = 0; tick < 10 && !sim.ball.restart; tick++) api.stepDerby(session);
  assert.ok(sim.events.some(event => event.type === 'offside'));
  assert.equal(sim.ball.restart.kind, 'freeKick');
  assert.equal(sim.ball.restart.indirect, true);
});

test('wide shots leave ordinary recovery planning available', () => {
  const { api, session, runner } = goalLane(1, { wide: true });
  for (let tick = 0; tick < 2; tick++) api.stepDerby(session);
  assert.equal(runner.role, 'recover');
});

for (const direction of [-1, 1]) test(`an onside teammate does not reach for a goal-bound shot, direction ${direction}`, () => {
  const { api, sim, session, runner } = goalLane(direction, {});
  // Outside the player's body, but inside the ordinary reach for an intentional touch.
  runner.position = { x: 42.6 * direction, y: .63 };
  runner.target = { x: 42.6 * direction, y: 0 };
  runner.heading = -Math.PI / 2;
  runner.velocity = { x: 0, y: -.5 };
  sim.offside.candidates = [];
  const shot = sim.ball.shot.eventIndex;
  for (let tick = 0; tick < 10 && sim.match.phase === 'playing' && !sim.ball.restart; tick++) {
    api.stepDerby(session);
    assert.notEqual(sim.ball.ownerId, runner.id, 'the teammate never takes the shot under control');
  }
  assert.equal(sim.events.filter(event => event.type === 'goal').length, 1);
  assert.equal(sim.events.find(event => event.type === 'goal').fromId, sim.events[shot].fromId);
});

test('yielding does not let a shot travel through an offside teammate already in its path', () => {
  const { api, sim, session, runner } = goalLane(1, { alreadyInLane: true });
  runner.position = { x: 42 * session.team.direction, y: 0 };
  runner.velocity = { x: 0, y: 0 };
  api.stepDerby(session);
  assert.ok(sim.events.some(event => event.type === 'offside' && event.fromId === runner.id));
  assert.equal(sim.events.some(event => event.type === 'goal'), false);
});

for (const direction of [-1,1]) test('manager mode also clears a goal-bound shot lane, direction '+direction, () => {
  const { api, sim } = goalLane(direction,{});
  for (let tick=0;tick<10 && sim.match.phase==='playing' && !sim.ball.restart;tick++) api.stepSimulation(sim);
  assert.equal(sim.events.some(event=>event.type==='offside'),false);
  assert.equal(sim.events.filter(event=>event.type==='goal').length,1);
});
