const { openView, samplesOf } = require('../foot-report/drawn-match.cjs');
const { readLegJoints } = require('./leg-joints.cjs');

const PARTS = ['UpLeg', 'Leg', 'Foot'], SIDES = ['Left', 'Right'], KEPT_SECONDS = 7, REPLAY_MARGIN_SECONDS = 0.3, SLOW_PICTURE_SECONDS = 0.5 / 60;

/* Draws every picture of a recorded stretch as a phone shows it, and tells `see` of everybody in it: who he is, whether the
   ball is his, and how his legs are. */
async function drawLegs(frames, { view, see }) {
  const { scene, sampler } = await openView(view);
  for (const { time, sample } of samplesOf(frames, sampler)) {
    scene.actors.apply(sample);
    for (const actor of scene.runtime.players.filter(player => !player.offPitch)) see({ id: actor.id, time, carries: carrierOf(sample.ball) === actor.id, legs: legsOf(actor, scene.THREE) });
  }
}

// The last seconds of a stretch the way a goal is shown again, played back slowly.
async function drawLegsAgain(frames, { view, see }) {
  const { scene, sampler } = await openView(view), { runtime, THREE } = scene, mesh = new THREE.Object3D(), replay = scene.api.createSimulationReplay(runtime, mesh, new THREE.PerspectiveCamera()), end = frames.at(-1).physicsTime;
  let carrier = null;
  for (const { sample } of samplesOf(frames.filter(({ physicsTime }) => physicsTime > end - KEPT_SECONDS), sampler)) {
    const picture = scene.actors.apply(sample) ?? sample;
    mesh.position.copy(picture.ball.position);
    replay.record(picture);
    carrier = carrierOf(sample.ball) ?? carrier;
  }
  const shown = runtime.players.filter(actor => !actor.offPitch);
  if (!replay.start({ type: 'goal', eventTime: end - REPLAY_MARGIN_SECONDS, key: shown[0].key, fromId: shown[0].id, direction: 1 })) throw new Error('there is nothing to show again');
  const { start, end: last } = replay.metadata;
  for (let time = start; time < last; time += SLOW_PICTURE_SECONDS) {
    replay.seek((time - start) / (last - start), 1);
    for (const actor of shown) { actor.model.updateMatrixWorld(true); see({ id: actor.id, time, carries: carrier === actor.id, legs: legsOf(actor, THREE) }); }
  }
}

const carrierOf = ({ ownerId, carry }) => ownerId ?? carry?.playerId ?? null;

// The turns of the parts of a leg are seen from his hips: he may turn round himself as he likes. `height` is how high its toe is.
function legsOf(actor, THREE) {
  const pelvis = actor.bones.Hips.getWorldQuaternion(new THREE.Quaternion()).invert();
  return readLegJoints(actor, { THREE }).map((leg, index) => ({ ...leg, height: actor.bones[`${SIDES[index]}ToeBase`].getWorldPosition(new THREE.Vector3()).y, turns: PARTS.map(part => actor.bones[SIDES[index] + part].getWorldQuaternion(new THREE.Quaternion()).premultiply(pelvis)) }));
}

module.exports = { drawLegs, drawLegsAgain, legsOf };
