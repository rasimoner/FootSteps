const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture, plain } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function controlledTouch(height, { from = { x: .1, y: 0 }, velocity = { x: 3, y: 0 }, verticalVelocity = height ? -.5 : 0 } = {}) {
  const { api, simulation } = labFixture({ seed: 731 });
  const player = simulation.teams[0].players.at(-1);
  simulation.match.enabled = false;
  simulation.match.phase = 'playing';
  simulation.time = simulation.physicsTime = .1;
  simulation.tick = 1;
  player.position = { x: 0, y: 0 };
  player.velocity = { x: 0, y: 0 };
  player.heading = 0;
  player.attributes.firstTouch = player.attributes.technique = 100;
  const before = { position: from, velocity, height, verticalVelocity };
  const after = api.predictSimulationBall(before, .1);
  Object.assign(simulation.ball, after, { ownerId: null, carry: null, flight: null });
  api.controlSimulationBall(simulation, { player, previous: player.position, fraction: 1 }, { before, after });
  return { api, simulation, player, touching: after };
}

for (const [height, kind] of [[.5, 'foot'], [.75, 'thigh'], [1.2, 'chest'], [1.75, 'head']]) {
  test(`${kind} control keeps the real contact point and descends over physical time`, () => {
    const { api, simulation, player, touching } = controlledTouch(height);
    const event = simulation.events.find(event => event.type === 'firstTouch');
    assert.equal(event.kind, kind);
    assert.equal(simulation.ball.ownerId, player.id);
    assert.equal(simulation.ball.height, touching.height);
    assert.deepEqual(plain(simulation.ball.position), plain(touching.position));
    const rng = simulation.rngState;
    for (let index = 0; index < 20; index++) {
      const previous = simulation.ball.height;
      simulation.time += .05;
      api.followSimulationBallOwner(simulation);
      assert.ok(simulation.ball.height <= previous);
      assert.ok(previous - simulation.ball.height < .4);
      assert.ok(Math.hypot(simulation.ball.position.x - player.position.x, simulation.ball.position.y - player.position.y) <= api.MATCH_SIM_DATA.ball.controlRadius);
    }
    assert.equal(simulation.ball.height, 0);
    assert.equal(simulation.ball.control, null);
    assert.equal(simulation.rngState, rng);
  });
}

test('a high ball he can reach already comes on to his body and is taken with what it meets there', () => {
  const { api, simulation, touching } = controlledTouch(1.7, { from: { x: 2, y: .1 }, velocity: { x: -9, y: 0 }, verticalVelocity: -2.5 }), { met, kind } = simulation.events.find(event => event.type === 'firstTouch');
  assert.equal(simulation.ball.ownerId != null, true, 'it is his at once');
  assert.ok(touching.position.x > 1 && Math.hypot(met.position.x, met.position.y) < .3, 'it meets him at his body');
  assert.equal(kind, 'chest', 'though it was as high as his head when he got to it');
  const { time: since } = simulation;
  while (simulation.time < met.time - .02) {
    simulation.time += .01;
    api.followSimulationBallOwner(simulation);
    const flown = api.predictSimulationBall(touching, simulation.time - since);
    assert.deepEqual(plain(simulation.ball.position), plain(flown.position), 'until then it is on its own way');
    assert.equal(simulation.ball.height, flown.height);
  }
  const [contact] = plain(loadGame({ quiet: true }).api.captureSimulationFrame(simulation).contacts).filter(({ type }) => type === 'firstTouch');
  assert.deepEqual([contact.time, contact.height, contact.fromPos], [met.time, met.height, plain(met.position)], 'and there he is seen to take it');
});

test('a high ball that would pass beside him he gets at once', () => {
  const { simulation } = controlledTouch(1.4, { from: { x: 1.4, y: .9 }, velocity: { x: -8, y: 0 } });
  assert.equal(simulation.events.find(event => event.type === 'firstTouch').met, undefined);
});

