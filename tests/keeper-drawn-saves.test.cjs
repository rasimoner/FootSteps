const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { facingKeeper, shootTo } = require('./support/keeper-shots.cjs');
const { keepFrame } = require('./support/drawn-keeper.cjs');
const { openWatcherView } = require('../tools/watch-report/drawn-watchers.cjs');

/* What a phone shows when a keeper gets something to the ball: the glove or the boot is on it, neither beside it nor in it. */
const VIEW = path.join(__dirname, '..'), BOTH = [0, 1], TOUCHING_METRES = 0.03, STEPS_AFTER = 12;
const view = openWatcherView(VIEW);

async function drawnSave({ to, penalty = false, ...place }) {
  const fixture = facingKeeper(place), { api, simulation, keeper } = fixture, frames = [];
  await keepFrame(fixture, frames);
  const shot = shootTo(fixture, to);
  if (penalty) simulation.ball.shot.penalty = shot.penalty = true;
  for (let step = 0; step < STEPS_AFTER; step++) {
    api.stepSimulation(simulation);
    await keepFrame(fixture, frames);
  }
  const events = simulation.events.slice(simulation.events.indexOf(shot)), outcome = events.find(({ type }) => type === 'save');
  return { events, ...(await view).readShot({ frames, keeperId: keeper.id, shot, outcome }) };
}

// The ball is over the line in the very step in which he touches it.
for (const side of BOTH) test(`a penalty that goes in off his finger tips is drawn by them (${side ? 'our' : 'their'} keeper)`, async () => {
  const { gapMetres, events } = await drawnSave({ side, metres: 11, out: 0, penalty: true, to: { y: 2.9, height: 0.6, seconds: 0.54 } });
  assert.ok(events.some(({ type }) => type === 'goal'));
  assert.ok(Math.abs(gapMetres) < TOUCHING_METRES, `${(gapMetres * 100).toFixed(1)} cm`);
});

for (const side of BOTH) for (const y of [-0.9, -0.5, 0.5, 0.7, 0.9]) test(`the boot that stops a ball ${Math.abs(y)} m to his ${y < 0 ? 'left' : 'right'} is on it (${side ? 'our' : 'their'} keeper)`, async () => {
  const { gapMetres, technique } = await drawnSave({ side, metres: 6, to: { y, height: 0.1, seconds: 0.25 } });
  assert.equal(technique, 'foot');
  assert.ok(Math.abs(gapMetres) < TOUCHING_METRES, `${(gapMetres * 100).toFixed(1)} cm`);
});
