/* The match stops for a goal, a pause or half time, and the thumb stays on the stick: it still steers when the match goes on. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame } = require('./support/career-buttons.cjs');

const MIDDLE = 50, THUMB = 2;
const at = (x, y = MIDDLE, pointer = THUMB) => ({ pointer, x, y });
const steered = game => { const { x, y } = game.read(); return [Math.round(x), Math.round(y)]; };

test('the thumb steers on from where it is once the match goes on, without being lifted', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointerdown', at(100));
  assert.deepEqual(steered(game), [1, 0]);
  game.clear();
  assert.deepEqual(steered(game), [1, 0], 'it has not moved');
  game.clear();
  game.touch('stick', 'pointermove', at(MIDDLE, 100));
  game.clear();
  assert.deepEqual(steered(game), [0, 1], 'it has gone down in the meantime');
  game.touch('stick', 'pointermove', at(0));
  assert.deepEqual(steered(game), [-1, 0]);
});

test('the thumb steers on past the stick, though something else has come under it', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointerdown', at(100));
  game.touch('game', 'pointermove', at(0));
  assert.deepEqual(steered(game), [-1, 0]);
  game.touch('game', 'pointerup', at(0));
  assert.deepEqual(steered(game), [0, 0]);
  game.touch('game', 'pointermove', at(100));
  assert.deepEqual(steered(game), [0, 0], 'whoever touches something else does not steer');
});

test('a thumb that is lifted while the match waits steers no more', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointerdown', at(100));
  game.clear();
  game.touch('stick', 'pointerup', at(100));
  assert.deepEqual(steered(game), [0, 0]);
});

test('a thumb of which the page has lost sight does nothing until it moves again', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointerdown', at(100));
  game.pageLosesFocus();
  assert.deepEqual(steered(game), [0, 0]);
  game.touch('stick', 'pointermove', at(0));
  assert.deepEqual(steered(game), [-1, 0]);
});

test('the thumb that comes down last steers, even if nobody has said that the one before is gone', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointerdown', at(100));
  game.touch('stick', 'pointerdown', at(0, MIDDLE, THUMB + 1));
  assert.deepEqual(steered(game), [-1, 0]);
  game.touch('stick', 'pointerup', at(100));
  assert.deepEqual(steered(game), [-1, 0]);
});

test('a mouse that only passes over the stick does not steer', () => {
  const game = careerGame('touch');
  game.touch('stick', 'pointermove', { ...at(100), pointerType: 'mouse' });
  assert.deepEqual(steered(game), [0, 0]);
});
