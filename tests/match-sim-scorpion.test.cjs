const test = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./support/lab.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { planned, scorpionFixture } = require('./support/scorpion-fixture.cjs');

// Soon after that the striker throws himself at what comes off the keeper, and the replay would be of his goal.
const STEPS_BEFORE_THE_REBOUND = 6;

for (const direction of [-1, 1]) test(`actual keeper-plane scorpion redirects a looping shot without moving the root (${direction})`, async t => {
  const { api, sim, keeperId } = planned(direction);
  const scene = await sceneFixture(), before = [];
  for (let step = 0; step < 20; step++) {
    before.push(plain(api.captureSimulationFrame(sim)));
    api.stepSimulation(sim);
    if (sim.events.some(event => event.type === 'save' && event.kind === 'scorpion')) break;
  }
  const save = sim.events.find(event => event.type === 'save' && event.kind === 'scorpion');
  checkPhysicalSave({ save, sim, direction, keeperId });
  const frame = api.captureSimulationFrame(sim);
  const sample = api.sampleSimulationScene({ previousFrame: before.at(-1), frame, accumulatorSeconds: save.time - before.at(-1).physicsTime });
  scene.actors.apply(sample);
  const actor = scene.runtime.players.find(player => player.id === keeperId), ball = new scene.THREE.Vector3().copy(sample.ball.position);
  const heels = ['LeftFoot', 'RightFoot'].map(name => actor.bones[name].getWorldPosition(new scene.THREE.Vector3()));
  const heelGap = Math.min(...heels.map(heel => heel.distanceTo(ball)));
  assert.ok(heelGap < .3);
  t.diagnostic(`live heel gap ${heelGap.toFixed(3)}m`);
  assert.deepEqual(plain(save.fromPos), { x: 50 * direction, y: 0 });
  assert.equal(actor.model.position.x, save.fromPos.x);
  await checkReplay({ api, scene, sim, save, frames: [...before, plain(frame)], actor });
});

function checkPhysicalSave({ save, sim, direction, keeperId }) {
  assert.ok(save?.success && save.onTarget);
  assert.equal(sim.statistics.teams.away.saves, 1);
  assert.ok(sim.ball.velocity.x * direction < 0);
  assert.equal(sim.ball.heldBy, null);
  assert.equal(sim.ball.lastTouchId, keeperId);
}

function recordReplay({ api, scene, sim, frames }) {
  const ballObject = new scene.THREE.Object3D(), camera = new scene.THREE.PerspectiveCamera();
  const replay = scene.api.createSimulationReplay(scene.runtime, ballObject, camera);
  for (let step = 0; step < STEPS_BEFORE_THE_REBOUND; step++) { api.stepSimulation(sim); frames.push(plain(api.captureSimulationFrame(sim))); }
  for (let time = 0; time <= frames.at(-1).physicsTime; time += 1/30) {
    const index = frames.findIndex(item => item.physicsTime >= time);
    const previousFrame = frames[Math.max(0,index-1)];
    const draw = api.sampleSimulationScene({ previousFrame, frame: frames[index], accumulatorSeconds: time - previousFrame.physicsTime });
    scene.actors.apply(draw); ballObject.position.copy(draw.ball.position); replay.record(draw);
  }
  return { replay, ballObject };
}

function checkReplay({ api, scene, sim, save, frames, actor }) {
  const { replay, ballObject } = recordReplay({ api, scene, sim, frames });
  assert.equal(replay.start(), true);
  assert.equal(replay.metadata.kind, 'scorpion');
  const { start, end } = replay.metadata;
  replay.seek((save.time-start)/(end-start), 844/390);
  const contact = new scene.THREE.Vector3(save.toPos.x,save.height+.11,save.toPos.y);
  assert.ok(ballObject.position.distanceTo(contact)<.025);
  const gap = () => Math.min(...['LeftFoot','RightFoot'].map(name=>actor.bones[name].getWorldPosition(new scene.THREE.Vector3()).distanceTo(ballObject.position)));
  assert.ok(gap()<.3, `recorded heel gap ${gap()}m`);
  replay.seek(.1,844/390); replay.seek(.9,844/390);
  replay.seek((save.time-start)/(end-start),844/390);
  assert.ok(gap()<.3);
  replay.stop();
}

test('pending scorpion survives JSON checkpoint and unskilled keeper uses ordinary save path', () => {
  const { api, sim, seed } = planned(1);
  const normal = scorpionFixture(1, seed, { ineligible: true });
  assert.equal(normal.sim.events.find(event => event.type === 'shot').keeper.scorpion, undefined);
  for (let step = 0; step < 5; step++) api.stepSimulation(sim);
  const restored = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(sim))));
  for (let step = 0; step < 30; step++) { api.stepSimulation(sim); api.stepSimulation(restored); }
  assert.deepEqual(plain(api.snapshotSimulation(restored)), plain(api.snapshotSimulation(sim)));
});

test('a committed scorpion that misses the real ball does not receive a save', () => {
  const { api, sim } = planned(1);
  const cue = sim.events.find(event => event.type === 'shot').keeper.scorpion;
  while (!cue.committed) api.stepSimulation(sim);
  // Reproduce a late deviation in real flight, outside the actual heel window.
  sim.ball.position.y += .6;
  for (let step = 0; step < 10; step++) api.stepSimulation(sim);
  assert.equal(sim.events.some(event => event.type === 'save' && event.kind === 'scorpion'), false);
  assert.equal(sim.statistics.teams.away.saves, 0);
});
