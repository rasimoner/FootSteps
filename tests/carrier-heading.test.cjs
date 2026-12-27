const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');

const loaded = bundleModules(['scene-body-heading.js']), alongX = speed => ({ x: speed, z: 0 }), TRAVEL = Math.PI / 2;

test('a man who turns with the ball has his body round sooner the slower he goes', async () => {
  const { bodyHeading } = await loaded, turned = speed => TRAVEL - bodyHeading({ facing: TRAVEL - 3, velocity: alongX(speed) }), speeds = [7, 5, 3.5, 2.5, 1.5, 0.5];
  assert.ok(turned(7) < 0.45, 'at a run he looks about the way he goes');
  for (const [index, speed] of speeds.entries()) if (index) assert.ok(turned(speed) > turned(speeds[index - 1]), `at ${speed} m/s he has turned further than at ${speeds[index - 1]}`);
  assert.ok(Math.abs(turned(0.5) - 3) < 1e-9, 'one who hardly moves looks where he is about to go');
});

test('his body comes round step by step as he slows down, without a jump', async () => {
  const { bodyHeading } = await loaded;
  let last = bodyHeading({ facing: TRAVEL - 3, velocity: alongX(7) });
  for (let speed = 7; speed > 0; speed -= 0.1) {
    const heading = bodyHeading({ facing: TRAVEL - 3, velocity: alongX(speed) });
    assert.ok(Math.abs(heading - last) < 0.17, `${Math.abs(heading - last).toFixed(2)} rad between two speeds, at ${speed.toFixed(1)} m/s`);
    last = heading;
  }
});

test('a man who looks the way he goes is left alone', async () => {
  const { bodyHeading } = await loaded;
  for (const speed of [0, 2, 7]) assert.ok(Math.abs(bodyHeading({ facing: TRAVEL, velocity: alongX(speed) }) - TRAVEL) < 1e-9);
});

test('he turns the shorter way round, and no further than told', async () => {
  const { turnedTowards } = await loaded;
  assert.ok(Math.abs(turnedTowards(3, -3, 0.1) - 3.1) < 1e-9);
  assert.equal(turnedTowards(0, 0.05, 0.1), 0.05);
});

test('a man whose ball lies behind him comes round to it as far as a foot needs, until he runs', async () => {
  const { facingBall } = await loaded, off = (bearing, speed) => Math.abs(facingBall(0, { bearing, speed }) - bearing);
  for (const bearing of [-3, -2, 2, 3]) {
    assert.ok(off(bearing, 0.5) < 1.3, `a ball ${bearing} rad round is beside him or in front of him`);
    assert.equal(facingBall(0, { bearing, speed: 6 }), 0, 'at a run his legs have the say');
  }
  assert.equal(facingBall(0, { bearing: 1, speed: 0 }), 0, 'one that lies in front of him does not turn him');
});
