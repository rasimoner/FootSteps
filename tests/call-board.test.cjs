const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { calls } = require('../src/data/match-sim-view.json');

/* What is written over the pitch must not stand before the ball and the man who strikes it. */
const PICTURE = { left: 0, top: 0, width: 400, height: 800, right: 400, bottom: 800 };
const BOXES = { above: { left: 120, right: 280, top: 80, bottom: 110 }, below: { left: 120, right: 280, top: 560, bottom: 590 } };
const quiet = { ball: { strike: null }, teams: [{ players: [{ duel: { leap: null } }] }], events: [], time: 20 };
const striking = { ...quiet, ball: { strike: { playerId: 'a' } } }, inTheAir = { ...quiet, teams: [{ players: [{ duel: { leap: { kind: 'header' } } }] }] };
const justStruck = { ...quiet, events: [{ type: 'pass', strike: { foot: 'right' }, time: 20 - calls.afterStrikeSeconds / 2 }] };

function written() {
  const node = { hidden: true, textContent: '', dataset: {}, parentElement: { getBoundingClientRect: () => PICTURE }, getBoundingClientRect: () => BOXES[node.dataset.place] };
  return node;
}

async function board() {
  const [{ createCallBoard }, { PerspectiveCamera, Vector3 }] = await Promise.all([bundleModules(['call-board.js']), import('three')]), clock = { ms: 0 }, node = written();
  const camera = new PerspectiveCamera(60, PICTURE.width / PICTURE.height, .1, 300), said = createCallBoard(node, () => clock.ms);
  camera.position.set(0, 15, 25);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  // The spot on the grass that stands at this height of the picture.
  const spotAt = y => { const way = new Vector3(0, 1 - 2 * y / PICTURE.height, .5).unproject(camera).sub(camera.position); return camera.position.clone().addScaledVector(way, -camera.position.y / way.y); };
  const draw = (simulation, { ballAt = 400, ms = 16 } = {}) => {
    clock.ms += ms;
    said.draw({ frame: { players: [], ball: { ownerId: null } }, selected: null, camera, shownBall: spotAt(ballAt) }, { simulation });
    return !node.hidden;
  };
  return { said, node, draw };
}

for (const [name, simulation] of Object.entries({ striking, inTheAir, justStruck })) test(`praise waits for the strike (${name}) and is seen for its whole time afterwards`, async () => {
  const { said, draw } = await board();
  said.praise('5 pas üst üste');
  assert.equal(draw(simulation), false);
  assert.equal(draw(simulation, { ms: calls.waitsMilliseconds / 2 }), false);
  assert.equal(draw(quiet), true);
  assert.equal(draw(quiet, { ms: calls.shownMilliseconds * .8 }), true);
  assert.equal(draw(simulation), false, 'the next strike takes it away');
  assert.equal(draw(quiet, { ms: calls.shownMilliseconds }), false, 'and then its time is over');
});

test('praise that has waited too long is left unsaid', async () => {
  const { said, draw } = await board();
  said.praise('2 adam geçildi!');
  assert.equal(draw(striking, { ms: calls.waitsMilliseconds + 1 }), false);
  assert.equal(draw(quiet), false);
});

test('words stand above the play or below it, never before the ball', async () => {
  const { said, node, draw } = await board();
  said.answer('Havadan pas');
  assert.equal(node.hidden, false, 'an answer to his thumb does not wait');
  assert.equal(draw(striking), true);
  assert.equal(node.dataset.place, 'above');
  draw(striking, { ballAt: 95 });
  assert.equal(node.dataset.place, 'below');
  draw(striking, { ballAt: 575 });
  assert.equal(node.dataset.place, 'above');
});
