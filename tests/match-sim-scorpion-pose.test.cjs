const { test } = require('node:test');
const assert = require('node:assert/strict');
const { keeperScene } = require('./support/keeper-scene.cjs');

for (const direction of [-1, 1]) test(`scorpion's folded heels contact the real keeper-plane ball without sliding his root (${direction})`, async () => {
  const heading = direction * Math.PI / 2;
  const scene = await keeperScene({ heading, direction, keeper: { mode: 'set', reactionAt: null, target: null } });
  const { frame, sample, THREE } = scene;
  const time = 2;
  frame.ball.position = { x: 48, y: 1.53, z: 0 };
  sample.keeperPresentation = { scorpion: { startTime: time - .55, contactTime: time, heading, target: { x: 48, y: 0, height: 1.42 } } };
  const before = JSON.stringify(frame.ball);
  const actor = scene.draw(time);
  const ball = new THREE.Vector3().copy(frame.ball.position);
  const heels = ['LeftFoot', 'RightFoot'].map(name => scene.bone(name));
  const gap = Math.min(...heels.map(heel => heel.distanceTo(ball)));
  assert.ok(gap < .3, `physical heel gap: ${gap}`);
  const head = scene.bone('Head');
  const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
  assert.ok(heels.every(heel => heel.clone().sub(head).dot(forward) < 0));
  assert.equal(actor.model.position.x, sample.position.x);
  assert.equal(actor.model.position.z, sample.position.z);
  assert.equal(JSON.stringify(frame.ball), before);
});

test('scorpion take-off, land and recover are continuous, with a grounded model root', async () => {
  const scene = await keeperScene({ keeper: { mode: 'set', reactionAt: null, target: null } });
  scene.sample.keeperPresentation = { scorpion: { contactTime: 2 } };
  const names = ['Hips', 'Head', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'];
  let previous, maximum = 0, minimum = Infinity;
  for (let i = 0; i <= 300; i++) {
    const actor = scene.draw(1.4 + i / 120);
    assert.equal(actor.model.position.x, 48);
    const bones = names.map(name => scene.bone(name));
    if (previous) for (const [index, point] of bones.entries()) maximum = Math.max(maximum, point.distanceTo(previous[index]));
    minimum = Math.min(minimum, ...bones.map(point => point.y));
    previous = bones;
  }
  assert.ok(maximum < .16, `maximum 120fps bone displacement ${maximum}m`);
  assert.ok(minimum >= 0, `minimum tracked bone height ${minimum}m`);
  assert.ok(scene.bone('Head').y > 1.45, 'returns to standing');
});
