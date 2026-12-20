const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { planTests, LEGACY_MATCH_TESTS, PERFORMANCE_TEST } = require('./suite-plan.cjs');

const files = fs.readdirSync(__dirname).filter(name => name.endsWith('.test.cjs'));

test('current and isolated V1 suites partition all ordinary tests without overlap', () => {
  const all = planTests(files, 'all');
  const current = planTests(files, 'current');
  const legacy = planTests(files, 'legacy');
  assert.deepEqual([...current.files, ...legacy.files].sort(), [...all.files].sort());
  assert.equal(new Set([...current.files, ...legacy.files]).size, all.files.length);
  assert.deepEqual([...legacy.files].sort(), [...LEGACY_MATCH_TESTS].sort());
  assert.ok(LEGACY_MATCH_TESTS.every(file => files.includes(file)));
  for (const name of ['career-ground-pass.test.cjs','newview-director.test.cjs','match-sim-career.test.cjs','service-worker.test.cjs','managerstory.test.cjs']) {
    assert.ok(current.files.includes(name), name);
  }
});

test('the V2 performance budget is tested once and remains isolated in each full or current run', () => {
  for (const suite of ['all', 'current', 'fast']) {
    const plan = planTests(files, suite);
    assert.equal(plan.performance, true);
    assert.ok(!plan.files.includes(PERFORMANCE_TEST));
  }
  assert.equal(planTests(files, 'legacy').performance, false);
  assert.throws(() => planTests(files, 'misspelled'), /Unknown test suite/);
});
