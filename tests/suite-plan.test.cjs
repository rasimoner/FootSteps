const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { planTests, PERFORMANCE_TEST } = require('./suite-plan.cjs');

const files = fs.readdirSync(__dirname).filter(name => name.endsWith('.test.cjs'));

test('all retained ordinary tests are part of the current suite', () => {
  const all = planTests(files, 'all');
  const current = planTests(files, 'current');
  assert.deepEqual(current.files, all.files);
  for (const name of ['career-ground-pass.test.cjs','match-sim-career.test.cjs','service-worker.test.cjs','managerstory.test.cjs','career-engine-invariants.test.cjs']) assert.ok(current.files.includes(name),name);
});

test('the V2 performance budget is tested once and remains isolated in each full or current run', () => {
  for (const suite of ['all', 'current', 'fast']) {
    const plan = planTests(files, suite);
    assert.equal(plan.performance, true);
    assert.ok(!plan.files.includes(PERFORMANCE_TEST));
  }
  assert.throws(() => planTests(files, 'legacy'), /Unknown test suite/);
  assert.throws(() => planTests(files, 'misspelled'), /Unknown test suite/);
});
