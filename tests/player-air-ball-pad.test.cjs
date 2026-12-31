/* From the finger on the button to the header: what the pad tells the match about taps, and what stands on the buttons meanwhile. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { doubleTapMs } = require('../src/data/santra.json').derby;
const { loadGame, sourceDefining } = require('./support/game.cjs');
const { careerGame } = require('./support/career-buttons.cjs');
const { crossTo, play } = require('./support/air-ball-play.cjs');

const DEVICES = ['touch', 'keyboard'];
const tapsIn = ({ inputs }) => inputs.flatMap(({ tapped }) => tapped ? [[tapped.action, tapped.count]] : []);

function pressing(device) {
  const game = careerGame(device);
  return { ...game, tap(id) { game.press(id); game.step(); game.release(id); } };
}

for (const device of DEVICES) {
  test(`${device}: every press of a button is told at once, and how many have come one soon after another`, () => {
    const game = pressing(device);
    game.tap('shoot');
    assert.deepEqual(tapsIn(game), [['shot', 1]], 'nothing waits for a second one');
    game.step(1);
    for (let again = 0; again < 2; again++) { game.tap('shoot'); game.step(); }
    assert.deepEqual(tapsIn(game), [['shot', 1], ['shot', 2], ['shot', 3]]);
  });

  test(`${device}: a press that comes too late, or on another button, begins again at one`, () => {
    const game = pressing(device);
    game.tap('shoot');
    game.step(Math.ceil(doubleTapMs / 100));
    game.tap('shoot');
    game.tap('pass');
    game.tap('through');
    assert.deepEqual(tapsIn(game), [['shot', 1], ['shot', 1], ['pass', 1], ['through', 1]]);
  });
}

test('his tackle button says that it heads the ball away as long as one comes to his man through the air', () => {
  const page = 'derbi.html', { api } = loadGame({ page, quiet: true, first: [sourceDefining('renderActionButtons', { page }).file] }), nodes = {};
  const el = id => nodes[id] ??= { firstChild: {}, lastChild: {}, setAttribute() {} };
  const match = crossTo({ by: 'opponent', at: { x: -44, y: 1 }, from: { x: -42, y: 28 }, stands: { x: -45, y: 1 } });
  const labelNow = () => { api.renderActionButtons(match.controller, el, true); return el('run').textContent; };
  assert.equal(labelNow(), 'Depar ve Baskı');
  play(match, undefined, 0.2);
  assert.equal(labelNow(), 'Uzaklaştır');
});
