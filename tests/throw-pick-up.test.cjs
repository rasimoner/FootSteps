const test = require('node:test');
const assert = require('node:assert/strict');
const { handAtRestart } = require('./support/hand-at-restart.cjs');
const { captureFrame } = require('./support/strike-film.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

const THROW = { kind: 'throwIn', ball: [45, 34], taker: { slot: 'CM', metres: 6 }, manual: false }, PICTURES = [1, 2, 3, 4, 5, 6].map(index => index / 60), JUMP_METRES = 0.25;

// The taker comes running, and how he and the ball are drawn then: picture by picture until it is thrown.
async function throwFilm() {
  const { api, simulation, restart, step, inPlay } = handAtRestart(THROW), { api: view, runtime, actors, THREE } = await sceneFixture(), pictures = [];
  const ball = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial()), shadow = ball.clone();
  shadow.material = ball.material.clone();
  const drawn = view.createSimulationBallView(ball, shadow, { runtime });
  let previousFrame = captureFrame(simulation, api);
  while (!inPlay()) {
    step();
    const frame = captureFrame(simulation, api);
    for (const accumulatorSeconds of PICTURES) {
      const picture = actors.apply(api.sampleSimulationScene({ previousFrame, frame, accumulatorSeconds })), actor = runtime.players.find(({ id }) => id === restart.takerId);
      drawn.apply(picture);
      const [left, right, head] = ['LeftHand', 'RightHand', 'Head'].map(name => actor.bones[name].getWorldPosition(new THREE.Vector3()));
      pictures.push({ held: picture.ball.heldBy === actor.id, hands: left.add(right).multiplyScalar(0.5), head: head.y, ball: ball.position.clone() });
    }
    previousFrame = frame;
  }
  return pictures;
}

test('a thrower bends down for the ball, takes it off the grass and brings it up over his head; it never jumps into his hands', async () => {
  const pictures = await throwFilm(), taken = pictures.findIndex(({ held }) => held), at = pictures[taken], lowered = pictures[0].head - at.head;
  assert.ok(taken > 0);
  assert.ok(lowered > 0.35, `his head comes down ${lowered.toFixed(2)} m`);
  assert.ok(at.ball.y < 0.12, 'until then it lies on the grass');
  const inHands = pictures.slice(taken).find(({ hands, ball }) => hands.distanceTo(ball) < 0.05);
  assert.ok(inHands.ball.y < 0.6, `they close round it ${inHands.ball.y.toFixed(2)} m above the grass`);
  for (const [index, { ball }] of pictures.entries()) if (index >= taken) {
    const moved = ball.distanceTo(pictures[index - 1].ball);
    assert.ok(moved < JUMP_METRES, `${moved.toFixed(2)} m in one picture`);
  }
  const { ball, head } = pictures.at(-1);
  assert.ok(ball.y > head, 'he throws it from over his head');
});
