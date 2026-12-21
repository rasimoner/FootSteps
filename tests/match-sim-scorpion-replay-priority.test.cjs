const test = require('node:test');
const assert = require('node:assert/strict');
const { planned, scorpionFixture } = require('./support/scorpion-fixture.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

async function automaticReplay(fixture, makeMiss = false) {
  const { api, sim } = fixture, scene = await sceneFixture();
  const ball = new scene.THREE.Object3D(), camera = new scene.THREE.PerspectiveCamera();
  const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
  const plan = sim.events.find(event => event.type === 'shot').keeper.scorpion;
  let changed = false;
  for (let tick = 0; tick < 45; tick++) {
    const frame = api.captureSimulationFrame(sim), sample = api.sampleSimulationScene({ frame, accumulatorSeconds: 0 });
    scene.actors.apply(sample); ball.position.copy(sample.ball.position); replay.record(sample);
    if (replay.startAutomatic(sample.physicsTime, true)) return { kind: replay.metadata.kind, time: sample.physicsTime, plan };
    if (makeMiss && plan.committed && !changed) { sim.ball.position.y += 5; changed = true; }
    api.stepSimulation(sim);
  }
  assert.fail('Expected an automatic replay from the actual shot recording');
}

for (const direction of [-1, 1]) test(`actual scorpion takes priority over the pending chip replay at either goal (${direction})`, async () => {
  const replay = await automaticReplay(planned(direction));
  assert.equal(replay.kind, 'scorpion');
  assert.ok(replay.time >= replay.plan.contactTime + .8, 'waits for real post-contact replay frames');
});

test('the ordinary unplanned chip and a missed attempted scorpion still receive a chip replay', async () => {
  const fixture = planned(1);
  const ordinary = await automaticReplay(scorpionFixture(1, fixture.seed, { ineligible: true }));
  assert.equal(ordinary.kind, 'chip');
  assert.ok(ordinary.time <= 1, 'normal chip is not delayed');
  const missed = await automaticReplay(fixture, true);
  assert.equal(missed.kind, 'chip');
  assert.ok(missed.time >= missed.plan.contactTime, 'waits until the heel contact window is resolved');
  assert.ok(!fixture.sim.events.some(event => event.type === 'save' && event.kind === 'scorpion'));
});
