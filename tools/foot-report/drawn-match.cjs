const path = require('node:path');
const { readBootPoints } = require('./boot-points.cjs');

const PICTURES_PER_SECOND = 60, SIDES = ['Left', 'Right'], KEEPER_DOWN_SECONDS = 1.8, NANOSECONDS_PER_MILLISECOND = 1e6;
const SLOW_MOTION = 0.5, REPLAY_MARGIN_SECONDS = 1.2, REPLAY_GAP_SECONDS = 0.05;
const OFF_HIS_FEET = /dive|cheer|fall|slide|kneel|bicycle|scorpion/i;

/* Draws every picture of a recorded stretch as a phone shows it and keeps where the boots are. `view` is the checkout
   whose view draws them, so that two versions can be asked about the same match. The scripted keyboard holds
   `performance.now` still, so the cost is read from the process clock. */
async function drawStretch(frames, { view }) {
  const { scene, soleOf, sampler } = await openView(view), pictures = [];
  let drawingMilliseconds = 0;
  for (const { time, sample } of samplesOf(frames, sampler)) {
    const started = process.hrtime.bigint();
    scene.actors.apply(sample);
    drawingMilliseconds += Number(process.hrtime.bigint() - started) / NANOSECONDS_PER_MILLISECOND;
    pictures.push({ time, players: sample.players.map(player => readPlayer({ scene, soleOf, time }, player)) });
  }
  return { pictures, millisecondsPerPicture: drawingMilliseconds / pictures.length };
}

/* The same stretch the way a goal is shown again: its last seconds, kept a few pictures apart, played back slowly. `watch`
   says through which camera a picture was seen live; without one everybody was in it. */
async function drawReplay(frames, { view, watch }) {
  const { scene, soleOf, sampler } = await openView(view), { runtime, THREE } = scene, replay = scene.api.createSimulationReplay(runtime, new THREE.Object3D(), new THREE.PerspectiveCamera()), offHisFeet = new Map();
  for (const { time, sample } of samplesOf(frames, sampler)) {
    scene.actors.apply(sample, watch?.(sample));
    replay.record(sample);
    offHisFeet.set(time, new Set(sample.players.filter(player => isOffHisFeet(actorOf(runtime, player.id), { sample: player, time })).map(({ id }) => id)));
  }
  const shown = runtime.players.filter(player => !player.offPitch), end = frames.at(-1).physicsTime - REPLAY_MARGIN_SECONDS;
  if (!replay.start({ type: 'goal', eventTime: end, key: shown[0].key, fromId: shown[0].id, direction: 1 })) throw new Error('there is nothing to show again');
  return playBack(replay, { shown, soleOf, THREE, isDown: (id, time) => [...offHisFeet].some(([at, ids]) => Math.abs(at - time) < REPLAY_GAP_SECONDS && ids.has(id)) });
}

function playBack(replay, { shown, soleOf, THREE, isDown }) {
  const { start, end } = replay.metadata, pictures = [];
  for (let time = start; time < end; time += SLOW_MOTION / PICTURES_PER_SECOND) {
    replay.seek((time - start) / (end - start), 1);
    pictures.push({ time, players: shown.map(actor => { actor.model.updateMatrixWorld(true); return { ...readBody(actor, { soleOf, THREE }), relocated: false, offHisFeet: isDown(actor.id, time) }; }) });
  }
  return pictures;
}

/* `sampler` reads the pictures out of a recorded stretch the way that version does: which way a man looks is part of how he
   is drawn. */
async function openView(view) {
  const { sceneFixture } = require(path.join(view, 'tests/support/simulation-scene.cjs')), { SRC, locate } = require(path.join(view, 'tests/support/game.cjs'));
  const scene = await sceneFixture({ sizeOf: shirtSize });
  return { scene, soleOf: await readBootPoints({ SRC, locate, THREE: scene.THREE }), sampler: await require(path.join(view, 'tools/strike-report/game-bundle.cjs')).loadStrikeGame() };
}

// The pictures of a stretch in the order they are drawn. In a match that is played `speed` times as fast they are further apart.
function* samplesOf(frames, sampler, { speed = 1 } = {}) {
  let index = 1;
  for (let time = frames[0].physicsTime; time < frames.at(-1).physicsTime; time += speed / PICTURES_PER_SECOND) {
    while (frames[index].physicsTime < time) index++;
    yield { time, sample: sampler.sampleSimulationScene({ previousFrame: frames[index - 1], frame: frames[index], accumulatorSeconds: time - frames[index - 1].physicsTime }) };
  }
}

// Men of different heights, the same ones in every version.
const shirtSize = ({ no }) => 0.95 + no % 5 * 0.025;

const actorOf = (runtime, id) => runtime.players.find(player => player.id === id && !player.offPitch);

function readPlayer({ scene: { runtime, THREE }, soleOf, time }, sample) {
  const actor = actorOf(runtime, sample.id);
  return { ...readBody(actor, { soleOf, THREE }), relocated: !!sample.relocated, offHisFeet: isOffHisFeet(actor, { sample, time }) };
}

function readBody(actor, { soleOf, THREE }) {
  const placeOf = bone => actor.bones[bone].getWorldPosition(new THREE.Vector3());
  return { id: actor.id, keeper: !!actor.keeper, x: actor.model.position.x, z: actor.model.position.z, heading: actor.heading, hips: placeOf('Hips').y,
    boots: Object.fromEntries(SIDES.map(side => { const { x, y, z } = placeOf(`${side}ToeBase`); return [side, { x, y, z, sole: soleOf(actor, side) }]; })) };
}

// A slide, a fall, one knee on the grass, a dive or a celebration: there a boot may go over the grass.
function isOffHisFeet({ motion, act, keeper }, { sample, time }) {
  if (motion?.name === 'tackle' || sample.celebration?.action || act && OFF_HIS_FEET.test(act.name)) return true;
  return keeper && reactionsOf(sample).some(at => at <= time && time - at < KEEPER_DOWN_SECONDS);
}

const reactionsOf = ({ keeper, keeperPresentation }) => [keeper?.reactionAt, keeperPresentation?.previousSave?.reactionAt].filter(at => at != null);

module.exports = { PICTURES_PER_SECOND, drawStretch, drawReplay, openView, samplesOf, actorOf, isOffHisFeet, readBody, shirtSize };
