const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');
const { choice } = require('../src/data/goal-show.json');
const POSES = require('../src/assets/models/goal-celebration-poses.json');

const goal = (score, more = {}) => ({ teamId: 'user', score: { user: score[0], opponent: score[1] }, matchTime: 2400, time: 61.25, shotId: 40, ...more });
const ours = { ours: true, kind: 'placed', metresToBall: 20 };

test('the situation of a goal decides which celebrations suit it', async () => {
  const { situationOf } = await loadScene();
  assert.equal(situationOf(goal([1, 2]), { ...ours, metresToBall: 6 }), 'fetch');
  assert.equal(situationOf(goal([1, 2]), ours), 'behind', 'the ball is too far away to go and get it');
  assert.equal(situationOf(goal([2, 1], { matchTime: 5300 }), ours), 'lateWinner');
  assert.equal(situationOf(goal([2, 2], { matchTime: 5300 }), ours), 'lateEqualiser');
  assert.equal(situationOf(goal([1, 0]), { ...ours, kind: 'header' }), 'header');
  assert.equal(situationOf(goal([1, 0]), { ...ours, kind: 'bicycle' }), 'spectacular');
  assert.equal(situationOf(goal([4, 0]), ours), 'farAhead');
  assert.equal(situationOf(goal([1, 0]), ours), 'usual');
  assert.equal(situationOf({ ...goal([1, 2]), teamId: 'opponent' }, { ...ours, ours: false }), 'theirs');
});

test('the same goal is celebrated the same way, and nothing twice in a row', async () => {
  const { createCelebrationPicker } = await loadScene(), goals = Array.from({ length: 300 }, (_, index) => goal([1 + index % 3, index % 2], { time: 10 + index * 7.3, shotId: index }));
  const draw = () => { const picker = createCelebrationPicker(); return goals.map(each => picker.pick(each, ours)); }, first = draw();
  assert.deepEqual(draw(), first);
  assert.ok(first.every((kind, index) => kind !== first[index - 1]));
  for (const kind of new Set(first)) assert.ok(first.filter(drawn => drawn === kind).length <= 0.35 * first.length, `${kind} comes too often`);
});

test('the game does not repeat what the player has just picked himself', async () => {
  const { createCelebrationPicker } = await loadScene();
  for (let time = 1; time < 60; time++) {
    const picker = createCelebrationPicker();
    picker.remember('kneeSlide');
    assert.notEqual(picker.pick(goal([2, 1], { matchTime: 5300, time }), ours), 'kneeSlide');
  }
});

test('the buttons offer at least eight celebrations; up on the shot raises the arms and down slides', async () => {
  const { swipedCelebration, celebrationName } = await loadScene(), offered = Object.values(choice.swipes).flat().filter(Boolean);
  assert.equal(swipedCelebration('shoot', 0), 'raiseBothArms');
  assert.equal(swipedCelebration('shoot', 2), 'kneeSlide');
  assert.equal(swipedCelebration('pass', 0), null);
  assert.ok(new Set(offered).size >= 8);
  assert.equal(new Set(offered).size, offered.length, 'no celebration is on two swipes');
  for (const kind of [...offered, ...Object.values(choice.situations).flat()]) {
    assert.ok(celebrationName(kind), `${kind} has a name`);
    assert.ok(POSES[kind] || kind === 'fetchBall', `${kind} has poses`);
  }
});
