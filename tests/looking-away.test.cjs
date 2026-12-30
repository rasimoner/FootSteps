/* The mode is the player's to change. While he looks at another tab, at the flat pitch or at a smaller picture the computer leads his man, and he has
   him back when he returns. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');

const AWAY = { 'another tab': { activeTab: 'stats' }, 'the flat pitch': { fieldView: '2d' } }, ON_THE_PITCH = { activeTab: 'pitch', fieldView: '3d' };

for (const [place, view] of Object.entries(AWAY)) test(`${place}: the computer plays on for him, and he has his man back afterwards`, () => {
  const game = careerGame('touch'), { api, session } = game, match = api.M;
  giveBall(game);
  Object.assign(match, view);
  assert.equal(api.careerDriver(match), undefined);
  assert.ok(session.manual);
  Object.assign(match, ON_THE_PITCH);
  assert.equal(typeof api.careerDriver(match), 'function');
  const { length } = game.inputs, { tick } = game.simulation;
  game.step();
  assert.equal(game.inputs.length, length + 1, 'his buttons count again');
  assert.equal(game.simulation.tick, tick + 1);
});

test('a dead ball he was to take is not waited for once the computer has taken it', () => {
  const { api, session, step, simulation } = careerGame('touch'), match = api.M;
  Object.assign(session, { waiting: 'freeKick', othersMove: false, pending: { action: 'pass' }, callsHelp: true });
  match.activeTab = 'stats';
  api.careerDriver(match);
  match.activeTab = 'pitch';
  assert.deepEqual([session.waiting, session.pending, session.callsHelp], [null, null, false]);
  const { tick } = simulation;
  step();
  assert.equal(simulation.tick, tick + 1);
});

test('a match comes up over the whole screen, and after a break as it was left', async () => {
  const { returnToFullscreen, takeFullscreenReturn } = await bundleModules(['fullscreen-return.js']);
  const match = {};
  assert.ok(takeFullscreenReturn(match), 'it opens so');
  assert.ok(!takeFullscreenReturn(match), 'made small it stays small');
  returnToFullscreen(match);
  match.requiredSubstitution = true;
  assert.ok(!takeFullscreenReturn(match), 'first somebody has to come on');
  match.requiredSubstitution = false;
  assert.ok(takeFullscreenReturn(match));
  returnToFullscreen(match);
  match.finished = true;
  assert.ok(!takeFullscreenReturn(match), 'a match that is over is not shown any more');
});
