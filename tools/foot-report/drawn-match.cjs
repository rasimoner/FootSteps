const path = require('node:path');
const { readBootPoints } = require('./boot-points.cjs');

const PICTURES_PER_SECOND = 60, SIDES = ['Left', 'Right'], KEEPER_DOWN_SECONDS = 1.8, NANOSECONDS_PER_MILLISECOND = 1e6;
const OFF_HIS_FEET = /dive|cheer|fall|slide|bicycle|scorpion/i;

/* Draws every picture of a recorded stretch as a phone shows it and keeps where the boots are. `view` is the checkout
   whose view draws them, so that two versions can be asked about the same match. The scripted keyboard holds
   `performance.now` still, so the cost is read from the process clock. */
async function drawStretch(frames, { api, view }) {
  const { sceneFixture } = require(path.join(view, 'tests/support/simulation-scene.cjs')), { SRC, locate } = require(path.join(view, 'tests/support/game.cjs'));
  const scene = await sceneFixture({ sizeOf: shirtSize }), soleOf = await readBootPoints({ SRC, locate, THREE: scene.THREE }), pictures = [];
  let drawingMilliseconds = 0, index = 1;
  for (let time = frames[0].physicsTime; time < frames.at(-1).physicsTime; time += 1 / PICTURES_PER_SECOND) {
    while (frames[index].physicsTime < time) index++;
    const sample = api.sampleSimulationScene({ previousFrame: frames[index - 1], frame: frames[index], accumulatorSeconds: time - frames[index - 1].physicsTime });
    const started = process.hrtime.bigint();
    scene.actors.apply(sample);
    drawingMilliseconds += Number(process.hrtime.bigint() - started) / NANOSECONDS_PER_MILLISECOND;
    pictures.push({ time, players: sample.players.map(player => readPlayer({ scene, soleOf, time }, player)) });
  }
  return { pictures, millisecondsPerPicture: drawingMilliseconds / pictures.length };
}

// Men of different heights, the same ones in every version.
const shirtSize = ({ no }) => 0.95 + no % 5 * 0.025;

function readPlayer({ scene: { runtime, THREE }, soleOf, time }, sample) {
  const actor = runtime.players.find(player => player.id === sample.id && !player.offPitch), placeOf = bone => actor.bones[bone].getWorldPosition(new THREE.Vector3());
  return { id: sample.id, keeper: !!actor.keeper, x: actor.model.position.x, z: actor.model.position.z, heading: actor.heading, hips: placeOf('Hips').y,
    relocated: !!sample.relocated, offHisFeet: isOffHisFeet(actor, { sample, time }),
    boots: Object.fromEntries(SIDES.map(side => { const { x, y, z } = placeOf(`${side}ToeBase`); return [side, { x, y, z, sole: soleOf(actor, side) }]; })) };
}

// A slide, a fall, a dive or a celebration: there a boot may go over the grass.
function isOffHisFeet({ motion, act, keeper }, { sample, time }) {
  if (motion?.name === 'tackle' || sample.celebration?.action || act && OFF_HIS_FEET.test(act.name)) return true;
  return keeper && reactionsOf(sample).some(at => at <= time && time - at < KEEPER_DOWN_SECONDS);
}

const reactionsOf = ({ keeper, keeperPresentation }) => [keeper?.reactionAt, keeperPresentation?.previousSave?.reactionAt].filter(at => at != null);

module.exports = { drawStretch };
