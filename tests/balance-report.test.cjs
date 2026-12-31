const test = require('node:test');
const assert = require('node:assert/strict');
const { compareBalance, summarizeBalance } = require('../tools/balance-report/summary.cjs');

test('the balance report gives the mean of a match and how sure it is of it', () => {
  const { goals } = summarizeBalance([{ goals: 1 }, { goals: 3 }]);
  assert.equal(goals.mean, 2);
  assert.ok(Math.abs(goals.error - 1) < 1e-9);
});

test('the balance report sets two versions side by side and marks what moved by more than a tenth for certain', () => {
  const same = { mean: 10, error: 0.1 }, table = compareBalance({ goals: { mean: 2, error: 0.05 }, shots: same, fouls: { mean: 1, error: 0.3 } }, { goals: { mean: 2.5, error: 0.05 }, shots: { mean: 10.2, error: 0.1 }, fouls: { mean: 1.3, error: 0.3 } });
  assert.deepEqual([table.goals['change %'], table.goals.moved], [25, 'yes']);
  assert.deepEqual([table.shots.moved, table.fouls.moved], ['', '']);
});

test('the balance report says what share of the tackles win the ball, of an earlier version too', () => {
  const tackling = (tackles, tacklesWon) => ({ tackles: { mean: tackles, error: 0.2 }, tacklesWon: { mean: tacklesWon, error: 0.1 } });
  assert.equal(summarizeBalance([{ tackles: 30, tacklesWon: 9 }, { tackles: 10, tacklesWon: 7 }])['tacklesWon %'].mean, 40);
  const row = compareBalance(tackling(20, 3), tackling(20, 9))['tacklesWon %'];
  assert.deepEqual([row.before, row.after, row.moved], [15, 45, 'yes']);
});
