const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel } = require('./support/player-duel.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { cue: { radiusMetres, corners } } = require('../src/data/player-defence.json');

/* While the ball lies open for the foot of the man in the player's hand the ring round it is whole and bright and the button lights up. */
async function cueOn({ defending = true, waiting = null, phase = 'playing', ...options } = {}) {
  const view = await bundleModules(['tackle-cue.js']), { PerspectiveCamera } = await import('three'), { simulation, man } = playerDuel(options), points = [];
  const ring = { dataset: {}, toggleAttribute(_, on) { ring.isHidden = on; }, querySelectorAll: () => [{ setAttribute(_, value) { points.splice(0, points.length, ...value.split(' ')); } }] }, button = { dataset: {} };
  const cue = view.createTackleCue({ insertAdjacentHTML() {}, querySelector: () => ring }, button), camera = new PerspectiveCamera(46, 844 / 390, 0.1, 400), { x, y: z } = simulation.ball.position;
  camera.position.set(x, 9, z + 14); camera.lookAt(x, 0, z); camera.updateMatrixWorld();
  const draw = () => cue.draw({ frame: { phase, ball: { position: { x, z } } }, camera }, { simulation, selectedId: man.id, defending, waiting });
  draw();
  return { cue, draw, ring, button, points, simulation, man };
}

test('the ring and the button say when a foot put in gets the ball cleanly', async () => {
  const { ring, button, points } = await cueOn();
  assert.deepEqual([ring.isHidden, ring.dataset.moment, button.dataset.moment], [false, 'open', 'open']);
  assert.equal(points.length, corners);
  const across = points.map(point => Number(point.split(',')[0]));
  assert.ok(Math.max(...across) - Math.min(...across) < radiusMetres / 2, 'a ring round the ball, no more');
});

for (const [moment, options] of [['far', { metres: 2.6 }], ['behind', { degrees: 180 }]]) test(`one who is ${moment} sees that he had better wait`, async () => {
  const { ring, button } = await cueOn(options);
  assert.deepEqual([ring.isHidden, ring.dataset.moment, button.dataset.moment], [false, moment, moment]);
});

for (const [when, options] of [['with the ball in the own side', { defending: false }], ['at a dead ball', { waiting: 'freeKick' }], ['far from the ball', { metres: 9 }], ['before the kick-off', { phase: 'kickoff' }]]) test(`there is no ring ${when}`, async () => {
  const { ring, button } = await cueOn(options);
  assert.deepEqual([ring.isHidden, button.dataset.moment], [true, '']);
});

test('it goes out while his foot is in, and while he cannot put it in again', async () => {
  const { ring, draw, simulation, man } = await cueOn();
  man.duel.nextTackleTick = simulation.tick + 5;
  simulation.tick++;
  draw();
  assert.ok(ring.isHidden);
});
