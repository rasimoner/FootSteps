const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeRestarts } = require('../tools/restart-report/summary.cjs');

const restart = fields => ({ kind: 'throwIn', comesFrom: 10, inPlace: 2, isClear: 0, begins: 3, inPlay: 4, ...fields });

test('the restart report parts the way to the ball and the retreat of the opponents from the wait after them', () => {
  const { 'the computer takes them': rows } = summarizeRestarts({ automatic: [restart({}), restart({ inPlace: 3, isClear: 5, begins: 5.5, inPlay: 6, comesFrom: 4 }), restart({ inPlace: 1, begins: 1, inPlay: 2 }), restart({ kind: 'corner', inPlace: null })], byHand: [] });
  assert.deepEqual(rows.throwIn, { restarts: 3, 'taker in place s': 2, 'opponents away s': 0, 'in play s': 4, 'slowest tenth s': 5.6, 'idle s': 0.5, 'idle, slowest tenth s': 0.9, 'taker near, in play s': 6 });
  assert.equal(rows.corner['idle s'], 0, 'he has begun on the run');
});

test('the restart report keeps a button pressed at once and one pressed when he is asked apart', () => {
  const summary = summarizeRestarts({ automatic: [], byHand: [restart({ pressed: 'at once', inPlay: 3 }), restart({ pressed: 'when he is asked', inPlay: 5 })] });
  assert.deepEqual([summary['the player presses at once'].throwIn['in play s'], summary['the player presses when he is asked'].throwIn['in play s']], [3, 5]);
});