test('ground possession changes keep contact coordinates and converge without a foot-offset teleport', () => {
  const { api, simulation, player, touching } = controlledTouch(0);
  assert.deepEqual(plain(simulation.ball.position), plain(touching.position));
  const before = plain(simulation.ball);
  api.followSimulationBallOwner(simulation);
  assert.deepEqual(plain(simulation.ball), before, 'drawing or following the same instant is idempotent');
  simulation.time += .05;
  api.followSimulationBallOwner(simulation);
  assert.ok(Math.abs(simulation.ball.position.x - touching.position.x) < .1);
  assert.equal(simulation.ball.ownerId, player.id);
});

test('an airborne receiver cannot erase height by selecting a pass, carry or shot before landing', () => {
  for (const selected of ['pass', 'dribble', 'shot']) {
    const { api, simulation, player } = controlledTouch(1.2);
    simulation.ownerDecision.selected = selected;
    const rng = simulation.rngState;
    api.finishSimulationOwnerStep(simulation);
    assert.throws(() => api.requestSimulationShot(simulation), /foot ball/);
    assert.ok(simulation.ball.height > 1);
    assert.equal(simulation.ball.ownerId, player.id);
    assert.equal(simulation.ball.shot, null);
    assert.equal(simulation.ball.carry, null);
    assert.equal(simulation.rngState, rng);
  }
});

test('chest and head contacts select distinct old rig animations without moving roots or ball', async () => {
  const fixture = await sceneFixture();
  for (const [kind, height] of [['chest', 1.2], ['head', 1.7]]) {
    const frame = { physicsTime: height, players: [{ id: 1, teamId: 'home', number: 9, slot: 'ST', position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 }, heading: 0, keeper: {}, duel: {} }],
    ball: { position: { x: 0, y: height + .11, z: .35 }, velocity: { x: 0, y: 0, z: 0 }, ownerId: 1 },
    contacts: [{ type: 'firstTouch', time: height, toId: 1, height, kind, success: true }] };
    const before = JSON.stringify(frame);
    fixture.actors.apply(frame);
    const actor = fixture.runtime.players[0];
    assert.equal(kind === 'head' ? actor.motion?.name : actor.act?.name, kind === 'head' ? 'header' : 'chest');
    assert.equal(actor.pos.x, 0);
    assert.equal(actor.pos.z, 0);
    assert.equal(JSON.stringify(frame), before);
  }
});

test('a ball at the height of his thigh comes down on that, with his shin hanging from the knee he has lifted', async () => {
  const fixture = await sceneFixture(), { actors, runtime, THREE } = fixture, height = .75, ball = { x: 0, y: height + .11, z: .35 }, taken = 1;
  const frameAt = time => ({ physicsTime: time, players: [{ id: 1, teamId: 'home', number: 9, slot: 'ST', position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, heading: 0, keeper: {}, duel: {} }],
    ball: { position: { ...ball, y: ball.y + (taken - time) * 3 }, velocity: { x: 0, y: -3, z: 0 }, ownerId: null, touch: { playerId: 1, time: taken, position: ball } }, contacts: [] });
  for (let time = taken - .2; time < taken - 1e-6; time += 1 / 60) actors.apply(frameAt(time));
  actors.apply(frameAt(taken - 1e-6));
  const { bones } = runtime.players[0], at = name => bones[name].getWorldPosition(new THREE.Vector3());
  const side = ['Left', 'Right'].toSorted((one, other) => at(`${other}Leg`).y - at(`${one}Leg`).y)[0], knee = at(`${side}Leg`), centre = new THREE.Vector3(ball.x, ball.y, ball.z);
  assert.ok(knee.y > .6 && knee.y < ball.y, `his knee is at ${knee.y.toFixed(2)} m`);
  assert.ok(knee.distanceTo(centre) < .22, `the ball is ${knee.distanceTo(centre).toFixed(2)} m from it`);
  assert.ok(at(`${side}Foot`).y < knee.y - .25, 'his shin hangs down');
});
