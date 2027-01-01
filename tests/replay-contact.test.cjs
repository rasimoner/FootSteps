const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { labFixture } = require('./support/lab.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { ball: { radius } } = require('../src/data/match-sim.json');

const PICTURES_PER_SECOND = 60, METRES_PER_SECOND = 5, JUST_BEFORE_THE_PICTURE = 0.014, SHOT = { picture: 300, x: 20, height: 0.3 }, MILLIMETRE = 0.001;

function kickOff() {
  const { api, input } = labFixture({ seed: 1 }), game = loadGame({ quiet: true });
  return game.api.sampleSimulationScene({ frame: game.api.captureSimulationFrame(api.createSimulation(input)) }, { immediate: true });
}

// Everybody runs as fast as ever, and a shot leaves the boot a moment after one of the pictures.
async function recordedRun() {
  const scene = await sceneFixture(), { runtime, THREE } = scene, ball = new THREE.Object3D();
  scene.actors.apply(kickOff());
  const replay = scene.api.createSimulationReplay(runtime, ball, new THREE.PerspectiveCamera()), shotAt = SHOT.picture / PICTURES_PER_SECOND - JUST_BEFORE_THE_PICTURE;
  for (let picture = 0; picture <= 360; picture++) {
    const physicsTime = picture / PICTURES_PER_SECOND, shot = { type: 'shot', time: shotAt, fromPos: { x: SHOT.x, y: 0 }, height: SHOT.height };
    runtime.S.t = physicsTime;
    for (const player of runtime.players) player.model.position.x = METRES_PER_SECOND * physicsTime;
    replay.record({ physicsTime, contacts: picture < SHOT.picture ? [] : [shot] });
  }
  const [{ key, id }] = runtime.players;
  assert.ok(replay.start({ type: 'goal', eventTime: 360 / PICTURES_PER_SECOND, key, fromId: id, direction: 1 }));
  return { replay, runtime, ball, shotAt };
}

test('a shot between two pictures is shown where it was, and nobody hurries to it in the replay', async () => {
  const { replay, runtime, ball, shotAt } = await recordedRun(), { start, end } = replay.metadata, [runner] = runtime.players;
  assert.ok(start < shotAt && shotAt < end, 'the shot is in the replay');
  for (let time = shotAt - 0.05; time < shotAt + 0.05; time += 0.005) {
    replay.seek((time - start) / (end - start), 1);
    assert.ok(Math.abs(runner.model.position.x - METRES_PER_SECOND * time) < MILLIMETRE, `he is ${(runner.model.position.x - METRES_PER_SECOND * time).toFixed(3)} m ahead of himself`);
  }
  replay.seek((shotAt - start) / (end - start), 1);
  assert.ok(Math.abs(ball.position.x - SHOT.x) < MILLIMETRE && Math.abs(ball.position.y - SHOT.height - radius) < MILLIMETRE, 'the ball is at his boot');
});
