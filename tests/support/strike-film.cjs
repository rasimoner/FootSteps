const { plain } = require('./lab.cjs');
const { loadGame } = require('./game.cjs');
const { sceneFixture } = require('./simulation-scene.cjs');

const PICTURE_SECONDS = 1 / 60;
let career;
const view = () => (career ??= loadGame({ quiet: true })).api;
const captureFrame = simulation => plain(view().captureSimulationFrame(simulation));

/* What the 3D view draws of one player over a stretch of the match: every picture's boots, ball and root, read
   from the posed skeleton. `controls` gives the motor its input step by step, `arrange` may change what was captured. */
async function filmStrike({ api, simulation, carrier }, controls, { pictureSeconds = PICTURE_SECONDS, arrange = () => {} } = {}) {
  const frames = [captureFrame(simulation)];
  for (const control of controls) {
    api.stepSimulation(simulation, undefined, control);
    frames.push(captureFrame(simulation));
  }
  arrange(frames);
  const scene = await sceneFixture(), pictures = [];
  for (let time = frames[0].physicsTime; time < frames.at(-1).physicsTime; time += pictureSeconds) pictures.push(drawPicture(scene, frames, { time, playerId: carrier.id }));
  return { pictures, scene, draw: time => drawPicture(scene, frames, { time, playerId: carrier.id }) };
}

function drawPicture({ runtime, actors, THREE }, frames, { time, playerId }) {
  const index = Math.max(1, frames.findIndex(frame => frame.physicsTime >= time));
  const [previousFrame, frame] = [frames[index - 1], frames[index]];
  const picture = view().sampleSimulationScene({ previousFrame, frame, accumulatorSeconds: time - previousFrame.physicsTime });
  picture.players = picture.players.filter(player => player.id === playerId);
  actors.apply(picture);
  const actor = runtime.players.find(player => player.id === playerId && !player.offPitch), sample = picture.players[0];
  const bone = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  return { time, ball: new THREE.Vector3().copy(picture.ball.position), Left: bone('LeftToeBase'), Right: bone('RightToeBase'),
    LeftHeel: bone('LeftFoot'), RightHeel: bone('RightFoot'), hip: bone('RightUpLeg'), root: actor.model.position.clone(), heading: actor.heading, position: { ...sample.position }, act: actor.act && { ...actor.act } };
}

/* From the ball's centre to the nearest point of the boot, heel to toe. */
function bootDistance(picture, side, { THREE }) {
  return new THREE.Line3(picture[`${side}Heel`], picture[side]).closestPointToPoint(picture.ball, true, new THREE.Vector3()).distanceTo(picture.ball);
}

module.exports = { filmStrike, bootDistance };
