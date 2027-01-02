const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');

const event = (type, time, more = {}) => ({ type, time, physicsTime: time, teamId: 'user', success: true, ...more });
const goalAfter = (events, { shot, assistId = null }) => {
  const log = [...events, event('shot', 20, { fromId: 9, style: 'placed', power: 20, success: null, ...shot })];
  return [log, event('goal', 20.5, { fromId: 9, assistId, shotId: log.length - 1 })];
};
const kindsOf = ({ steps }) => steps.map(({ kind, playerId }) => `${kind} ${playerId}`);

test('a goal from a pass is told as the pass, the control and the strike', async () => {
  const { tellGoal } = await loadScene(), [log, goal] = goalAfter([event('pass', 12, { fromId: 7, toId: 9 }), event('firstTouch', 13, { fromId: 7, toId: 9 })], { assistId: 7 });
  const story = tellGoal(log, goal);
  assert.deepEqual(kindsOf(story), ['pass 7', 'control 9', 'strike 9']);
  assert.deepEqual(story.steps.map(({ label }) => label), ['Pas', 'Kontrol', 'Vuruş']);
  assert.deepEqual([story.build.kind, story.build.time, story.build.receiverId], ['pass', 12, 9]);
});

test('a cross that is headed in at once has no control, and says so in its names', async () => {
  const { tellGoal } = await loadScene(), events = [event('pass', 18.8, { fromId: 7, toId: 9 }), event('cross', 18.8, { fromId: 7, toId: 9 }), event('aerialContact', 20, { fromId: 9, success: null })];
  const [log, goal] = goalAfter(events, { shot: { style: 'header' }, assistId: 7 }), story = tellGoal(log, goal);
  assert.equal(story.kind, 'header');
  assert.deepEqual(story.steps.map(({ label }) => label), ['Orta', 'Kafa']);
});

test('without an assist the ball he won, the man he beat or his run prepares the goal', async () => {
  const { tellGoal } = await loadScene(), told = events => tellGoal(...goalAfter(events, {}));
  assert.deepEqual(kindsOf(told([event('tackle', 16, { fromId: 9 }), event('beat', 18, { fromId: 9, toId: 'x' })])), ['win 9', 'beat 9', 'strike 9']);
  assert.deepEqual(kindsOf(told([event('shot', 18, { fromId: 8 })])), ['rebound 8', 'strike 9']);
  assert.deepEqual(kindsOf(told([event('tackle', 16, { fromId: 'x', teamId: 'opponent' }), event('tackle', 2, { fromId: 9 })])), ['run 9', 'strike 9'], 'what the others did, or long ago, prepared nothing');
  assert.ok(told([]).build.time < 20);
});

test('a penalty and a free kick have nothing but the strike', async () => {
  const { tellGoal } = await loadScene();
  for (const [shot, kind, label] of [[{ penalty: true }, 'penalty', 'Penaltı'], [{ style: 'freeKick' }, 'freeKick', 'Frikik']]) {
    const story = tellGoal(...goalAfter([event('tackle', 17, { fromId: 9 })], { shot }));
    assert.deepEqual([story.kind, story.steps.length, story.steps[0].label, story.build], [kind, 1, label, null]);
  }
});

test('the kind of a goal comes from the strike', async () => {
  const { goalKind } = await loadScene();
  assert.deepEqual([{ style: 'bicycle' }, { style: 'halfVolley' }, { style: 'divingHeader' }, { style: 'chip' }, { style: 'placed', power: 31 }, { style: 'placed', power: 19 }, { style: 'panenka' }].map(goalKind),
    ['bicycle', 'volley', 'header', 'chip', 'drive', 'placed', 'penalty']);
});
