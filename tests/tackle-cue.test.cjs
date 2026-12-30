const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel } = require('./support/player-duel.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { cue: { corners, buzzMilliseconds } } = require('../src/data/player-defence.json');

const PHONES = { sideways: { width: 844, height: 390 }, upright: { width: 402, height: 874 } }, PIXELS = { least: 16, most: 22 };

/* A small ring round the ball while the match says that the foot of the man in the player's hand would get it cleanly, the button lit with it, and an instant's
   tremble of the phone. Nothing else is drawn. `play` lets that many steps of the match go by with a picture after each. */
async function cueOn({ defending = true, waiting = null, phase = 'playing', drawnAside = 0, phone = 'sideways', cameraMetres = 14, ...options } = {}) {
  const view = await bundleModules(['tackle-cue.js', 'foot-timing.js', 'state.js']), { PerspectiveCamera, Vector3 } = await import('three'), { simulation, man } = playerDuel(options), points = [], { width, height } = PHONES[phone];
  const ring = { setAttribute(_, value) { points.splice(0, points.length, ...value.split(' ')); } }, svg = { dataset: {}, style: {}, querySelector: () => ring }, button = { dataset: {} };
  const cue = view.createTackleCue({ clientWidth: width, insertAdjacentHTML() {}, querySelector: () => svg }, button), camera = new PerspectiveCamera(46, width / height, 0.1, 400), { x, y: z } = simulation.ball.position;
  camera.position.set(x, cameraMetres * 0.65, z + cameraMetres); camera.lookAt(x, 0, z); camera.updateMatrixWorld();
  const shownBall = new Vector3(x + drawnAside, 0, z), draw = () => cue.draw({ frame: { phase }, shownBall, camera }, { simulation, selectedId: man.id, defending, waiting });
  const play = steps => { for (let step = 0; step < steps; step++) { simulation.tick++; view.watchOpening(simulation, man.id); draw(); } return [svg.dataset.moment, button.dataset.moment]; };
  const home = { ...man.position }, step = isOpen => { Object.assign(man.position, isOpen ? home : { x: home.x + 9, y: home.y }); return play(1)[0]; };
  const across = axis => { const at = points.map(point => Number(point.split(',')[axis])); return (Math.max(...at) - Math.min(...at)) * [width, height][axis] / 2; };
  draw();
  return { ...view, cue, play, step, points, across, simulation, man, ballOnScreen: shownBall.clone().project(camera) };
}

test('the ring and the button say when a foot put in gets the ball cleanly, with the first step of it', async () => {
  const { play, points } = await cueOn();
  assert.deepEqual(play(1), ['open', 'open']);
  assert.equal(points.length, corners);
});

test('it can be seen on a phone held upright, and is no bigger on one held sideways, near or far', async () => {
  for (const phone of Object.keys(PHONES)) for (const cameraMetres of [10, 14, 24]) {
    const { play, across } = await cueOn({ phone, cameraMetres });
    play(1);
    assert.ok(across(0) >= PIXELS.least && across(0) <= PIXELS.most, `${phone}, ${cameraMetres} m: ${across(0).toFixed(1)} px`);
    assert.ok(across(1) < across(0), 'it lies on the grass');
  }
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

test('it does not flicker when a single step is missing, and goes out when it is over', async () => {
  const { step } = await cueOn();
  assert.deepEqual([true, true, false, true, false, false].map(step), ['open', 'open', 'open', 'open', 'open', '']);
});

test('it goes out while his foot is in, and while he cannot put it in again', async () => {
  const { play, simulation, man } = await cueOn();
  play(3);
  man.duel.nextTackleTick = simulation.tick + 5;
  assert.deepEqual(play(2), ['', '']);
});

test('whoever takes the match out of his hand sees none', async () => {
  const { cue, play, man, simulation } = await cueOn();
  play(3);
  cue.clear();
  man.duel.nextTackleTick = simulation.tick + 5;
  assert.deepEqual(play(1), ['', '']);
});

// A phone that can tremble, for as long as the test takes: what it was asked for.
async function withPhone(phone, use) {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), asked = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: milliseconds => asked.push(milliseconds), ...phone } });
  try { await use(asked); } finally { Object.defineProperty(globalThis, 'navigator', own); }
}

test('the phone trembles once, for an instant, when the ring lights up', () => withPhone({}, async asked => {
  const { step } = await cueOn();
  for (const isOpen of [false, true, true, true, false, true, true]) step(isOpen);
  assert.deepEqual(asked, [buzzMilliseconds]);
  assert.ok(buzzMilliseconds <= 20, 'very lightly');
}));

test('soon after it does not tremble again, for the next opening it does', () => withPhone({}, async asked => {
  const { step } = await cueOn(), play = (isOpen, steps) => { for (let count = 0; count < steps; count++) step(isOpen); };
  play(true, 2); play(false, 3); play(true, 2);
  assert.equal(asked.length, 1);
  play(false, 12); play(true, 2);
  assert.equal(asked.length, 2);
}));

test('it does not with the setting off, before the player has touched the page, or on a phone that cannot', async () => {
  await withPhone({}, async asked => {
    const { play, setVibration } = await cueOn();
    setVibration(false);
    play(3);
    setVibration(true);
    assert.deepEqual(asked, []);
  });
  await withPhone({ userActivation: { hasBeenActive: false } }, async asked => { (await cueOn()).play(3); assert.deepEqual(asked, []); });
  await withPhone({ vibrate: undefined }, async () => assert.deepEqual((await cueOn()).play(3), ['open', 'open']));
});
