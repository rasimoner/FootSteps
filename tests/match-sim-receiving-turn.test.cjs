const test = require('node:test');
const assert = require('node:assert/strict');
const { receivingFixture } = require('./reproductions/receiving-turn-fixture.cjs');
const { plain } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function movingReceiver(direction, offset = .6) {
  const fixture = receivingFixture(direction);
  const { api, simulation, player, defender } = fixture;
  simulation.clock = api.createSimulationClock(420);
  player.velocity = { x: 0, y: 1.8 };
  defender.velocity = { x: -1.5 * direction, y: 0 };
  defender.position = { x: 31.8 * direction, y: offset };
  defender.target = { ...defender.position };
  defender.duel.nextTackleTick = 0;
  return fixture;
}

for (const direction of [-1, 1]) test(`a moving Bergkamp reception traverses actual opposite sides and regains the ball, direction ${direction}`, async t => {
  const fixture = movingReceiver(direction);
  await assertContactPose(fixture, t);
  assertRealRecovery(fixture);
});

async function assertContactPose({ api, simulation, player }, t) {
  const scene = await sceneFixture(), game = loadGame({ quiet: true });
  const previous = game.api.captureSimulationFrame(simulation);
  api.stepSimulation(simulation);
  const contact = simulation.events.find(event => event.type === 'firstTouch');
  assert.equal(contact.style, 'pirouette');
  const current = game.api.captureSimulationFrame(simulation);
  const frame = game.api.sampleSimulationScene({ previousFrame: previous, frame: current, accumulatorSeconds: contact.time }, {});
  const before = plain(api.snapshotSimulation(simulation)); scene.actors.apply(frame);
  const actor = scene.runtime.players.find(candidate => candidate.id === player.id);
  const ball = new scene.THREE.Vector3(contact.fromPos.x, contact.height + .11, contact.fromPos.y);
  const boot = Math.min(...['Left','Right'].map(side => actor.bones[side + 'ToeBase'].getWorldPosition(new scene.THREE.Vector3()).distanceTo(ball)));
  assert.ok(boot < .3, `real boot gap ${boot}`);
  assert.ok(new scene.THREE.Vector3().copy(frame.ball.position).distanceTo(ball) < .001);
  assert.deepEqual(plain(api.snapshotSimulation(simulation)), before);
  t.diagnostic(`First-touch boot gap ${boot.toFixed(3)} m`);
  const ankle = Math.min(...['Left','Right'].map(side => actor.bones[side + 'Foot'].getWorldPosition(new scene.THREE.Vector3()).distanceTo(ball)));
  assert.ok(ankle < .3, `ankle gap ${ankle}`); t.diagnostic(`Ankle gap ${ankle.toFixed(3)} m`);
}

function assertRealRecovery({ api, simulation, player, defender, direction }) {
  let ballCrossed = false, bodyCrossed = false;
  for (let i = 1; i < 35; i++) {
    api.stepSimulation(simulation);
    const ball = simulation.ball;
    if (!ball.ownerId && (ball.position.x - defender.position.x) * direction >= 0 && ball.position.y < defender.position.y - .25) ballCrossed = true;
    if (!ball.ownerId && (player.position.x - defender.position.x) * direction >= 0 && player.position.y > defender.position.y + .25) bodyCrossed = true;
    const completed = simulation.events.find(event => event.type === 'skill' && event.kind === 'pirouette' && !event.observed);
    if (completed) {
      assert.ok(ballCrossed && bodyCrossed);
      assert.equal(ball.ownerId, player.id);
      assert.ok((player.position.x - defender.position.x) * direction > 0);
      assert.equal(defender.role, 'recover', 'defender pursues the actual free ball');
      assert.ok(simulation.time < 3.2);
      return;
    }
  }
  assert.fail('a named pirouette requires genuine recovery');
}

test('stationary or wrong-side marker and unqualified receiver do not trigger a named move', () => {
  for (const fixture of [receivingFixture(), movingReceiver(1,-.6), movingReceiver(1)]) {
    const { api, simulation, player } = fixture;
    simulation.clock = api.createSimulationClock(420);
    if (fixture.defender.position.y === .6) player.attributes.firstTouch = 60;
    api.stepSimulation(simulation);
    assert.notEqual(simulation.events.find(event => event.type === 'firstTouch')?.style, 'pirouette');
  }
});

test('movement and ball path survive JSON restoration at three stages', () => {
  for (const tick of [1, 6, 15]) {
    const { api, simulation } = movingReceiver(1);
    for (let i = 0; i < tick; i++) api.stepSimulation(simulation);
    const restored = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(simulation))));
    for (let i = tick; i < 28; i++) { api.stepSimulation(simulation); api.stepSimulation(restored); }
    assert.deepEqual(plain(api.readSimulation(restored)), plain(api.readSimulation(simulation)));
  }
});

test('a faster legitimate defender wins the attempted move, without a named success', () => {
  const { api, simulation, defender } = movingReceiver(1);
  Object.assign(defender.attributes, { pace:100, acceleration:100, reactions:100, fitness:100 });
  defender.limits = api.playerMovementLimits(defender.attributes);
  for (let tick=0; tick<25 && simulation.ball.ownerId!==defender.id; tick++) api.stepSimulation(simulation);
  assert.equal(simulation.ball.ownerId, defender.id);
  assert.ok(simulation.events.some(event => event.type==='firstTouch' && event.style==='pirouette'));
  assert.ok(!simulation.events.some(event => event.type==='skill' && event.kind==='pirouette'));
});

test('a manually controlled receiver retains ordinary control; the move is an AI decision', () => {
  const { api, simulation, player } = movingReceiver(1);
  api.stepSimulation(simulation, undefined, { playerId:player.id, stick:{ x:0, y:1, strength:1 }, run:true, derby:true, career:true });
  assert.notEqual(simulation.events.find(event=>event.type==='firstTouch')?.style, 'pirouette');
});
