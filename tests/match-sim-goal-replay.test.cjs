const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture, loadScene } = require('./support/simulation-scene.cjs');

test('first skip plays this goal exactly once, separate from an automatic star', async () => {
  const { createGoalReplaySequence } = await loadScene();
  const launches = [];
  const sequence = createGoalReplaySequence(goal => { launches.push(goal.time); return true; });
  const goal = { type: 'goal', time: 10 };
  const frame = { phase: 'goal', physicsTime: 10.3, contacts: [goal] };
  sequence.observe(frame, { allowed: true, recorded: true });
  assert.equal(sequence.canSkip, true);
  assert.deepEqual(launches, []);
  sequence.skip();
  assert.deepEqual(launches, [10]);
  assert.equal(sequence.canSkip, false);
  assert.equal(sequence.consumed(frame), true);
  sequence.observe({ ...frame, physicsTime: 11.9 }, { allowed: true, recorded: true });
  sequence.skip();
  assert.deepEqual(launches, [10]);
  sequence.observe({ ...frame, physicsTime: 21.9, contacts: [{ ...goal, time: 20 }] }, { allowed: true, recorded: true });
  assert.deepEqual(launches, [10, 20]);
});

test('goal presentations do not interrupt fast-forward or reopen on stale recordings', async () => {
  const { createGoalReplaySequence } = await loadScene();
  const sequence = createGoalReplaySequence(() => assert.fail('unexpected replay'));
  const frame = { phase: 'goal', physicsTime: 10.4, contacts: [{ type: 'goal', time: 10 }] };
  sequence.observe(frame, { allowed: false, recorded: true });
  assert.equal(sequence.canSkip, false);
  sequence.observe({ ...frame, phase: 'playing' }, { allowed: true, recorded: true });
  sequence.skip();
  assert.equal(sequence.canSkip, false);
  sequence.observe({ ...frame, physicsTime: 11.9 }, { allowed: true, recorded: false });
  assert.equal(sequence.canSkip, false);
});

test('goal replay ends at the goal line, not at the reset ball on the centre spot', async () => {
  const scene = await sceneFixture();
  const ball = new scene.THREE.Object3D();
  const camera = new scene.THREE.PerspectiveCamera();
  const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
  const goal = { type: 'goal', teamId: 'user', fromId: 'star', time: 2, toPos: { x: 52.5, y: 1 }, height: 0.3 };
  for (let tick = 0; tick <= 30; tick++) {
    const time = tick / 10;
    scene.runtime.S.t = time;
    ball.position.x = time < 2 ? 30 + tick : 0;
    replay.record({ physicsTime: time, contacts: time < 2 ? [] : [goal] });
  }
  assert.equal(replay.canStartGoal(goal), true);
  assert.equal(replay.startGoal(goal), true);
  assert.equal(replay.metadata.type, 'goal');
  replay.advance(10, 1.5);
  assert.equal(ball.position.x, 52.5);
  replay.stop();
  assert.equal(ball.position.x, 0);
});
