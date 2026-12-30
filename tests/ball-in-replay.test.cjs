const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');
const { shootsAt } = require('./support/preview-scenes.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { clock: { stepSeconds } } = require('../src/data/match-sim.json');

/* The slow motion of a goal that curled round the keeper: the ball flies and turns there as it did on the pitch. The match is the first
   scene of the preview page. */
const SAVE = path.join(__dirname, '../tools/preview/page/saves/curled-shot.json'), PICTURES_A_STEP = 6, NEAREST_PICTURE_SECONDS = 0.01, SMALLEST_BEND_METRES = 0.15;

function framesOfTheGoal() {
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4', fs.readFileSync(SAVE, 'utf8')]]) }), frames = [plain(api.captureSimulationFrame(api.M.simulation))];
  const watched = { ...api, stepDerby: (...input) => { api.stepDerby(...input); frames.push(plain(api.captureSimulationFrame(api.M.simulation))); } };
  assert.equal(shootsAt(watched, { metresToTheRight: -3, afterSeconds: 1.5, power: 0.3, kind: 'placed' }), 'goal');
  return { api, frames };
}

async function recordedGoal() {
  const { api, frames } = framesOfTheGoal(), { actors, runtime, THREE, api: view } = await sceneFixture(), pictures = [];
  const ball = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial()), shown = view.createSimulationBallView(ball, ball.clone(), { runtime });
  const replay = view.createSimulationReplay(runtime, ball, new THREE.PerspectiveCamera());
  frames.slice(1).forEach((frame, index) => {
    for (let part = 1; part <= PICTURES_A_STEP; part++) {
      const drawn = actors.apply(api.careerScenePicture(api.sampleSimulationScene({ frame, previousFrame: frames[index], accumulatorSeconds: part / PICTURES_A_STEP * stepSeconds }), null));
      shown.apply(drawn);
      runtime.S.t = drawn.physicsTime;
      replay.record(drawn);
      pictures.push({ time: drawn.physicsTime, place: ball.position.clone(), turn: ball.quaternion.clone() });
    }
  });
  return { ball, replay, pictures, events: frames.at(-1).contacts };
}

test('the slow motion of a curled goal shows the ball where it was and turned as it was', async () => {
  const { ball, replay, pictures, events } = await recordedGoal(), [shot, goal] = ['shot', 'goal'].map(type => events.findLast(event => event.type === type));
  assert.ok(replay.startGoal(goal));
  const { start, end } = replay.metadata, flight = pictures.filter(({ time }) => time > shot.time + stepSeconds && time < goal.time - NEAREST_PICTURE_SECONDS);
  for (const { time, place, turn } of flight) {
    replay.seek((time - start) / (end - start), 1);
    assert.ok(ball.position.distanceTo(place) < 0.02, `${ball.position.distanceTo(place).toFixed(3)} m away at ${time.toFixed(2)}`);
    assert.ok(ball.quaternion.angleTo(turn) < 0.05, 'turned the same way');
  }
  const [first, middle, last] = [flight[0], flight[Math.floor(flight.length / 2)], flight.at(-1)].map(({ place }) => place), straight = first.z + (last.z - first.z) * (middle.x - first.x) / (last.x - first.x);
  assert.ok(Math.abs(middle.z - straight) > SMALLEST_BEND_METRES, `bends ${Math.abs(middle.z - straight).toFixed(2)} m`);
});
