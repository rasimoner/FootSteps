/* What the 3D view draws of a man who goes up for a ball or throws himself at it: every picture of it, one of them at the very moment he has it. */
const { plain } = require('./lab.cjs');
const { loadGame } = require('./game.cjs');
const { sceneFixture } = require('./simulation-scene.cjs');
const LEAP_VIEW = require('../../src/data/match-sim-leap-view.json');

const PICTURE_SECONDS = 1 / 60, RIG_CENTIMETRES = 180.9, BALL_METRES = .11;
const PARTS = ['Hips', 'Spine2', 'Neck', 'Head', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
let career;
const view = () => (career ??= loadGame({ quiet: true })).api;

// Plays the match on and keeps what the picture is told of each step.
function record({ api, simulation }, { steps, isOver = () => false }) {
  const frames = [plain(api.captureSimulationFrame(simulation))];
  for (let step = 0; step < steps && !isOver(simulation); step++) {
    api.stepSimulation(simulation);
    frames.push(plain(api.captureSimulationFrame(simulation)));
  }
  return frames;
}

function pictureTimes(frames, at, until) {
  const times = [], first = frames[0].physicsTime, last = Math.min(frames.at(-1).physicsTime, until);
  for (let time = at - Math.floor((at - first) / PICTURE_SECONDS) * PICTURE_SECONDS; time <= last; time += PICTURE_SECONDS) times.push(time);
  return times;
}

/* `at` is the moment of the header or the strike. Each picture has where the parts of him are, how far his forehead is from the ball, and how his bones are
   turned. */
async function filmInTheAir(frames, { playerId, at, until = at + 1.6, height = 181 }) {
  const { runtime, actors, THREE } = await sceneFixture({ sizeOf: ({ id }) => id === playerId ? height / RIG_CENTIMETRES : 1 }), pictures = [];
  for (const time of pictureTimes(frames, at, until)) {
    const next = Math.max(1, frames.findIndex(({ physicsTime }) => physicsTime >= time - 1e-9)), previousFrame = frames[next - 1];
    const sample = view().sampleSimulationScene({ previousFrame, frame: frames[next], accumulatorSeconds: time - previousFrame.physicsTime });
    actors.apply(sample);
    pictures.push(readPicture(runtime.players.find(({ id, offPitch }) => id === playerId && !offPitch), { THREE, time: time - at, ball: sample.ball.position }));
  }
  return pictures;
}

function readPicture({ bones, sceneLeap }, { THREE, time, ball }) {
  const placeOf = name => bones[name].getWorldPosition(new THREE.Vector3()), { upMetres, aheadMetres } = LEAP_VIEW.forehead;
  const forehead = new THREE.Vector3(0, upMetres, aheadMetres).applyMatrix4(bones.Head.matrixWorld);
  return { time, isInAir: !!sceneLeap?.isInAir, places: Object.fromEntries(PARTS.map(name => [name, placeOf(name)])), fromForehead: forehead.distanceTo(ball) - BALL_METRES,
    knees: ['Left', 'Right'].map(side => bendOf(bones[`${side}Leg`])), neck: 2 * Math.acos(Math.min(1, Math.abs(bones.Neck.quaternion.clone().multiply(bones.Head.quaternion).w))) * 180 / Math.PI };
}

// Of the two quaternions for one turn, the one that goes the short way round.
const bendOf = ({ quaternion: { x, w } }) => 2 * Math.atan2(w < 0 ? -x : x, Math.abs(w)) * 180 / Math.PI;
const atMoment = (pictures, time = 0) => pictures.reduce((best, next) => Math.abs(next.time - time) < Math.abs(best.time - time) ? next : best);

module.exports = { atMoment, filmInTheAir, record };
