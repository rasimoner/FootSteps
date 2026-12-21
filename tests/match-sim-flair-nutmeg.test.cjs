const test = require('node:test');
const assert = require('node:assert/strict');
const { skillFixture } = require('./support/ground-skills.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

for (const direction of [-1, 1]) {
  test(`flairnutmeg passes physically between the real jockey boots, direction ${direction}`, async t => {
    const result = await traceNutmeg(direction);
    assert.equal(result.crossed, true, 'a named nutmeg needs a real passage rather than a normal cut');
    assert.ok(result.simulation.events.some(e => e.type === 'skill' && e.kind === 'flairnutmeg' && !e.observed));
    assert.ok(result.around, 'carrier actually runs to the side of the defender');
    assert.equal(result.regained, true, 'complete flair event needs legitimate recovery');
    assert.ok(result.heel < .3 && result.backward, 'the backward-facing heel makes the actual touch');
    t.diagnostic(`Heel gap: ${result.heel.toFixed(3)} m`);
  });
}

async function traceNutmeg(direction) {
  const fixture = skillFixture(direction), { api, simulation, owner, defender } = fixture;
  const scene = await sceneFixture(), game = loadGame({ quiet: true });
  squareFlairDefender(fixture);
  assert.equal(api.beginSimulationGroundSkill(simulation, owner, { kind: 'flairnutmeg', defenderId: defender.id }), true);
  const result = { crossed: false, heel: Infinity, backward: false, around: false, regained: false, previous: null, simulation };
  for (let tick = 0; tick < 45; tick++) {
    api.stepSimulation(simulation);
    const actors = drawNutmeg(fixture, { scene, game });
    observeFlairProgress(result, fixture);
    if (!simulation.ball.carry?.skill) break;
    observeNutmegGap(result, fixture, actors);
    observeHeel(result, fixture, actors);
  }
  return result;
}

function observeFlairProgress(result, { simulation, owner }) {
  if (result.crossed && simulation.ball.carry?.skill?.phase === 3) result.around = true;
  if (result.crossed && simulation.ball.ownerId === owner.id) result.regained = true;
}

function observeHeel(result, { simulation, owner, direction }, actors) {
  const carry = simulation.ball.carry;
  if (carry.touchTick !== simulation.tick) return;
  const foot = actors.attacker.bones[carry.skill.side < 0 ? 'LeftFoot' : 'RightFoot'].getWorldPosition(actors.ball.clone());
  result.heel = foot.distanceTo(actors.ball);
  result.backward = Math.cos(owner.heading) * direction < -.7;
}

function drawNutmeg({ api, simulation, owner, defender }, { scene, game }) {
  const before = plain(api.snapshotSimulation(simulation));
  const frame = game.api.sampleSimulationScene({ frame: game.api.captureSimulationFrame(simulation) }, { immediate: true }); scene.actors.apply(frame);
  assert.deepEqual(plain(api.snapshotSimulation(simulation)), before);
  const actor = scene.runtime.players.find(p => p.id === defender.id);
  const attacker = scene.runtime.players.find(p => p.id === owner.id);
  assert.equal(attacker.model.position.x, owner.position.x); assert.equal(attacker.model.position.z, owner.position.y);
  return { attacker, ball: new scene.THREE.Vector3().copy(frame.ball.position),
    left: actor.bones.LeftToeBase.getWorldPosition(new scene.THREE.Vector3()), right: actor.bones.RightToeBase.getWorldPosition(new scene.THREE.Vector3()) };
}

function observeNutmegGap(result, { simulation, defender, direction }, { ball, left, right }) {
  const relative = (ball.x - defender.position.x) * direction;
  if (result.previous < 0 && relative >= 0 && simulation.ball.height < .25) {
    assert.ok(ball.z > Math.min(left.z, right.z) && ball.z < Math.max(left.z, right.z), 'the actual ball crosses the actual boot gap');
    assert.notEqual(simulation.ball.ownerId, defender.id); result.crossed = true;
  }
  result.previous = relative;
}

function squareFlairDefender(fixture) {
  const { defender, direction } = fixture;
  defender.position.y = 0; defender.target = { ...defender.position };
  defender.motionMode = 'jockey'; defender.duel.state = 'jockey';
  defender.duel.nextPlanTick = 10; defender.heading = direction < 0 ? 0 : Math.PI;
}

test('flair is a distinct skilled choice and normal nutmeg stays available for a moving player', () => {
  const fixture = skillFixture(); squareFlairDefender(fixture);
  const { api, simulation, owner, defender } = fixture;
  assert.equal(api.chooseSimulationGroundSkill(simulation, owner).kind, 'flairnutmeg');
  owner.velocity.x = 1;
  assert.equal(api.chooseSimulationGroundSkill(simulation, owner).kind, 'nutmeg');
  owner.velocity.x = 0;
  owner.attributes.dribbling = owner.attributes.technique = 20;
  assert.equal(api.beginSimulationGroundSkill(simulation, owner, { kind: 'flairnutmeg', defenderId: defender.id }), false);
});

test('a standing challenge during the real turn can win the ball without a completed flair event', () => {
  const fixture = skillFixture(); squareFlairDefender(fixture);
  const { api, simulation, owner, defender } = fixture;
  assert.equal(api.beginSimulationGroundSkill(simulation, owner, { kind: 'flairnutmeg', defenderId: defender.id }), true);
  api.stepSimulation(simulation);
  const ball = { ...simulation.ball.position };
  defender.position = { x: ball.x + .3, y: ball.y };
  api.resolveSimulationTackle(simulation, { defenderId: defender.id, victimId: owner.id, kind: 'standing', from: { x: ball.x + .3, y: ball.y }, to: ball, speed: 3 });
  assert.equal(simulation.ball.ownerId, defender.id);
  assert.equal(simulation.ball.carry, null);
  assert.equal(simulation.events.some(e => e.type === 'skill' && e.kind === 'flairnutmeg'), false);
});

for (const cut of [4, 15, 24]) test('flair save resumes physical route and RNG from step ' + cut, () => {
  const fixture = skillFixture(); squareFlairDefender(fixture);
  const { api, simulation, owner, defender } = fixture;
  assert.equal(api.beginSimulationGroundSkill(simulation, owner, { kind: 'flairnutmeg', defenderId: defender.id }), true);
  for (let i = 0; i < cut; i++) api.stepSimulation(simulation);
  const restored = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(simulation))));
  for (let i = 0; i < 40; i++) { api.stepSimulation(simulation); api.stepSimulation(restored); }
  assert.deepEqual(plain(api.readSimulation(restored)), plain(api.readSimulation(simulation)));
});
