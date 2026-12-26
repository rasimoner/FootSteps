const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { drawReplay, openView, samplesOf } = require('../tools/foot-report/drawn-match.cjs');
const { readFeet } = require('../tools/foot-report/stands.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');

/* Whoever the camera does not see is posed a few times a second only: a phone has that much less to work out. Nobody can
   tell. The ones in the picture are drawn as they always were, and a replay shows everybody without a boot that slides. */
const VIEW = path.join(__dirname, '..'), LANDSCAPE = 844 / 390, SEEN_WITHIN = 1e-9, LONGEST_REST_SECONDS = 0.12, STRETCH = { mode: 'manager', seed: 2, skipSeconds: 20, seconds: 12 };

async function watchStretch() {
  const api = await loadStrikeGame(), frames = recordStretch(api, STRETCH), full = await openView(VIEW), thinned = await openView(VIEW), { scene: { api: view, THREE } } = thinned;
  const camera = new THREE.PerspectiveCamera(35, LANDSCAPE, 0.1, 400), lens = { time: Infinity, x: 0, z: 0, full: true }, pictures = [];
  for (const { time, sample } of samplesOf(frames, thinned.sampler)) {
    view.followBall(camera, lens, sample);
    const ball = full.scene.actors.apply(sample).ball.position, restedBall = thinned.scene.actors.apply(sample, camera).ball.position;
    pictures.push({ time, sameBall: Math.hypot(ball.x - restedBall.x, ball.y - restedBall.y, ball.z - restedBall.z) < SEEN_WITHIN, players: sample.players.map(({ id }) => ({ id, seen: isSeen({ THREE, camera }, actorOf(full, id)), apart: apartFrom(actorOf(full, id), actorOf(thinned, id)), posedAt: actorOf(thinned, id).scenePoseTime })) });
  }
  return pictures;
}

const actorOf = ({ scene: { runtime } }, id) => runtime.players.find(player => player.id === id && !player.offPitch);

// Some part of him is inside the picture.
function isSeen({ THREE, camera }, { bones }) {
  return Object.values(bones).some(bone => {
    const { x, y } = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).project(camera);
    return Math.abs(x) <= 1 && Math.abs(y) <= 1;
  });
}

const apartFrom = (actor, other) => Math.max(...Object.keys(actor.bones).map(name => Math.max(...actor.bones[name].matrixWorld.elements.map((value, index) => Math.abs(value - other.bones[name].matrixWorld.elements[index])))));

test('those outside the picture are posed a few times a second, whoever is in it every time', async () => {
  const pictures = await watchStretch(), everybody = pictures.flatMap(({ time, players }) => players.map(player => ({ ...player, time })));
  const unseen = everybody.filter(({ seen }) => !seen), rested = everybody.filter(({ time, posedAt }) => posedAt !== time);
  assert.ok(unseen.length > everybody.length / 4, 'the camera does not see all of them');
  assert.ok(rested.length > unseen.length / 2, `${rested.length} of ${unseen.length} unseen poses are left out`);
  assert.ok(rested.every(({ seen }) => !seen), 'whoever is in the picture is posed for it');
  assert.ok(rested.every(({ time, posedAt }) => time - posedAt < LONGEST_REST_SECONDS), 'nobody is left alone for long');
});

test('whoever stays in the picture is drawn exactly as when nobody rests', async () => {
  const pictures = await watchStretch(), left = new Set();
  // Until the ball gets to one who has been outside it: his own steps roll it on then.
  const until = pictures.findIndex(({ sameBall }) => !sameBall), before = pictures.slice(0, until < 0 ? pictures.length : until);
  let compared = 0;
  for (const { players } of before) for (const { id, seen, apart } of players) {
    if (!seen) left.add(id);
    if (left.has(id)) continue;
    compared++;
    assert.ok(apart < SEEN_WITHIN, `${id} is ${apart} off without ever having been out of the picture`);
  }
  assert.ok(compared > before.length, 'some of them are always in it');
});

test('a replay shows those who were outside the picture without a boot that slides', async () => {
  const api = await loadStrikeGame(), frames = recordStretch(api, STRETCH), { THREE, api: view } = (await openView(VIEW)).scene;
  const camera = new THREE.PerspectiveCamera(35, LANDSCAPE, 0.1, 400), lens = { time: Infinity, x: 0, z: 0, full: true };
  const { stands, picture } = readFeet(await drawReplay(frames, { view: VIEW, watch: sample => { view.followBall(camera, lens, sample); return camera; } }));
  assert.equal(stands['all on their feet'].slidesPerMinute, 0, 'no boot goes over the grass');
  assert.ok(picture.deepestCentimetres <= 1, `a boot is ${picture.deepestCentimetres} cm in the grass`);
});

test('whoever is neither in the picture nor throws a shadow into it is not drawn at all', async () => {
  const { drawScenePicture } = await loadScene(), THREE = await import('three');
  const drawn = [], playerAt = x => ({ body: new THREE.Object3D(), model: new THREE.Object3D().translateX(x) });
  const players = [playerAt(0), playerAt(45), playerAt(-45)], camera = new THREE.PerspectiveCamera(35, LANDSCAPE, 0.1, 400);
  camera.position.set(0, 12, 28); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const stage = { rehearsed: true, camera, scene: new THREE.Scene(), guardResolution() {}, stadium: { sun: new THREE.DirectionalLight() },
    runtime: { players, scaleOutlines() {} }, outline: { renderOutline() {} },
    renderer: { domElement: { width: 844, height: 390 }, render: () => drawn.push(players.map(({ model }) => model.visible)) } };
  drawScenePicture(stage, new THREE.Vector3());
  assert.deepEqual(drawn, [[true, false, false]]);
  assert.ok(players.every(({ model }) => model.visible), 'they are still there for the next picture');
});
