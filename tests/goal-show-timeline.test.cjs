const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadScene } = require('./support/simulation-scene.cjs');
const { timing } = require('../src/data/goal-show.json');

const FRAME_SECONDS = 1 / 60;

// Lets it run until something holds, and says after how many seconds that was.
function runUntil(timeline, holds, seconds = 20) {
  while (timeline.age < seconds && !holds(timeline)) timeline.advance(FRAME_SECONDS);
  return timeline.age;
}

test('the ball is seen in the net before the picture is cut', async () => {
  const { createGoalShowTimeline } = await loadScene();
  for (const ours of [true, false]) {
    const seconds = runUntil(createGoalShowTimeline({ ours, isChosen: false }), ({ part }) => part !== 'live');
    assert.ok(seconds >= 0.6 && seconds <= 0.8, `cut after ${seconds} s`);
  }
});

test('a ball that only rolls over the line is seen all the way into the net, and the scorer close by after that', async () => {
  const { createGoalShowTimeline } = await loadScene();
  for (const ours of [true, false]) {
    const timeline = createGoalShowTimeline({ ours, isChosen: false, netSeconds: 1.2 }), cutsAt = runUntil(timeline, ({ part }) => part !== 'live'), until = runUntil(timeline, ({ part }) => part !== 'celebration');
    assert.ok(cutsAt >= 1.2 && cutsAt < 1.25, `cut after ${cutsAt} s`);
    assert.ok(until - cutsAt >= 0.99, `he is seen for ${until - cutsAt} s`);
  }
});

test('the player has one to two seconds to choose, and what he picks begins at once', async () => {
  const { createGoalShowTimeline } = await loadScene(), timeline = createGoalShowTimeline({ ours: true, isChosen: true });
  const from = runUntil(timeline, ({ isChoosing }) => isChoosing), until = runUntil(timeline, ({ isChoosing }) => !isChoosing);
  assert.ok(until - from >= 1 && until - from <= 2, `he has ${until - from} s`);
  const quick = createGoalShowTimeline({ ours: true, isChosen: true });
  runUntil(quick, ({ age }) => age >= 0.9);
  quick.choose();
  assert.ok(quick.isActing);
  assert.ok(!quick.isChoosing, 'he chooses once');
});

test('nobody is asked when the other team scores', async () => {
  const { createGoalShowTimeline } = await loadScene(), timeline = createGoalShowTimeline({ ours: false, isChosen: true });
  let asked = false;
  runUntil(timeline, ({ isChoosing, part }) => { asked ||= isChoosing; return part === 'replay'; });
  assert.equal(asked, false);
});

test('everything before the replay leaves room for it in the time a goal may take', async () => {
  const { createGoalShowTimeline } = await loadScene(), { replay } = require('../src/data/goal-show.json');
  for (const [ours, most] of [[true, 11], [false, 7]]) for (const isChosen of [true, false]) for (const netSeconds of [0, 5]) {
    const before = runUntil(createGoalShowTimeline({ ours, isChosen, netSeconds }), ({ part }) => part === 'replay'), longest = replay.totalSeconds[ours ? 'ours' : 'theirs'][1];
    assert.ok(before + longest <= most, `${before} s and a replay of ${longest} s`);
  }
});

test('a press passes what is on, but not in the very moment of the goal', async () => {
  const { createGoalShowTimeline } = await loadScene(), timeline = createGoalShowTimeline({ ours: true, isChosen: true });
  timeline.advance(timing.skipGuardSeconds / 2);
  timeline.skip();
  assert.equal(timeline.part, 'live');
  timeline.advance(1);
  timeline.skip();
  assert.equal(timeline.part, 'replay');
  timeline.skip();
  assert.ok(timeline.isOver);
});
