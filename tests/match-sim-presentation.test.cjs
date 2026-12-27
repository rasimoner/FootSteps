const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function sample() {
  const player = { id: 1, number: 9, teamId: 'user', direction: 1, slot: 'ST', motionMode: 'run',
    position: { x: 0, y: 0, z: 0 }, velocity: { x: 4, y: 0, z: 0 }, heading: Math.PI / 2, keeper: {}, duel: {} };
  return { players: [player], physicsTime: 0, phase: 'playing', contacts: [],
    ball: { position: { x: 0, y: .11, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, ownerId: 1 } };
}

test('manual cameras retain the original broadcast composition and automatic shots follow observed play', async () => {
  const { api, THREE } = await sceneFixture(), frame = sample();
  for (const mode of ['tv', 'close', 'stand']) {
    const camera = new THREE.PerspectiveCamera(), expected = new THREE.PerspectiveCamera();
    const original = api.createBroadcastCamera(expected), actual = api.createSimulationCamera(camera);
    const actor = { pos: new THREE.Vector3().copy(frame.players[0].position) };
    original.update({ ball: { p: new THREE.Vector3().copy(frame.ball.position) } }, { mode, a: actor }, 0, 390 / 844);
    actual.update(frame, 0, { aspect: 390 / 844, mode });
    assert.ok(camera.position.distanceTo(expected.position) < 1e-8, `${mode}: preserve original gantry`);
    assert.equal(camera.fov, expected.fov);
  }
  assert.equal(api.simulationCameraShot(frame, 'auto').mode, 'tv');
  frame.contacts = [{ type: 'goal', fromId: 1, teamId: 'user', time: 1 }];
  frame.physicsTime = .99;
  assert.equal(api.simulationCameraShot(frame, 'auto').mode, 'tv');
  frame.physicsTime = 1.5;
  assert.equal(api.simulationCameraShot(frame, 'auto').mode, 'close');
});

/* A header from ten metres past a defender: a camera that eased to whoever was nearest to the ball got to the keeper when it was over. */
test('up close the camera goes along with a shot, and has the keeper in the picture when he meets it, however the phone is held', async () => {
  const { api, THREE } = await sceneFixture(), FLIGHT_SECONDS = 0.7, PICTURES = 42;
  for (const end of [-1, 1]) for (const aspect of [390 / 808, 844 / 354]) {
    const camera = new THREE.PerspectiveCamera(), director = api.createSimulationCamera(camera), frame = sample(), [shooter] = frame.players;
    const from = new THREE.Vector3(end * 42.6, 2, -0.5), to = new THREE.Vector3(end * 50.2, 2.4, 2.6), way = to.clone().sub(from);
    const defender = { ...shooter, id: 3, teamId: 'away', position: { x: end * 46.5, y: 0, z: -1 } };
    frame.players.push({ ...shooter, id: 2, teamId: 'away', slot: 'GK', position: { x: to.x, y: 0, z: to.z } }, defender);
    shooter.position = { x: from.x, y: 0, z: from.z };
    frame.ball.position = { ...from };
    director.update(frame, 0, { aspect, mode: 'close' });
    Object.assign(frame.ball, { ownerId: null, shot: { fromId: 1, teamId: 'user' }, velocity: way.clone().setY(0).divideScalar(FLIGHT_SECONDS) });
    for (let picture = 1; picture <= PICTURES; picture++) {
      frame.ball.position = { ...from.clone().addScaledVector(way, picture / PICTURES) };
      director.update(frame, FLIGHT_SECONDS / PICTURES, { aspect, mode: 'close' });
    }
    camera.updateMatrixWorld(true);
    const seen = to.clone().project(camera);
    assert.ok(Math.abs(seen.x) < 0.8 && Math.abs(seen.y) < 0.8, `the keeper is at ${seen.x.toFixed(2)}, ${seen.y.toFixed(2)} of a picture ${aspect.toFixed(2)} wide`);
  }
});

test('crowd and flag shader clocks move with physics and only the scoring end celebrates', async () => {
  const { api } = await sceneFixture(), frame = sample();
  const material = () => ({ uniforms: Object.fromEntries(['uTime', 'uExcite', 'uExciteAway'].map(key => [key, { value: 0 }])) });
  const stadium = { crowdMat: material(), flagMat: material() };
  frame.contacts = [{ type: 'goal', fromId: 1, teamId: 'user', time: 1 }];
  frame.physicsTime = 1.5;
  api.animateSimulationCrowd(stadium, frame, true);
  for (const mat of [stadium.crowdMat, stadium.flagMat]) {
    assert.equal(mat.uniforms.uTime.value, 1.5);
    assert.ok(mat.uniforms.uExcite.value > .8);
    assert.ok(mat.uniforms.uExciteAway.value < .1);
  }
  api.animateSimulationCrowd(stadium, frame, false);
  assert.ok(stadium.flagMat.uniforms.uExciteAway.value > .8);
});

test('an observed goal raises scorer hands while his running feet and root follow the engine', async () => {
  const fixture = await sceneFixture(), frame = sample();
  frame.physicsTime = 1.6;
  frame.contacts = [{ type: 'goal', fromId: 1, teamId: 'user', time: 1 }];
  fixture.actors.apply(frame);
  const actor = fixture.runtime.players[0], point = name => actor.bones[name].getWorldPosition(new fixture.THREE.Vector3());
  assert.ok(point('LeftHand').y > point('Head').y - .2);
  assert.ok(point('RightHand').y > point('Head').y - .2);
  assert.equal(actor.model.position.x, frame.players[0].position.x);
  frame.contacts.push({ type: 'pass', fromId: 1, time: 1.7 });
  frame.physicsTime = 1.75;
  fixture.actors.apply(frame);
  assert.equal(actor.act.name, 'pass', 'the next real action takes priority');
});

test('running boots plant on the grass instead of dragging through the stance', async () => {
  const fixture = await sceneFixture(), frame = sample();
  // How he plays the ball has its own tests.
  frame.ball.ownerId = null;
  frame.ball.position.z = 10;
  let previous = {}, planted = 0, worst = 0;
  for (let i = 0; i < 120; i++) {
    frame.physicsTime = i / 60;
    frame.players[0].position.x = i * 4 / 60;
    fixture.actors.apply(frame);
    const actor = fixture.runtime.players[0];
    for (const side of ['Left', 'Right']) {
      const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new fixture.THREE.Vector3());
      if (previous[side]?.y < .055 && toe.y < .055) { worst = Math.max(worst, Math.hypot(toe.x - previous[side].x, toe.z - previous[side].z)); planted++; }
      previous[side] = toe;
    }
    assert.equal(actor.model.position.x, frame.players[0].position.x);
  }
  assert.ok(planted > 10, 'both legs have readable ground contacts');
  assert.ok(worst < .025, `stance drift per 60 Hz frame: ${worst}`);
});
