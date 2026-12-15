const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');

const player = (id, teamId, { x, z, slot = 'ST' }) => ({ id, teamId, slot, position: { x, y: 0, z }, heading: 0 });
const scorer = player('nine', 'away', { x: -47, z: 4 });
const opponent = player('marker', 'home', { x: -47, z: 4.2 });
const teammates = [player('ten', 'away', { x: -45, z: 5 }), player('seven', 'away', { x: -42, z: 6 }), player('one', 'away', { x: -46, z: 4, slot: 'GK' })];
const contact = { type: 'goal', teamId: 'away', fromId: 'nine', toPos: { x: -52.5, y: 3 }, time: 30, matchTime: 89 * 60 };
const frameAt = (score, time = .65) => ({ phase: 'goal', physicsTime: contact.time + time, contacts: [{ ...contact, score }],
  players: [scorer, opponent, ...teammates], ball: { position: { x: 0, y: 0, z: 0 } } });

test('goals choose normal, deficit and one late go-ahead celebration from the actual scoreboard', async () => {
  const { goalCelebrationKind } = await loadScene();
  const classify = (home, away, matchTime = contact.matchTime) => goalCelebrationKind({ ...contact, matchTime, score: { home, away } });
  assert.equal(classify(0, 1), 'knee-slide');
  assert.equal(classify(1, 2, 80 * 60), 'fist-pump');
  assert.equal(classify(2, 1), 'retrieve');
  assert.equal(classify(2, 2), 'fist-pump', 'an equaliser is not a go-ahead');
  assert.equal(classify(0, 2), 'fist-pump', 'extending a lead is not a late winner');
  assert.equal(goalCelebrationKind({ ...contact, teamId: 'home', score: { home: 2, away: 1 } }), 'knee-slide');
});

test('one scorer slides, teammates join and opponents retain their original positions', async () => {
  const { createGoalCelebration } = await loadScene();
  const director = createGoalCelebration(), frame = frameAt({ home: 0, away: 1 });
  const before = structuredClone(frame);
  const shot = director.sample(frame), staged = shot.frame;
  assert.equal(shot.kind, 'knee-slide');
  assert.equal(staged.players.filter(player => player.celebration?.action === 'kneeSlide').length, 1);
  assert.ok(staged.players.find(player => player.id === 'ten').celebration);
  assert.strictEqual(staged.players.find(player => player.id === 'marker'), opponent);
  assert.deepEqual(frame, before);
  assert.equal(director.sample({ ...frame, physicsTime: 31.5 }), null, 'the existing crowd cut can take over');
  assert.equal(director.sample({ ...frame, phase: 'playing' }), null);
});

test('the urgent scorer takes the ball from the net and runs toward the centre', async () => {
  const { createGoalCelebration } = await loadScene();
  const director = createGoalCelebration(), score = { home: 3, away: 2 };
  const start = director.sample(frameAt(score, .11));
  assert.equal(start.kind, 'retrieve');
  assert.ok(start.frame.ball.position.x < -52.5);
  assert.equal(start.grip, null);
  const finish = director.sample(frameAt(score, 1.05));
  assert.equal(finish.grip.id, scorer.id);
  assert.equal(finish.grip.weight, 1);
  assert.ok(finish.focus.x > -51.25 && finish.focus.x < -50, 'two measured steps head towards the centre');
});

test('late slide ends near a real corner on the scoring end at either end of the pitch', async () => {
  const { createGoalCelebration } = await loadScene();
  for (const sign of [-1, 1]) {
    const frame = frameAt({ home: 0, away: 1 }, 1.1);
    frame.contacts[0].toPos = { x: sign * 52.5, y: sign * 2 };
    frame.players[0] = player('nine', 'away', { x: sign * 42, z: sign * 3 });
    const shot = createGoalCelebration().sample(frame);
    assert.equal(Math.sign(shot.focus.x), sign);
    assert.equal(Math.sign(shot.focus.z), sign);
    assert.ok(Math.hypot(sign * 52.5 - shot.focus.x, sign * 34 - shot.focus.z) < 3);
  }
});

test('a distant same-shirt teammate still enters the normal shot; a closer opponent does not run to the scorer', async () => {
  const { createGoalCelebration } = await loadScene();
  const director = createGoalCelebration();
  const distantMate = player('far', 'away', { x: -21, z: 0 });
  const before = frameAt({ home: 1, away: 3 }, .16);
  before.players = [scorer, opponent, distantMate];
  const after = { ...before, physicsTime: contact.time + .96,
    players: [scorer, { ...opponent, position: { ...opponent.position, z: 10 } }, distantMate] };
  const early = director.sample(before).frame.players;
  const later = director.sample(after).frame.players;
  assert.equal(later[2].celebration.action, 'greetScorer');
  assert.ok(later[2].position.distanceTo(later[0].position) < early[2].position.distanceTo(early[0].position));
  assert.deepEqual(later[1].position, opponent.position, 'opponent stays in the background instead of jogging in');
  assert.equal(later[1].celebration, undefined);
});

test('both palms cradle the football in front of the shirt through the pivot', async () => {
  const { sceneFixture } = require('./support/simulation-scene.cjs');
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
  const { sceneFixture } = require('./support/simulation-scene.cjs');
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
