/* Carrying a player on the formation and on the substitution screen (modes/manager/lineup-drag.js): whom he is over, and
   when the page moves along. The gesture itself runs in a real browser: tests/smoke/formation-drag.mjs and
   substitution-drag.mjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const at = (left, top) => ({ rect: { left, top, right: left + 80, bottom: top + 90 } });

test('the player under the carried one is the nearest he lies on, with a little room beside him', () => {
  const { playerUnder } = loadGame({ quiet: true }).api;
  const [left, right, below] = [at(0, 0), at(60, 0), at(200, 300)];
  assert.equal(playerUnder([left, right, below], { x: 66, y: 40 }), left);
  assert.equal(playerUnder([left, right, below], { x: 74, y: 40 }), right);
  assert.equal(playerUnder([left, right, below], { x: 190, y: 340 }), below, 'just beside him');
  assert.equal(playerUnder([left, right, below], { x: 170, y: 200 }), undefined, 'on the grass');
});

test('the page moves along at an end only while somebody who can receive him lies beyond it', () => {
  const { pullOf } = loadGame({ quiet: true }).api, sight = { top: 60, bottom: 640 };
  const [above, inSight, below] = [at(100, 20), at(100, 300), at(100, 600)];
  assert.ok(pullOf({ x: 140, y: 80 }, sight, [above, inSight]) < 0, 'up to the striker');
  assert.ok(pullOf({ x: 140, y: 590 }, sight, [inSight, below]) > 0, 'down to the last row of the bench');
  assert.equal(pullOf({ x: 140, y: 590 }, sight, [above, inSight]), 0, 'a substitute lifted at the lower end stays where he is');
  assert.equal(pullOf({ x: 140, y: 80 }, sight, [inSight, below]), 0);
  assert.equal(pullOf({ x: 140, y: 340 }, sight, [above, below]), 0, 'in the middle nothing moves');
  assert.ok(pullOf({ x: 140, y: 60 }, sight, [above]) < pullOf({ x: 140, y: 100 }, sight, [above]), 'faster the closer to the end');
});
