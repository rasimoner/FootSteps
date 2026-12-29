const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

// So far from its own goal a team lets the man on the ball be until he comes near.
const FAR_UP_METRES = 15;

function career(fixture, side, manual = false) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch();pauseLive();setCareerControl(M,${manual},()=>({}))`);
  const api = game.api, sim = api.M.simulation;
  const team = sim.teams.find(t => t.id === side), rival = sim.teams.find(t => t !== team);
  return { game, api, sim, team, rival };
}

function arrangeOwner(c, slot, instruction) {
  const { api, sim, team, rival } = c;
  for (const [index, p] of team.players.entries()) Object.assign(p, { position: { x: -15 * team.direction, y: (index - 5) * 4 } });
  for (const [index, p] of rival.players.entries()) Object.assign(p, { position: { x: 35 * team.direction, y: (index - 5) * 5 } });
  const owner = team.players.find(p => p.slot === slot);
  Object.assign(owner, { position: { x: -25 * team.direction, y: 12 }, heading: team.direction > 0 ? 0 : Math.PI, velocity: { x: 0, y: 0 } });
  sim.match.phase = 'playing';
  api.placeSimulationBall(sim, { position: { ...owner.position }, teamId: team.id, ownerId: owner.id });
  api.commandSimulationInstruction(sim, { teamId: team.id, playerId: owner.id, key: instruction });
  return owner;
}

function carryPlan(options, slot, instruction) {
  const c = career(options.fixture, options.side, options.manual);
  const owner = arrangeOwner(c, slot, instruction);
  const before = c.sim.rngState;
  const plan = c.api.evaluateSimulationOwnerOptions(c.sim, owner);
  assert.equal(c.sim.rngState, before);
  return { score: plan.dribble.score, target: { ...plan.dribble.target }, safety: plan.dribble.safeSeconds, pass: plan.pass.score, shot: plan.shot.score };
}

function arrangeDefence(c, instruction, extra = {}) {
  const { api, sim, team, rival } = c, actor = team.players.find(p => p.slot === (extra.defender ? 'LCB' : 'LCM'));
  const owner = rival.players.find(p => p.slot === 'ST');
  for (const p of team.players) Object.assign(p, { position: { x: 45 * team.direction, y: 25 }, role: 'block', nextDecisionTick: 0 });
  for (const p of rival.players) p.position = { x: -30 * team.direction, y: -25 };
  owner.position = { x: FAR_UP_METRES * team.direction, y: 0 };
  team.tactics.press = 'Normal'; sim.match.phase = 'playing';
  api.placeSimulationBall(sim, { position: { ...owner.position }, teamId: rival.id, ownerId: owner.id });
  team.phase = 'defending'; team.phaseSinceTick = sim.tick; api.updateSimPhase(sim, team);
  actor.position = { x: (FAR_UP_METRES - team.pressTriggerDistance - (extra.offset ?? 0.25)) * team.direction, y: 0 };
  api.commandSimulationInstruction(sim, { teamId: team.id, playerId: actor.id, key: instruction });
  actor.nextDecisionTick = 0;
  if (extra.manual) api.careerControl(api.M).selectedId = actor.id;
  return actor;
}

for (const fixture of [0, 1]) for (const side of ['user','opponent']) for (const manual of [false,true]) {
  test(`individual on-ball preferences affect autonomous choices, fixture ${fixture}, ${side}, manual mode ${manual}`, () => {
    const options = { fixture, side, manual };
    const normal = carryPlan(options, 'RW', 'balanced');
    const wide = carryPlan(options, 'RW', 'wide'), inside = carryPlan(options, 'RW', 'inside');
    const back = carryPlan(options, 'RB', 'stay'), normalBack = carryPlan(options, 'RB', 'balanced');
    assert.ok(wide.score > normal.score && inside.score > normal.score);
    assert.ok(back.score < normalBack.score);
    assert.equal(wide.safety, normal.safety);
    assert.deepEqual([wide.target, inside.target], [normal.target, normal.target], 'route physics and safety stay intact');
    assert.equal(wide.pass, normal.pass);
    assert.equal(wide.shot, normal.shot);
  });
  test(`individual pressing changes eligible primary choice, fixture ${fixture}, ${side}, manual mode ${manual}`, () => {
    const normal = career(fixture, side, manual), normalActor = arrangeDefence(normal, 'balanced');
    normal.api.updateOffBallDecisions(normal.sim, normal.team);
    assert.notEqual(normalActor.role, 'press');
    for (const order of ['press','step']) {
      const c = career(fixture, side, manual), actor = arrangeDefence(c, order);
      c.api.updateOffBallDecisions(c.sim, c.team);
      assert.equal(actor.role, 'press');
      assert.equal(c.team.players.filter(p => p.role === 'press').length, 1);
    }
  });
}

test('individual press does not force a deep defender out or override a manually controlled player or keeper possession', () => {
  for (const extra of [{ defender: true }, { manual: true }, { offset: 8 }]) {
    const c = career(0, 'user', extra.manual), actor = arrangeDefence(c, 'press', extra);
    c.api.updateOffBallDecisions(c.sim, c.team, extra.manual ? actor.id : undefined);
    assert.notEqual(actor.role, 'press');
  }
  const c = career(0, 'user'), actor = arrangeDefence(c, 'press');
  c.sim.ball.heldBy = c.rival.players.find(p => p.slot === 'GK').id;
  c.api.updateOffBallDecisions(c.sim, c.team);
  assert.notEqual(actor.role, 'press');
});

test('reference mode keeps prior decisions, and manual steering is not converted into an autonomous order', () => {
  const c = career(0, 'user', true);
  const owner = arrangeOwner(c, 'RW', 'wide');
  c.sim.clock.model = 'reference';
  const wide = c.api.evaluateSimulationOwnerOptions(c.sim, owner).dribble.score;
  c.api.commandSimulationInstruction(c.sim, { teamId: c.team.id, playerId: owner.id, key: 'balanced' });
  assert.equal(c.api.evaluateSimulationOwnerOptions(c.sim, owner).dribble.score, wide);
  const ref = career(0, 'user'), actor = arrangeDefence(ref, 'press');
  ref.sim.clock.model = 'reference'; ref.api.updateOffBallDecisions(ref.sim, ref.team);
  assert.notEqual(actor.role, 'press');
  function manualPosition(instruction) {
    const actual = career(0, 'user', true);
    const player = arrangeOwner(actual, 'RB', instruction);
    const control = actual.api.careerControl(actual.api.M);
    Object.assign(control, { manual: true, selectedId: player.id });
    actual.api.resumeLive();
    for (let i = 0; i < 5; i++) actual.api.stepDerby(control, { x: actual.team.direction, y: 0, run: true });
    return { ...player.position };
  }
  assert.deepEqual(manualPosition('stay'), manualPosition('balanced'));
});

test('the instructions switch real borderline autonomous choices without changing travel targets', () => {
  const c = career(0, 'user');
  for (const [slot, order, dy, before, after] of [['RW','wide',5,'pass','dribble'], ['RB','stay',10,'dribble','pass']]) {
    const owner = arrangeOwner(c, slot, 'balanced');
    for (const [index, player] of c.team.players.entries()) player.position = { x: -30, y: (index - 5) * 5 };
    for (const [index, player] of c.rival.players.entries()) player.position = { x: 35, y: (index - 5) * 4 };
    owner.position = { x: -25, y: 12 };
    c.team.players.find(player => player.slot === 'LCM').position = { x: -10, y: 12 + dy };
    c.api.placeSimulationBall(c.sim, { position: { ...owner.position }, teamId: c.team.id, ownerId: owner.id });
    assert.equal(c.api.evaluateSimulationOwnerOptions(c.sim, owner).selected, before);
    c.api.commandSimulationInstruction(c.sim, { teamId: c.team.id, playerId: owner.id, key: order });
    assert.equal(c.api.evaluateSimulationOwnerOptions(c.sim, owner).selected, after);
  }
});

test('wing encouragement never boosts an unsafe route', () => {
  const c = career(0, 'user');
  const owner = arrangeOwner(c, 'RW', 'wide');
  assert.equal(c.api.careerCarryPreference(c.sim, owner, { safeSeconds: -1 }), 0);
});

test('a nearby instructed defender may step up but does not create an extra primary presser', () => {
  function primary(order) {
    const c = career(0, 'user'), actor = arrangeDefence(c, order, { defender: true });
    const teammate = c.team.players.find(p => p.slot === 'LCM');
    actor.position = { x: (FAR_UP_METRES - 5.8) * c.team.direction, y: 0 };
    teammate.position = { x: (FAR_UP_METRES - 5) * c.team.direction, y: 0 }; teammate.nextDecisionTick = 0;
    c.api.updateOffBallDecisions(c.sim, c.team);
    const pressers = c.team.players.filter(p => p.role === 'press');
    assert.equal(pressers.length, 1);
    return pressers[0].slot;
  }
  assert.equal(primary('balanced'), 'LCM');
  assert.equal(primary('step'), 'LCB');
});

test('a restored instruction retains its effect without any new save field', () => {
  const c = career(0, 'user'), owner = arrangeOwner(c, 'RB', 'stay');
  const expected = c.api.evaluateSimulationOwnerOptions(c.sim, owner).dribble.score;
  c.api.save();
  const { api } = loadGame({ quiet: true, storage: new Map(c.game.storage) });
  const player = api.M.simulation.teams.find(t => t.id === 'user').players.find(p => p.id === owner.id);
  assert.equal(player.instruction, 'stay');
  assert.equal(api.evaluateSimulationOwnerOptions(api.M.simulation, player).dribble.score, expected);
});
