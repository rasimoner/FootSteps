const assert = require('node:assert/strict');
const { clock, match } = require('../../src/data/match-sim.json');
const { models } = require('../../src/data/match-duration.json');
const { finalWhistle } = require('../../src/data/balance.json');

function assertDurationClock(simulation) {
  const budget = simulation.clock;
  const finalAttackTicks = simulation.tick - budget.stoppedTicks - budget.totalTicks;
  const naturalCareer = budget.model === models.natural && simulation.workload?.enabled === true && simulation.match.enabled;
  const maximum = naturalCareer ? Math.round(finalWhistle.maximumSeconds / clock.stepSeconds) : 0;
  assert.equal(simulation.matchTime, match.fullSeconds, 'the official clock must finish at 90:00');
  assert.equal(simulation.match.phase, 'ended');
  assert.equal(simulation.events.at(-1)?.type, 'end');
  assert.equal(simulation.events.at(-1).matchTime, match.fullSeconds);
  assert.ok(finalAttackTicks >= 0 && finalAttackTicks <= maximum, `invalid final attack: ${finalAttackTicks} additional ticks, maximum ${maximum}`);
  assert.equal(Object.values(budget.activityTicks).reduce((sum, ticks) => sum + ticks, 0), simulation.tick);
  return finalAttackTicks;
}

module.exports = { assertDurationClock };
