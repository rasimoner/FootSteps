const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel } = require('./support/player-duel.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { cue: { radiusMetres, corners } } = require('../src/data/player-defence.json');

/* A small ring round the ball while the foot of the man in the player's hand would get it cleanly, and the button lit with it. Nothing else is
   drawn. `play` lets that many steps of the match go by with a picture after each. */
async function cueOn({ defending = true, waiting = null, phase = 'playing', drawnAside = 0, ...options } = {}) {
  const view = await bundleModules(['tackle-cue.js']), { PerspectiveCamera, Vector3 } = await import('three'), { simulation, man, rival } = playerDuel(options), points = [];
  const ring = { setAttribute(_, value) { points.splice(0, points.length, ...value.split(' ')); } }, svg = { dataset: {}, style: {}, querySelector: () => ring }, button = { dataset: {} };
  const cue = view.createTackleCue({ insertAdjacentHTML() {}, querySelector: () => svg }, button), camera = new PerspectiveCamera(46, 844 / 390, 0.1, 400), { x, y: z } = simulation.ball.position;
  camera.position.set(x, 9, z + 14); camera.lookAt(x, 0, z); camera.updateMatrixWorld();
  const shownBall = new Vector3(x + drawnAside, 0, z), draw = () => cue.draw({ frame: { phase, ball: { position: { x, z } } }, shownBall, camera }, { simulation, selectedId: man.id, defending, waiting });
  const play = steps => { for (let step = 0; step < steps; step++) { simulation.tick++; draw(); } return [svg.dataset.moment, button.dataset.moment]; };
  const home = { ...man.position }, step = isOpen => { Object.assign(man.position, isOpen ? home : { x: home.x + 4, y: home.y }); return play(1)[0]; };
  draw();
  return { cue, play, step, points, simulation, man, rival, ballOnScreen: shownBall.clone().project(camera) };
}

test('the ring and the button say when a foot put in gets the ball cleanly', async () => {
  const { play, points } = await cueOn();
  assert.deepEqual(play(3), ['open', 'open']);
  assert.equal(points.length, corners);
  const across = points.map(point => Number(point.split(',')[0])), pixels = (Math.max(...across) - Math.min(...across)) * 844 / 2;
  assert.ok(radiusMetres <= 0.25 && pixels > 4 && pixels < 25, `${pixels} px across on a phone: a small ring round the ball`);
});

for (const [when, options] of [['too far off', { metres: 2.6 }], ['behind the man', { degrees: 180 }], ['with the ball in the own side', { defending: false }], ['at a dead ball', { waiting: 'freeKick' }], ['far from the ball', { metres: 9 }], ['before the kick-off', { phase: 'kickoff' }]]) {
  test(`there is nothing to see ${when}`, async () => {
    const { play, points } = await cueOn(options);
    assert.deepEqual(play(3), ['', '']);
    assert.equal(points.length, 0);
  });
}

test('it lies round the ball that is seen, which the boot of the man on it holds a little beside the one of the match', async () => {
  const { play, points, ballOnScreen } = await cueOn({ drawnAside: 0.2 });
  play(3);
  const across = points.map(point => Number(point.split(',')[0]));
  assert.ok(Math.abs((Math.max(...across) + Math.min(...across)) / 2 - ballOnScreen.x) < 0.001);
});

test('it neither flashes for a single step nor flickers when one is missing', async () => {
  const flash = await cueOn({ metres: 9 }), steady = await cueOn();
  assert.deepEqual([false, true, false, false].map(isOpen => flash.step(isOpen)), ['', '', '', '']);
  assert.deepEqual([true, true, false, true, true].map(isOpen => steady.step(isOpen)), ['open', 'open', 'open', 'open', 'open']);
});

test('it goes out while his foot is in, and while he cannot put it in again', async () => {
  const { play, simulation, man } = await cueOn();
  play(3);
  man.duel.nextTackleTick = simulation.tick + 5;
  assert.deepEqual(play(2), ['', '']);
});

test('whoever takes the match out of his hand sees none', async () => {
  const { cue, play } = await cueOn();
  play(3);
  cue.clear();
  assert.deepEqual(play(1), ['', '']);
});
