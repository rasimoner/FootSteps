const test = require('node:test');
const assert = require('node:assert/strict');
const { Vector3 } = require('three');
const { bundleModules } = require('./support/simulation-scene.cjs');

/* Which touches of the ball a man can play without bending as no man does. Seen from him: he stands at the origin and looks
   along z, his left is at positive x. */
const loaded = bundleModules(['scene-touch-reach.js']), AHEAD = new Vector3(0, 0, 1), BACK = new Vector3(0, 0, -1), SIDES = { Left: 1, Right: -1 }, REACHED = 1;

const manAt = speed => ({ actor: { model: { scale: { y: 1 } } }, positionAt: () => new Vector3(), bodyAt: () => AHEAD.clone(), velocityAt: () => AHEAD.clone().multiplyScalar(speed) });
const touch = (side, style, { push, ahead, aside = 0.05 }) => ({ side, style, after: 0, push: push.clone(), met: new Vector3(aside * SIDES[side], 0.11, ahead) });

test('a sole plays only a ball that is in front of him and near', async () => {
  const { stretchTo } = await loaded, needed = (side, ahead) => stretchTo(manAt(0), touch(side, 'sole', { push: BACK, ahead }));
  for (const side of Object.keys(SIDES)) {
    assert.ok(needed(side, 0.45) < REACHED, 'he takes back a ball half a step ahead of him');
    for (const ahead of [0.1, 0, -0.3, 0.8]) assert.equal(needed(side, ahead), Infinity, `not one ${ahead} m ahead of him`);
  }
});

test('a man who runs on does not roll the ball along under his sole', async () => {
  const { stretchTo } = await loaded, [stands, runs] = [0, 4].map(speed => stretchTo(manAt(speed), touch('Right', 'sole', { push: AHEAD, ahead: 0.45 })));
  assert.ok(stands < REACHED);
  assert.equal(runs, Infinity);
});

test('no boot goes back for a ball behind him, nor far across to one on the other side', async () => {
  const { stretchTo } = await loaded, pushes = [AHEAD, BACK, new Vector3(1, 0, 0), new Vector3(-1, 0, 0)];
  for (const side of Object.keys(SIDES)) for (const style of ['low', 'sole']) for (const push of pushes) {
    assert.ok(stretchTo(manAt(2), touch(side, style, { push, ahead: -0.45 })) >= REACHED, `the ${side} ${style} boot goes back`);
    assert.ok(stretchTo(manAt(2), touch(side, style, { push, ahead: 0.35, aside: -0.4 })) >= REACHED, `the ${side} ${style} boot goes across`);
  }
});

test('a touch that has begun may go a little further than one he only thinks of', async () => {
  const { stretchTo } = await loaded, far = touch('Left', 'low', { push: AHEAD, ahead: 0.88 });
  assert.ok(stretchTo(manAt(2), far) > REACHED);
  assert.ok(stretchTo(manAt(2), far, 1.12) < REACHED);
});

test('the boot turns its inside or its outside to the way the ball goes, and no further than a foot turns', async () => {
  const { bootFacing } = await loaded, turnedOut = (side, push) => bootFacing(0, { side, push }) * SIDES[side], left = new Vector3(1, 0, 0), right = new Vector3(-1, 0, 0);
  assert.equal(bootFacing(0, { side: 'Left', push: AHEAD }), 0, 'straight ahead for a push ahead');
  for (const [side, inwards] of [['Left', right], ['Right', left]]) {
    const across = inwards.clone().add(AHEAD).normalize(), away = inwards.clone().negate().add(AHEAD).normalize();
    assert.ok(turnedOut(side, across) > 0.2, `the ${side} boot turns out for its inside`);
    assert.ok(turnedOut(side, away) < -0.2, `the ${side} boot turns in for its outside`);
    for (const push of [across, away, inwards, BACK]) assert.ok(Math.abs(turnedOut(side, push)) <= 0.4 + Number.EPSILON);
  }
});
