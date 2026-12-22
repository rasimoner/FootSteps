const test = require('node:test');
const assert = require('node:assert/strict');
const { runReport } = require('../tools/current-career-report.cjs');
const { reportArms } = require('../tools/current-career-report/arms.cjs');

test('each analysis command reports the real current career through a completed 90-minute match', () => {
  for (const [mode, arm] of [['audit','current career'], ['squad','current career'], ['attributes','skills +12'], ['tactics','isolation A']]) {
    const report = runReport(mode, { count: 1, minutes: 3, arm });
    assert.equal(report.engine, 'V2 career');
    const row = report.arms[0].runs[0];
    assert.equal(row.matchSeconds, 5400);
    assert.equal(row.user.goals, row.score.user);
    assert.equal(row.opponent.goals, row.score.opponent);
    assert.ok(row.user.passes > 0 && row.opponent.passes > 0);
    assert.ok(row.user.distanceMetres > 0 && row.opponent.distanceMetres > 0);
    if (mode === 'tactics') {
      assert.equal(row.starting.user.tactics.press, 'Yüksek');
      assert.equal(row.starting.opponent.tactics.press, 'Düşük');
    }
    assert.equal(Object.values(row.user.byRole.shots).reduce((a,b)=>a+b,0), row.user.shots);
  }
});

test('the tactical comparisons cover each editable setting and independent team isolation', () => {
  const arms = reportArms('tactics');
  for (const key of ['press','tempo','line','passingStyle','width','mentality','approach']) assert.ok(arms.filter(arm => arm.userTactics?.[key]).length >= 2);
  for (const key of ['quick','patience','compact']) assert.ok(arms.some(arm => arm.orders?.includes(key)));
  assert.ok(arms.some(arm => arm.userTactics?.press === 'Yüksek' && arm.opponentTactics?.press === 'Düşük'));
  assert.throws(() => runReport('unknown'), /Unknown/);
  assert.throws(() => runReport('audit', { count: 0 }), /Invalid/);
  assert.throws(() => runReport('tactics', { arm: 'wrong' }), /Unknown/);
});
