const assert = require('node:assert/strict');
const { test } = require('node:test');
const { goalShowFixture } = require('./support/goal-show.cjs');

const LONGEST_SECONDS = 20, FRAME_SECONDS = 1 / 60, HAIR_METRES = 0.2, SCREENS = { landscape: { width: 844, height: 390 }, portrait: { width: 390, height: 844 } };

// Every picture of the replay of the preview's first goal: which shot it belongs to, from where it is seen and where everybody is.
async function replayOf(size) {
  const fixture = await goalShowFixture({ size }), { page, show, match, told, stage, THREE, onPage } = fixture, pictures = [];
  await onPage(() => {
    assert.ok(show.takesOver(match));
    page.run(LONGEST_SECONDS, () => {
      if (show.active && show.timeline.part === 'replay') pictures.push({ order: show.replay.order, time: show.replay.time, view: told.pose, ball: stage.ball.position.clone(), boneOf: bonesOf(stage.runtime.players.find(({ key }) => key === show.cast.scorer), THREE) });
      return !show.active;
    });
  });
  assert.deepEqual(told.failures, []);
  return { ...fixture, pictures, netAt: show.net.time, aspect: show.cast.aspect };
}

function bonesOf(actor, THREE) {
  actor.model.updateMatrixWorld(true);
  const placeOf = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  return { hair: placeOf('Head').add(new THREE.Vector3(0, HAIR_METRES, 0)), left: placeOf('LeftFoot'), right: placeOf('RightFoot') };
}

for (const [name, size] of Object.entries(SCREENS)) {
  test(`the strike shows the scorer from head to boots, with the ball (${name})`, async () => {
    const { pictures, view: { isInPicture }, aspect } = await replayOf(size), strike = pictures.filter(({ order }) => order === 1);
    assert.ok(strike.length > 30);
    for (const { view, ball, boneOf, time } of strike) for (const [what, point] of Object.entries({ ...boneOf, ball })) assert.ok(isInPicture(view, point, aspect), `his ${what} is outside at ${time}`);
  });

  test(`the ball is seen in the net for a while, and in the picture until the end (${name})`, async () => {
    const { pictures, netAt, view: { isInPicture }, aspect } = await replayOf(size), inNet = pictures.filter(({ order, time }) => order === 2 && time >= netAt);
    assert.ok(inNet.length * FRAME_SECONDS >= 0.4, `${inNet.length} pictures`);
    for (const { view, ball, time } of inNet) assert.ok(isInPicture(view, ball, aspect), `the ball is outside at ${time}`);
  });
}

