const { plain } = require('./lab.cjs');
const { loadGame } = require('./game.cjs');
const { sceneFixture } = require('./simulation-scene.cjs');

const PICTURE_SECONDS = 1 / 60;
let career;
const view = () => (career ??= loadGame({ quiet: true })).api;

/* `api` is the motor that plays the match: only that one knows which button the player holds, and which ball he is about to strike as it
   comes. */
function captureFrame(simulation, api) {
  const frame = plain(view().captureSimulationFrame(simulation));
  if (!api) return frame;
  frame.ball.readied = plain(api.readiedStrike(simulation));
  frame.ball.strike ??= plain(api.firstTimeStrike(simulation));
  return frame;
}

/* What the 3D view draws of one player over a stretch of the match: every picture's boots, ball and root, read
   from the posed skeleton. `controls` gives the motor its input step by step, `arrange` may change what was captured,
   `measure` adds what it reads from the posed player to each picture, `size` is his height beside the rig's, `beside` are
   the ids of others who are drawn with him. */
async function filmStrike({ api, simulation, carrier }, controls, { arrange = () => {}, ...options } = {}) {
  const frames = [captureFrame(simulation, api)];
  for (const control of controls) {
    api.stepSimulation(simulation, undefined, control);
    frames.push(captureFrame(simulation, api));
  }
  arrange(frames);
  return filmPlayer(frames, { playerId: carrier.id, ...options });
}

async function filmPlayer(frames, { playerId, beside = [], pictureSeconds = PICTURE_SECONDS, measure = () => ({}), size = 1 }) {
  const scene = await sceneFixture({ sizeOf: () => size }), draw = time => drawPicture(scene, frames, { time, playerId, beside, measure });
  const pictures = pictureTimes(frames[0].physicsTime, frames.at(-1).physicsTime, pictureSeconds).map(draw);
  return { pictures, scene, draw };
}

// Added up picture by picture, as the game's own clock is.
function pictureTimes(first, end, pictureSeconds) {
  const times = [];
  for (let time = first; time < end; time += pictureSeconds) times.push(time);
  return times;
}

/* The same strike as the slow-motion replay shows it: drawn and recorded live, then played back at the speed of the
   replay, whose pictures fall between the recorded ones. */
async function filmReplay(frames, { event, measure = () => ({}) }) {
  const scene = await sceneFixture(), { THREE, api, runtime } = scene, ball = new THREE.Object3D(), replay = api.createSimulationReplay(runtime, ball, new THREE.PerspectiveCamera());
  for (const time of pictureTimes(frames[0].physicsTime, frames.at(-1).physicsTime, PICTURE_SECONDS)) replay.record(poseSample(scene, frames, { time, playerId: event.fromId }));
  const actor = runtime.players.find(player => player.id === event.fromId && !player.offPitch);
  replay.start({ type: event.type, eventTime: event.time, key: actor.key, fromId: event.fromId, direction: 1 });
  const { start, end } = replay.metadata, slow = PICTURE_SECONDS * api.replaySpeed(event), pictures = [];
  for (const time of pictureTimes(start, end, slow)) {
    replay.seek((time - start) / (end - start), 1);
    actor.model.updateMatrixWorld(true);
    pictures.push(readPicture(actor, { THREE, time, ball: ball.position, measure }));
  }
  return { pictures, scene };
}

function drawPicture(scene, frames, { time, playerId, beside, measure }) {
  const { runtime, THREE } = scene, { ball, players } = poseSample(scene, frames, { time, playerId, beside }), sample = players.find(({ id }) => id === playerId);
  const actor = runtime.players.find(player => player.id === playerId && !player.offPitch);
  return { heading: actor.heading, position: { ...sample.position }, act: actor.act && { ...actor.act }, ...readPicture(actor, { THREE, time, ball: ball.position, measure }) };
}

// What is drawn: at somebody's feet the ball is not exactly where the motor has it.
function poseSample({ actors }, frames, { time, playerId, beside = [] }) {
  const index = Math.max(1, frames.findIndex(frame => frame.physicsTime >= time));
  const [previousFrame, frame] = [frames[index - 1], frames[index]];
  const picture = view().sampleSimulationScene({ previousFrame, frame, accumulatorSeconds: time - previousFrame.physicsTime });
  picture.players = picture.players.filter(({ id }) => id === playerId || beside.includes(id));
  return actors.apply(picture);
}

function readPicture(actor, { THREE, time, ball, measure }) {
  const bone = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  return { time, ball: new THREE.Vector3().copy(ball), Left: bone('LeftToeBase'), Right: bone('RightToeBase'),
    LeftHeel: bone('LeftFoot'), RightHeel: bone('RightFoot'), hip: bone('RightUpLeg'), root: actor.model.position.clone(), ...measure(actor, ball) };
}

/* From the ball's centre to the nearest point of the boot, heel to toe. */
function bootDistance(picture, side, { THREE }) {
  return new THREE.Line3(picture[`${side}Heel`], picture[side]).closestPointToPoint(picture.ball, true, new THREE.Vector3()).distanceTo(picture.ball);
}

module.exports = { filmStrike, filmPlayer, filmReplay, captureFrame, bootDistance };
