const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { recordBreakaway, DIRECTIONS } = require('../tools/turn-report/breakaway.cjs');
const { openCarrierView } = require('../tools/turn-report/drawn-carrier.cjs');
const { readRun, summarizeRuns } = require('../tools/turn-report/left-behind.cjs');

/* A man who has stood with the ball and sets off another way takes it along with a foot. Up to 0.42.0 he turned and ran, and the
   ball that is drawn rolled after him for seconds without anybody at it. Saves of the preview page, drawn as the phone does. */
const LONGEST_BEHIND_SECONDS = 0.5, MIDDLE_BEHIND_SECONDS = 0.3, DEEPEST_CENTIMETRES = 2, LEAST_TOUCHES = 2, UNTOUCHED_SECONDS_PER_RUN = 0.05, RUN_SECONDS = 1.7;
const DOWN = 2, DOWN_LEFT = 3, LEFT = 4, SAVES = ['turn-with-ball', 'under-pressure', 'run-stop-turn', 'shield-the-ball', 'heel-pass'];
const SET_OFFS = [{ restSeconds: 0.5, pace: 'walk' }, { restSeconds: 1.3, pace: 'sprint' }], view = openCarrierView(path.join(__dirname, '..'));

async function breakAway(save, { speed, ...setOff }) {
  const { frames, carrierId, setsOffAt, course, turn } = recordBreakaway(save, { runSeconds: RUN_SECONDS, ...setOff });
  if (turn == null) return null;
  return readRun((await (await view)({ frames, carrierId, speed })).filter(({ time }) => time >= setsOffAt), course);
}

for (const [save, setOff] of [['turn-with-ball', { restSeconds: 1.3, direction: DOWN, pace: 'jog' }], ['under-pressure', { restSeconds: 0.5, direction: LEFT, pace: 'jog' }], ['under-pressure', { restSeconds: 1.3, direction: DOWN_LEFT, pace: 'walk' }]]) {
  test(`${save}: he takes the ball along with his feet ${setOff.restSeconds} s after he has stopped`, async () => {
    const { behindSeconds, touches } = await breakAway(save, { ...setOff, runSeconds: 3.5 });
    assert.ok(behindSeconds <= LONGEST_BEHIND_SECONDS, `it is behind him for ${behindSeconds.toFixed(2)} s`);
    assert.ok(touches >= LEAST_TOUCHES, `${touches} touches`);
  });
}

for (const save of SAVES) test(`${save}: wherever he sets off to, the ball does not run after him`, async () => {
  const runs = [];
  for (const setOff of SET_OFFS) for (let direction = 0; direction < DIRECTIONS; direction++) runs.push(await breakAway(save, { ...setOff, direction }));
  const { runs: count, behindLongestSeconds, longBehind, behindMedianSeconds, deepestCentimetres, untouchedSeconds } = summarizeRuns(runs.filter(Boolean));
  assert.ok(count >= DIRECTIONS, `he still has the ball in ${count} runs`);
  assert.equal(longBehind, 0, `it is behind him for ${behindLongestSeconds} s`);
  assert.ok(behindMedianSeconds < MIDDLE_BEHIND_SECONDS);
  assert.ok(deepestCentimetres <= DEEPEST_CENTIMETRES, `a leg is ${deepestCentimetres} cm in it`);
  assert.ok(untouchedSeconds <= UNTOUCHED_SECONDS_PER_RUN * count, `it goes another way for ${untouchedSeconds} s without a foot`);
});

/* He has knocked it on and slows down after all: the ball he runs after is not to roll away for metres while the motor has it at his feet. Up to
   0.50.2 these went 1.1 to 3.1 m; `speed` is how fast the match is played on the buttons 0.5x and 1x. */
const FARTHEST_APART_METRES = 1, GETS_AWAY = [['shot', 0.5, 0, 1.25], ['shot', 1.3, 0, 1.25], ['under-pressure', 1.3, 5, 1.25], ['running-pass', 0.5, 0, 1]];

test('a ball he has knocked on stays within his reach when he stops and sets off again', async () => {
  let untouchedSeconds = 0;
  for (const [save, restSeconds, direction, speed] of GETS_AWAY) {
    const run = await breakAway(save, { restSeconds, direction, pace: 'sprint', runSeconds: 3.5, speed });
    untouchedSeconds += run.untouchedSeconds;
    assert.ok(run.farthestMetres <= FARTHEST_APART_METRES, `${save} at ${speed}, ${restSeconds} s after he has stopped: it is drawn ${run.farthestMetres.toFixed(2)} m from where the motor has it`);
  }
  assert.ok(untouchedSeconds <= UNTOUCHED_SECONDS_PER_RUN * GETS_AWAY.length, `it goes another way for ${untouchedSeconds} s without a foot`);
});
