const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const { api } = loadGame({ quiet: true, skip: ['main.js'] });
const radians = degrees => degrees * Math.PI / 180;
const choose = (degrees, request = {}) => api.chooseStrikeTechnique({ action: 'pass', bearing: radians(degrees), distance: 10, lofted: false, ...request });

// A positive bearing is to the player's right.
test('a ball played ahead leaves the strong foot without a turn', () => {
  assert.deepEqual({ ...choose(0) }, { technique: 'inside', foot: 'Right', turn: 0 });
  assert.equal(choose(0, { action: 'shot' }).technique, 'laces');
});

test('a sideways pass uses the inside of the far foot instead of a turn', () => {
  const left = choose(-85), right = choose(85);
  assert.equal(left.technique + left.foot, 'insideRight');
  assert.equal(right.technique + right.foot, 'insideLeft');
  assert.equal(left.turn, 0);
  assert.equal(right.turn, 0);
});

test('a short angle to the strong side is flicked with the outside of the boot', () => {
  assert.equal(choose(30).technique + choose(30).foot, 'outsideRight');
});

test('only a short ground pass goes backwards off the heel', () => {
  assert.equal(choose(175).technique, 'heel');
  assert.notEqual(choose(175, { distance: 25 }).technique, 'heel');
  assert.notEqual(choose(175, { lofted: true }).technique, 'heel');
  assert.notEqual(choose(175, { action: 'shot' }).technique, 'heel');
});

test('a strike no technique covers asks for the shortest turn that makes one fit', () => {
  for (const degrees of [-170, -120, 120, 170]) {
    const shot = choose(degrees, { action: 'shot', distance: 18 });
    assert.ok(shot.turn * Math.sign(degrees) > 0, 'the body turns towards the target');
    const after = radians(degrees) - shot.turn;
    assert.equal(api.strikeReaches({ ...shot, action: 'shot', bearing: after, distance: 18, lofted: false }), true);
    assert.ok(Math.abs(after) <= radians(60) + 1e-9, 'a shot never leaves more than 60 degrees off the body');
  }
});

test('the ball beside the left foot is struck with the left foot', () => {
  assert.equal(choose(0, { ballSide: -0.25 }).foot, 'Left');
  assert.equal(choose(0, { ballSide: 0.05 }).foot, 'Right');
});

test('a chosen foot is kept for a small change of aim', () => {
  const held = choose(40, { current: { technique: 'inside', foot: 'Left' } });
  assert.equal(held.foot, 'Left');
});

test('who chooses the moment himself turns to a man beside or half behind him, and keeps the heel for one straight behind him', () => {
  for (const degrees of [-140, -115, 115, 140]) {
    assert.equal(choose(degrees).technique, 'heel', 'at once, as the player asks for it');
    assert.notEqual(choose(degrees, { choosesMoment: true }).technique, 'heel', `${degrees} degrees`);
  }
  assert.equal(choose(178, { choosesMoment: true }).technique, 'heel');
});
