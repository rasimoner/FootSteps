const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture } = require('./support/simulation-scene.cjs');

test('both palms cradle the football in front of the shirt through the pivot', async () => {
  const { api, runtime, THREE } = await sceneFixture();
  const kit = api.simulationSceneKit({ primaryColor: '#228244', secondaryColor: '#ffffff' }, { slot: 'ST' });
  const actor = runtime.addPlayer({ id: 'nine', key: 'away:nine', side: 'opp', no: 9, role: 'ST', kit });
  const ball = new THREE.Object3D(), shadow = new THREE.Object3D();
  for (const heading of [0, .4, .8, 1.4, 2.4, Math.PI]) {
    actor.heading = heading;
    actor.model.rotation.y = heading;
    actor.bones.Spine.rotation.x = .46;
    actor.model.updateMatrixWorld(true);
    ball.position.set(1.5, 0.11, 0);
    api.presentGoalBall({ grip: { id: 'nine', weight: 1, reach: 1 } }, { runtime, ball, shadow });
    assertCradle(actor, ball, THREE);
  }
  assertBootGrounding(api, actor);
});

function assertCradle(actor, ball, THREE) {
  const hip = actor.bones.Hips.getWorldPosition(new THREE.Vector3());
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const right = new THREE.Vector3(-Math.cos(actor.heading), 0, Math.sin(actor.heading));
  for (const side of ['Left', 'Right']) {
    const wrist = actor.bones[side + 'Hand'].getWorldPosition(new THREE.Vector3());
    const elbow = actor.bones[side + 'ForeArm'].getWorldPosition(new THREE.Vector3());
    const palm = wrist.clone().addScaledVector(new THREE.Vector3(side === 'Right' ? -1 : 1, 0, 0)
      .applyQuaternion(actor.bones[side + 'Hand'].getWorldQuaternion(new THREE.Quaternion())), .055);
    const sign = side === 'Right' ? 1 : -1;
    assert.ok(wrist.clone().sub(ball.position).dot(right) * sign > .06, 'wrists never cross');
    assert.ok(palm.distanceTo(ball.position) <= .13, 'skin reaches the surface');
    assert.ok(elbow.clone().sub(hip).dot(right) * sign > .12, 'elbows stay beside the torso');
  }
  const chest = actor.bones.Spine2.getWorldPosition(new THREE.Vector3());
  assert.ok(ball.position.clone().sub(chest).dot(forward) > .31, 'running lean cannot push the shirt through the ball');
}

function assertBootGrounding(api, actor) {
  actor.model.position.y += .4;
  api.groundGoalCelebration(actor, { action: 'carryGoalBall' });
  assert.ok(Math.abs(api.footClearance(actor.bones)) <= .001, 'at least one boot is planted');
}

test('the visible Santra hands stay on the ball during the forward lean', async () => {
  const { api, runtime, THREE } = await sceneFixture();
  const kit = api.simulationSceneKit({ primaryColor: '#228244', secondaryColor: '#ffffff' }, { slot: 'ST' });
  const actor = runtime.addPlayer({ id: 'nine', key: 'away:nine', side: 'opp', no: 9, role: 'ST', kit });
  actor.bones.Spine.rotation.x = .53;
  const canvas = { getContext: () => ({ fillRect: () => null, fillText: () => null }) };
  api.dressCareerPlayer(actor, canvas);
  actor.syncBody(actor);
  const ball = new THREE.Object3D(), shadow = new THREE.Object3D();
  api.presentGoalBall({ grip: { id: 'nine', weight: 1 } }, { runtime, ball, shadow });
  for (const index of [7, 12]) {
    const hand = actor.body.skeleton.bones[index].localToWorld(new THREE.Vector3(0, -.26, 0));
    assert.ok(hand.distanceTo(ball.position) < .14, 'the rendered palm must touch the ball, not only the source rig');
  }
});

test('he who jumps for joy leaves the grass twice and comes down on both feet', async () => {
  const { heights, clearances } = await jumpForJoy(), flights = flightsOf(clearances);
  assert.equal(flights.length, 2, `he is off the grass ${flights.length} times`);
  for (const { highest, seconds } of flights) {
    assert.ok(highest > 0.25 && highest < 0.45, `a man jumps ${highest} m`);
    assert.ok(Math.abs(seconds - 2 * Math.sqrt(2 * highest / 9.81)) < 0.08, 'for as long as it takes to fall from there');
  }
  assert.ok(Math.min(...clearances) > -0.02, 'and never sinks in');
  for (const [index, height] of heights.entries()) if (index > 0) assert.ok(Math.abs(height - heights[index - 1]) < 0.07, 'his hips go up and down without a leap');
});

const PICTURE_SECONDS = 1 / 60, JUMPS_FOR_SECONDS = 2.3;

// How high his hips and the lower of his boots are, picture by picture, from a moment before he begins.
async function jumpForJoy() {
  const { api, runtime, actors } = await sceneFixture(), heights = [], clearances = [], starts = 10;
  for (let time = starts - 0.3; time < starts + JUMPS_FOR_SECONDS; time += PICTURE_SECONDS) {
    const celebration = time >= starts ? { action: 'jumpForJoy', time: starts } : null;
    actors.apply({ physicsTime: time, phase: 'goal', ball: { position: { x: 40, y: 0.11, z: 0 }, velocity: { x: 0, y: 0, z: 0 } }, contacts: [], players: [{ id: 'nine', teamId: 'user', slot: 'ST', position: { x: 30, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, heading: 0, number: 9, motionMode: 'walking', duel: {}, keeper: {}, celebration }] });
    const [actor] = runtime.players;
    actor.model.updateMatrixWorld(true);
    heights.push(actor.bones.Hips.matrixWorld.elements[13]);
    clearances.push(api.footClearance(actor.bones));
  }
  return { heights, clearances };
}

function flightsOf(clearances) {
  const flights = [], OFF_GRASS = 0.01;
  let flight = null;
  for (const height of clearances) {
    if (height <= OFF_GRASS) { flight = null; continue; }
    if (!flight) flights.push(flight = { highest: 0, seconds: 0 });
    flight.highest = Math.max(flight.highest, height);
    flight.seconds += PICTURE_SECONDS;
  }
  return flights.filter(({ seconds }) => seconds > 0.1);
}
