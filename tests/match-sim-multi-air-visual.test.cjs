const test = require('node:test');
const assert = require('node:assert/strict');
const { nightSkillRecording } = require('./support/night-skill-recordings.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { loadGame } = require('./support/game.cjs');

for (const direction of [-1, 1]) {
  test('rainbow gathers between opposite boots, lifts both heels together and releases from behind: ' + direction, async () => {
    const { samples, swing, support } = await animationSamples('rainbow', direction);
    const at = time => samples.get(time);
    assert.ok(at(.1)[swing][1] > .16 && at(.2)[swing][1] > .16, 'first sole gathers ball underfoot');
    assert.ok(at(.2)[support][1] < .08, 'receiver heel is planted during the gather');
    assertPinch(at(.55), { swing, support, direction });
    assertPinch(at(.7), { swing, support, direction });
    assert.ok(at(.7).hips > at(.4).hips + .12, 'both heels lift with a body hop rather than a planted wrong-foot kick');
    assert.ok(at(.8)[swing][1] > .16 && at(.8)[support][1] > .23, 'both boots follow through after release');
    assert.ok(at(1.05)[support][1] < .24, 'heel recovers into the run');
    assert.ok(at(.4).lean > .11 && at(.7).lean > .18, 'torso shifts and leans forward during the lift');
  });

  test('juggle visibly executes two independent upward taps and one smooth recovery: ' + direction, async () => {
    const { samples, swing, support } = await animationSamples('juggle', direction);
    const at = time => samples.get(time);
    assert.ok(at(.2)[swing][1] > .25, 'first lift follows through');
    assert.ok(at(.3)[swing][1] < .10, 'foot retracts before the next tap');
    assert.ok(at(.5)[swing][1] > .55 && at(.6)[swing][1] > .50, 'second tap and follow-through');
    assert.ok(at(.5)[support][1] < .08 && at(.6)[support][1] < .08, 'balanced on the other foot');
    assert.ok(at(.8)[swing][1] < .24, 'second lift recovers into the running gait');
    assert.ok(at(.5).spread > .90, 'counterbalance at the second tap');
  });
}

async function animationSamples(kind, direction) {
  const record = nightSkillRecording(kind, direction), scene = await sceneFixture();
  const api = loadGame({ quiet: true }).api, samples = new Map();
  const skill = record.frames[0].ball.carry.skill;
  const swing = skill.side < 0 ? 'Left' : 'Right', support = swing === 'Left' ? 'Right' : 'Left';
  for (let i = 0; i <= 24; i++) {
    const time = i / 20, frame = interpolatedFrame(api, record, time);
    scene.actors.apply(api.careerScenePicture(frame, null));
    const actor = scene.runtime.players.find(item => item.id === record.keeperId);
    const source = frame.players.find(item => item.id === record.keeperId);
    assert.equal(actor.model.position.x, source.position.x);
    assert.equal(actor.model.position.z, source.position.z);
    samples.set(time, measuredPose(scene, actor, {direction, ball:frame.ball.position}));
  }
  return { samples, swing, support };
}

function interpolatedFrame(api, record, time) {
  const index = Math.max(0, record.frames.findIndex(frame => frame.physicsTime >= time));
  const current = record.frames[index], previous = record.frames[Math.max(0, index - 1)];
  return api.sampleSimulationScene({ frame: current, previousFrame: previous, accumulatorSeconds: time - previous.physicsTime });
}

function assertPinch(sample, { swing, support, direction }) {
  const front = sample[support + 'Heel'], back = sample[swing], ball = sample.ball;
  // The pinching rear toe and the other heel must straddle the real ball,
  // both raised. A single floating boot or a sequential toe scoop fails.
  assert.ok(back[1] > .12 && front[1] > .12);
  assert.ok((front[0] - ball[0]) * direction > .045 && (ball[0] - back[0]) * direction > .025);
  assert.ok(Math.hypot(...front.map((value, index) => value - ball[index])) < .26);
  assert.ok(Math.hypot(...back.map((value, index) => value - ball[index])) < .26);
  assert.ok(Math.abs(front[2] - back[2]) < .28);
}

function measuredPose({ THREE }, actor, { direction, ball }) {
  const at = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  return { Left: at('LeftToeBase').toArray(), Right: at('RightToeBase').toArray(), LeftHeel: at('LeftFoot').toArray(), RightHeel: at('RightFoot').toArray(),
    ball: [ball.x, ball.y, ball.z], hips: at('Hips').y,
    lean: (at('Head').x - at('Hips').x) * direction, spread: at('LeftHand').distanceTo(at('RightHand')) };
}
