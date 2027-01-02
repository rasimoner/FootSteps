const assert = require('node:assert/strict');
const { test } = require('node:test');
const { sceneFixture } = require('./support/simulation-scene.cjs');

const FRAME_SECONDS = 1 / 60, PACE = 3.5, DEGREES = 180 / Math.PI, ARMS = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'];

/* Runs backwards for a while and then turns round without slowing down, as somebody does after a shot, and gives how far each
   part of his arms turns from one picture to the next. */
async function turnRoundOnTheRun() {
  const { runtime, actors } = await sceneFixture(), turns = [], BACKWARDS_SECONDS = 0.6, TURN_SECONDS = 0.5;
  let last = null;
  for (let seconds = 0; seconds < 2; seconds += FRAME_SECONDS) {
    const turned = Math.min(1, Math.max(0, (seconds - BACKWARDS_SECONDS) / TURN_SECONDS));
    actors.apply({ physicsTime: 10 + seconds, phase: 'playing', contacts: [], ball: { position: { x: -30, y: 0.11, z: 0 }, velocity: { x: 0, y: 0, z: 0 } },
      players: [{ id: 'nine', teamId: 'user', slot: 'ST', position: { x: PACE * seconds, y: 0, z: 0 }, velocity: { x: PACE, y: 0, z: 0 }, heading: -Math.PI / 2 + Math.PI * turned, number: 9, motionMode: 'running', duel: {}, keeper: {} }] });
    const [actor] = runtime.players, now = ARMS.map(name => actor.bones[name].quaternion.clone());
    if (last && seconds > 0.3) turns.push(...now.map((turn, index) => turn.angleTo(last[index]) * DEGREES));
    last = now;
  }
  return turns;
}

test('whoever turns round on the run does not change his arms over in one picture', async () => {
  const farthest = Math.max(...await turnRoundOnTheRun());
  assert.ok(farthest < 25, `an arm turns ${farthest} degrees from one picture to the next`);
});
