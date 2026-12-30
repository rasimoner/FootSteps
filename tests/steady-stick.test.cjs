const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel } = require('./support/player-duel.cjs');
const { thumb } = require('../src/data/player-defence.json');

/* Whoever steers his man at the ball of the other side, or hardly beside it, goes where the man on it has it a moment later; any other way he goes as he is
   steered. The rival runs across his way with that speed. */
function steered(offDegrees, { metres = 5, strength = 1, across = 0 } = {}) {
  const { api, simulation, man } = playerDuel({ metres }), { ball } = simulation, straight = Math.atan2(ball.position.y - man.position.y, ball.position.x - man.position.x);
  const angle = straight + offDegrees * Math.PI / 180, { stick } = api.steadyAtBall(simulation, man, { stick: { x: Math.cos(angle), y: Math.sin(angle), strength }, victim: { velocity: { x: -Math.sin(straight) * across, y: Math.cos(straight) * across } } });
  return { off: Math.round((Math.atan2(stick.y, stick.x) - straight) * 180 / Math.PI), strength: stick.strength };
}

test('a thumb that lies a little off goes straight at the ball', () => {
  for (const off of [0, 5, -5, thumb.offDegrees - 1, 1 - thumb.offDegrees]) assert.equal(steered(off).off + 0, 0, `${off} degrees`);
});

test('at a ball that is run across his way he goes ahead of it, but never far from the way to the ball', () => {
  const ahead = steered(0, { across: 4 }).off;
  assert.ok(ahead > 0 && ahead <= thumb.offDegrees, `${ahead} degrees`);
  assert.equal(steered(-5, { across: 4 }).off, ahead, 'wherever his thumb lies');
  assert.equal(steered(0, { across: -4 }).off, -ahead);
  assert.equal(steered(0, { metres: 2, across: 9 }).off, thumb.offDegrees);
});

test('another way is another way', () => {
  for (const off of [thumb.offDegrees + 2, -thumb.offDegrees - 2, 45, 90, -170]) assert.equal(steered(off).off, off);
});

test('so is the way to a ball far off, a stick let go stays let go, and a slow walk a slow walk', () => {
  assert.equal(steered(5, { metres: thumb.withinMetres + 3 }).off, 5);
  assert.equal(steered(0, { strength: 0 }).strength, 0);
  assert.equal(steered(5, { strength: 0.4 }).strength, 0.4);
});

test('the man in his hand runs the same way with a trembling thumb as with a steady one', () => {
  const [steady, trembling] = [0, 8].map(off => {
    const { simulation, man, press } = playerDuel({ metres: 6 });
    for (let step = 0; step < 8; step++) {
      const { ball } = simulation, angle = Math.atan2(ball.position.y - man.position.y, ball.position.x - man.position.x) + (step % 2 ? off : -off) * Math.PI / 180;
      press({ stick: { x: Math.cos(angle), y: Math.sin(angle), strength: 1 } });
    }
    return man.position;
  });
  assert.ok(Math.hypot(steady.x - trembling.x, steady.y - trembling.y) < 1e-6);
});
