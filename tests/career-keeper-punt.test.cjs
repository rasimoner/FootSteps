const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function fixture({ manual = false, opponent = false, direction = 1, turn = 0 } = {}) {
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
  api.claimSimulationKeeperBall(sim, keeper);
  sim.tick += 40;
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

for (const manual of [false, true]) for (const direction of [-1, 1]) {
  test(`career punt falls before one physical strike: manual ${manual}, direction ${direction}`, () => {
    const { api, sim, keeper, receiver } = fixture({ manual, direction, opponent: !manual });
    assert.equal(sim.ball.heldBy, keeper.id);
    assert.equal(sim.events.some(e => e.type === 'keeperDistribution'), false);
    let descendingFrames = 0;
    for (let i = 0; i < 12 && sim.ball.heldBy != null; i++) {
      advance(api, sim);
      if (sim.ball.verticalVelocity >= 0) continue;
      descendingFrames++;
      assert.equal(Math.hypot(sim.ball.velocity.x, sim.ball.velocity.y), 0);
      assert.equal(api.captureSimulationFrame(sim).ball.heldBy, null, 'no glove anchor after drop');
    }
    const strikes = sim.events.filter(e => e.type === 'keeperDistribution');
    assert.ok(descendingFrames >= 2);
    assert.deepEqual(Array.from(strikes, e => e.kind), ['punt']);
    assert.ok(strikes[0].height < .4);
    assert.equal(sim.ball.heldBy, null);
    assert.equal(sim.ball.lastTouchId, keeper.id);
    assert.ok(sim.ball.velocity.x * direction > 0);
    assert.ok(sim.ball.verticalVelocity > 0);
    assert.equal(sim.events.filter(e => e.type === 'pass').length, 1);
    if (manual) assert.equal(strikes[0].toId, receiver.id);
  });
}

test('an active drop survives a simulation checkpoint without repeating the launch', () => {
  const { api, sim } = fixture({ manual: true });
  while (sim.ball.heldBy != null && sim.ball.verticalVelocity >= 0 && sim.tick < 50) advance(api, sim);
  assert.ok(sim.ball.verticalVelocity < 0);
  const restored = api.restoreSimulation(api.snapshotSimulation(sim));
  for (let i = 0; i < 10; i++) { advance(api, sim); advance(api, restored); }
  assert.deepEqual(api.snapshotSimulation(restored), api.snapshotSimulation(sim));
  assert.equal(restored.events.filter(e => e.type === 'keeperDistribution').length, 1);
});

for (const direction of [-1, 1]) test(`rig reaches the ball at keeper punt contact ${direction}`, async () => {
  const { sceneFixture } = require('./support/simulation-scene.cjs');
  const { api, sim, keeper } = fixture({ direction, manual: true });
  const scene = await sceneFixture();
  const ball = scene.THREE.Vector3;
  const world = (point, height = 0) => new ball(point.x, height, point.y);
  const radius = api.MATCH_SIM_DATA.ball.radius;
  const sample = () => {
    const frame = api.captureSimulationFrame(sim);
    frame.ball.position = world(frame.ball.position, frame.ball.height + radius);
    frame.ball.velocity = world(frame.ball.velocity);
    frame.players = frame.players.map(player => ({ ...player, position: world(player.position),
      velocity: world(player.velocity), heading: Math.PI / 2 - player.heading }));
    scene.actors.apply(frame);
    return frame;
  };
  sample();
  for (let step = 0; step < 12 && sim.ball.heldBy != null; step++) {
    advance(api, sim);
    sample();
  }
  const actor = scene.runtime.players.find(player => player.id === keeper.id);
  const center = world(sim.ball.position, sim.ball.height + radius);
  const distance = actor.bones.RightToeBase.getWorldPosition(new ball()).distanceTo(center);
  assert.ok(distance < .17, `ball-to-boot gap ${distance}`);
  assert.ok(actor.model.position.distanceTo(world(keeper.position)) < .01);
  verifySingleFollowThrough(scene, actor, sample());
});

function verifySingleFollowThrough(scene, actor, frame) {
  const toe = actor.bones.RightToeBase;
  const position = () => toe.getWorldPosition(new scene.THREE.Vector3());
  let previous = position();
  for (let index = 1; index <= 30; index++) {
    const seconds = index / 50;
    scene.actors.apply({ ...frame, physicsTime: frame.physicsTime + seconds });
    const point = position();
    assert.ok(point.y <= .82, `kick follow-through too high: ${point.y}`);
    assert.ok(point.distanceTo(previous) < .09, `boot pose jumps at ${seconds}s`);
    if (seconds > .19) assert.ok(point.y <= previous.y + .002, 'boot cannot rise again before landing');
    previous = point;
  }
  assert.ok(previous.y < .09, 'boot has landed before the body regains steering');
}


for (const direction of [-1, 1]) for (const manual of [false, true]) {
  test(`keeper faces the actual diagonal flight, direction ${direction}, manual ${manual}`, () => {
    const { api, sim, keeper } = fixture({ direction, manual, turn: Math.PI * direction, opponent: !manual });
    const limit = keeper.limits.turnRate * api.MATCH_SIM_DATA.clock.stepSeconds;
    for (let i = 0; i < 15 && sim.ball.heldBy != null; i++) {
      const before = keeper.heading;
      advance(api, sim);
      assert.ok(Math.abs(angleDifference(keeper.heading, before)) <= limit + 1e-8, 'no snapped turn');
    }
    assert.equal(sim.ball.heldBy, null);
    const flight = Math.atan2(sim.ball.velocity.y, sim.ball.velocity.x);
    assert.ok(Math.abs(angleDifference(keeper.heading, flight)) < 1e-7, 'body and launch heading agree');
    const drop = sim.events.find(event => event.type === 'keeperPuntDrop');
    assert.ok(drop.tick > 42, 'the ball stays in hand until the turn has finished');
  });
}

function angleDifference(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }

test('whole-match positioning cannot turn the keeper away during the drop or before contact', () => {
  const { api, sim, keeper } = fixture({ manual: true, turn: 2.2 });
  sim.match.phase = 'playing';
  sim.match.restart = null;
  sim.paused = false;
  const direction = sim.teams.find(team => team.id === keeper.teamId).direction;
  keeper.position = { x: -44 * direction, y: 0 };
  for (let i = 0; i < 15 && sim.ball.heldBy != null; i++) {
    keeper.nextDecisionTick = sim.tick;
    api.stepSimulation(sim);
  }
  assert.equal(sim.ball.heldBy, null);
  const flight = Math.atan2(sim.ball.velocity.y, sim.ball.velocity.x);
  assert.ok(Math.abs(angleDifference(keeper.heading, flight)) < 1e-7);
});

for (const direction of [-1, 1]) test(`the keeper completes the follow-through before turning ${direction}`, () => {
  const { api, sim, keeper } = fixture({ manual: true, direction });
  sim.match.phase = 'playing';
  sim.match.restart = null;
  sim.paused = false;
  for (let i = 0; i < 15 && sim.ball.heldBy != null; i++) api.stepSimulation(sim);
  const strike = sim.events.find(e => e.type === 'keeperDistribution');
  assert.ok(strike);
  const heading = keeper.heading, origin = { ...keeper.position };
  for (let i = 0; i < 6; i++) {
    keeper.nextDecisionTick = sim.tick;
    api.stepSimulation(sim);
    assert.ok(Math.abs(angleDifference(keeper.heading, heading)) < 1e-7, 'no pivot while the boot is up');
    assert.deepEqual({ ...keeper.position }, origin);
  }
  for (let i = 0; i < 4; i++) api.stepSimulation(sim);
  assert.ok(Math.abs(angleDifference(keeper.heading, heading)) > .05, 'normal positioning returns after landing');
});
