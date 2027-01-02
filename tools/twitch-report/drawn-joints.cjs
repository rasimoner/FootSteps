const { PICTURES_PER_SECOND, openView, samplesOf, actorOf, isOffHisFeet } = require('../foot-report/drawn-match.cjs');
const { replay: { goalSpeed, goalPreSeconds } } = require('../../src/data/match-sim-view.json');

const JOINTS = { 'Left foot': 'LeftToeBase', 'Right foot': 'RightToeBase', 'Left knee': 'LeftLeg', 'Right knee': 'RightLeg' };

/* Draws every picture of a recorded stretch as a phone shows it and keeps where everybody's feet and knees are, seen from the spot
   on the grass his body is over: as it is drawn `live`, and `again` the way a goal is shown again, one piece of the stretch after the
   other. Each piece is as long as the last seconds before a goal, kept picture by picture and played back as slowly as the game does.
   `speed` is how fast the match is played. */
async function drawJointsTwice(frames, { view, speed = 1 }) {
  const { scene, sampler } = await openView(view), { runtime, THREE } = scene, live = [], again = [];
  const replay = scene.api.createSimulationReplay(runtime, new THREE.Object3D(), new THREE.PerspectiveCamera());
  let piece = [];
  for (const { time, sample } of samplesOf(frames, sampler, { speed })) {
    scene.actors.apply(sample);
    replay.record(sample);
    piece.push({ time, players: readPlayers(scene, { sample, time }) });
    live.push(piece.at(-1).players);
    if (time - piece[0].time < goalPreSeconds) continue;
    again.push(playBack(replay, { scene, live: piece }));
    piece = piece.slice(-1);
  }
  return { live, again };
}

// Who has the ball and who runs is known from the live match: a replay only has the poses. Just after somebody has come on or gone
// off there is none.
function playBack(replay, { scene: { runtime, THREE }, live }) {
  const [first] = runtime.players.filter(player => !player.offPitch), pictures = [];
  if (!replay.start({ type: 'goal', eventTime: live.at(-1).time, key: first.key, fromId: first.id, direction: 1 })) return [];
  const { start, end } = replay.metadata;
  for (let time = start; time < end; time += goalSpeed / PICTURES_PER_SECOND) {
    replay.seek((time - start) / (end - start), 1);
    const { players } = live.findLast(picture => picture.time <= time) ?? live[0];
    pictures.push(players.map(player => ({ ...player, joints: jointsOf(actorOf(runtime, player.id), THREE) })));
  }
  replay.stop();
  return pictures;
}

// A keeper, a slide, a fall and a celebration have their own way with the legs.
function readPlayers({ runtime, THREE }, { sample, time }) {
  return sample.players.map(player => {
    const actor = actorOf(runtime, player.id);
    return { id: player.id, hasBall: sample.ball.ownerId === player.id, runs: !actor.keeper && !player.relocated && !isOffHisFeet(actor, { sample: player, time }), joints: jointsOf(actor, THREE) };
  });
}

function jointsOf({ model, bones }, THREE) {
  model.updateMatrixWorld(true);
  return Object.fromEntries(Object.entries(JOINTS).map(([joint, bone]) => {
    const { x, y, z } = bones[bone].getWorldPosition(new THREE.Vector3());
    return [joint, { x: x - model.position.x, y, z: z - model.position.z }];
  }));
}

module.exports = { drawJointsTwice, jointsOf };
