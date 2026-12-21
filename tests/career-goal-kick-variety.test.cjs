const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function fixture(teamId = 'user', direction = 1) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation;
  const team = sim.teams.find(candidate => candidate.id === teamId);
  for (const candidate of sim.teams) candidate.direction = candidate === team ? direction : -direction;
  const spot = { x: -47 * direction, y: 2 };
  const keeper = team.players.find(player => player.slot === 'GK');
  for (const player of team.players) {
    const x = { keeper: -47, defence: -31, midfield: -14, attack: 12 }[player.line];
    player.position = { x: x * direction, y: player.anchor.y * 20 };
  }
  api.placeSimulationBall(sim, { teamId, position: spot });
  triggerGoalKick({ api, sim, team, spot, keeper }, direction);
  return { api, sim, team, spot, keeper };
}

function triggerGoalKick({ api, sim, team, spot, keeper }, direction) {
  const before = { ...sim.ball, position: { x: -52.3 * direction, y: spot.y }, velocity: { x: -5 * direction, y: 0 } };
  Object.assign(sim.ball, { position: { x: -52.8 * direction, y: spot.y }, lastTouchTeamId: sim.teams.find(candidate => candidate !== team).id });
  api.resolveSimulationBallOut(sim, before, { startTime: sim.time, seconds: .1 });
  assert.equal(sim.ball.restart.kind, 'goalKick');
  assert.equal(sim.ball.restart.takerId, keeper.id);
}

function samplePlans({ api, sim, team, keeper }, order, style) {
  keeper.instruction = order;
  team.tactics.passingStyle = style;
  const count = { short: 0, medium: 0, long: 0 };
  for (let i = 0; i < 600; i++) {
    const plan = api.planSimulationRestart(sim, sim.ball.restart);
    count[plan.kind]++;
  }
  return count;
}

test('career goal kicks vary and respond to keeper instructions and passing style', () => {
  const context = fixture();
  const neutral = samplePlans(context, 'balanced', 'Dengeli');
  const short = samplePlans(context, 'shortGK', 'Kısa');
  const long = samplePlans(context, 'longGK', 'Direkt');
  assert.ok(neutral.short > neutral.medium && neutral.medium > neutral.long && neutral.long > 70);
  assert.ok(short.short > neutral.short && short.long < neutral.long);
  assert.ok(long.long > neutral.long && long.short < neutral.short);
});

for (const teamId of ['user', 'opponent']) for (const direction of [-1, 1]) {
  test(`${teamId} ${direction}: actual short, medium and long goal kicks reach the appropriate lines`, () => {
    const context = fixture(teamId, direction), { api, sim, team, spot } = context;
    const restart = sim.ball.restart;
    const plans = {};
    for (let i = 0; i < 100 && Object.keys(plans).length < 3; i++) {
      const plan = api.planSimulationRestart(sim, restart);
      plans[plan.kind] = plan;
    }
    assert.deepEqual(Object.keys(plans).sort(), ['long', 'medium', 'short']);
    for (const [kind, plan] of Object.entries(plans)) {
      assertGoalKickRelease({ api, sim, team, spot }, kind, plan);
    }
  });
}

function assertGoalKickRelease({ api, sim, team, spot }, kind, plan) {
  const copy = api.restoreSimulation(api.snapshotSimulation(sim));
  copy.ball.restart.delivery = plan;
  const receiver = team.players.find(player => player.id === plan.receiverId);
  assert.equal(receiver.line, { short: 'defence', medium: 'midfield', long: 'attack' }[kind]);
  assert.ok((plan.target.x - spot.x) * team.direction > 0);
  for (let tick = 0; tick < 1000 && copy.ball.restart; tick++) api.stepSimulation(copy);
  assert.equal(copy.ball.restart, null, 'restart must release');
  const event = copy.events.find(event => event.type === 'goalKick');
  const pass = copy.events.find(event => event.type === 'pass');
  assert.equal(event.kind, kind);
  assert.equal(pass.toId, receiver.id);
  assert.equal(pass.lofted, kind === 'long');
  assert.equal(copy.ball.heldBy, null);
  assert.equal(copy.ball.ownerId, null);
  assert.equal(copy.ball.verticalVelocity > 0, kind === 'long');
  const [minimum, maximum] = { short: [8, 22], medium: [23, 38], long: [39, 65] }[kind];
  assert.ok(pass.distance >= minimum - .01 && pass.distance <= maximum + .01);
  assert.ok(Math.abs(pass.distance - Math.hypot(plan.target.x - spot.x, plan.target.y - spot.y)) < 0.01);
}

test('manual career goal kick waits and honours the chosen aim and power', () => {
  const { api, sim, keeper } = fixture();
  keeper.instruction = 'longGK';
  const session = api.careerControl(api.M);
  session.manual = true;
  for (let i = 0; i < 1000 && !session.waiting; i++) api.stepDerby(session);
  assert.equal(session.waiting, 'goalKick');
  assert.equal(session.selectedId, keeper.id);
  assert.equal(sim.ball.restart.delivery.kind, 'short');
  api.stepDerby(session, { action: 'pass', kind: 'normal', power: .2, x: 1, y: 0 });
  for (let i = 0; i < 100 && sim.ball.restart; i++) api.stepDerby(session);
  assert.equal(sim.ball.restart, null);
  const pass = sim.events.find(event => event.type === 'pass');
  assert.equal(pass.lofted, false);
  assert.ok(pass.toPos.x > pass.fromPos.x);
  assert.ok(Math.abs(pass.toPos.y - pass.fromPos.y) < .01);
});

test('a planned goal kick survives saving during the approach without rerolling the delivery', () => {
  const { api, sim } = fixture();
  api.stepSimulation(sim);
  const plan = JSON.stringify(sim.ball.restart.delivery), rng = sim.rngState;
  const restored = api.restoreSimulation(api.snapshotSimulation(sim));
  for (let i = 0; i < 3 && sim.ball.restart; i++) {
    api.stepSimulation(sim);
    api.stepSimulation(restored);
    assert.equal(JSON.stringify(sim.ball.restart.delivery), plan);
    assert.equal(sim.rngState, rng);
  }
  for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
  for (let i = 0; i < 1000 && restored.ball.restart; i++) api.stepSimulation(restored);
  assert.deepEqual(api.readSimulation(restored), api.readSimulation(sim));
});

test('a dismissed intended receiver is replaced before the goal kick', () => {
  const { api, sim, team } = fixture();
  api.stepSimulation(sim);
  const original = sim.ball.restart.delivery.receiverId;
  team.players.find(player => player.id === original).sentOff = true;
  api.stepSimulation(sim);
  assert.notEqual(sim.ball.restart.delivery.receiverId, original);
  for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
  assert.equal(sim.ball.restart, null);
  assert.notEqual(sim.events.find(event => event.type === 'pass').toId, original);
});

test('switching to Player mode during an automatic goal kick restores manual control', () => {
  const { api, sim, keeper } = fixture();
  api.stepSimulation(sim);
  assert.ok(sim.ball.restart.delivery.receiverId);
  const session = api.careerControl(api.M);
  session.manual = true;
  for (let i = 0; i < 1000 && !session.waiting; i++) api.stepDerby(session);
  assert.equal(session.waiting, 'goalKick');
  assert.equal(session.selectedId, keeper.id);
  assert.equal(sim.ball.restart.delivery.receiverId, undefined);
  assert.equal(sim.events.some(event => event.type === 'pass'), false);
});
