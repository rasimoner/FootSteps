const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { REQUIRED_CHECKS, assertSuccessfulNeeds } = require('../tools/ci/require-success.cjs');

const green = () => Object.fromEntries(REQUIRED_CHECKS.map(name => [name, { result: 'success' }]));

test('the PR gate requires every independent verification job to pass', () => {
  assert.doesNotThrow(() => assertSuccessfulNeeds(green()));
  for (const name of REQUIRED_CHECKS) {
    for (const result of ['failure','cancelled','skipped',undefined]) {
      const needs = green();
      needs[name] = { result };
      assert.throws(() => assertSuccessfulNeeds(needs), new RegExp(name));
    }
  }
});

test('only a draft PR may omit the full real-time watch', () => {
  const needs = green();
  needs['continuous-mobile'].result = 'skipped';
  assert.doesNotThrow(() => assertSuccessfulNeeds(needs, true));
  assert.throws(() => assertSuccessfulNeeds(needs, false), /continuous-mobile/);
  needs['simulation-balance'].result = 'skipped';
  assert.throws(() => assertSuccessfulNeeds(needs, true), /simulation-balance/);
});

test('workflows retain a single PR barrier and a publication success barrier', () => {
  const workflow = name => readFileSync(join(__dirname, '..', '.github', 'workflows', name), 'utf8');
  const pr = workflow('match-sim-verify.yml');
  const gate = pr.slice(pr.lastIndexOf('\n  verify:'));
  assert.ok(gate.includes('if: ${{ always() }}'));
  assert.ok(gate.includes('needs: [' + REQUIRED_CHECKS.join(', ') + ']'));
  assert.ok(gate.includes('node tools/ci/require-success.cjs'));
  const pages = workflow('pages.yml');
  assert.match(pages, /needs: \[verify, legacy-compatibility, build\]/);
  assert.ok(pages.includes("if: ${{ success() && github.event.repository.name == 'FootSteps' }}"));
});
