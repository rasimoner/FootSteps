const { sceneFixture } = require('./simulation-scene.cjs');
const { loadStrikeGame } = require('../../tools/strike-report/game-bundle.cjs');

const PICTURES_PER_SECOND = 60;
let pending;
const strikeGame = () => pending ??= loadStrikeGame();

// What the picture is told of a step of the match.
async function keepFrame({ simulation }, frames) {
  const { captureSimulationFrame } = await strikeGame();
  frames.push(structuredClone(captureSimulationFrame(simulation)));
}

/* One keeper through a recorded stretch as a phone draws him, picture by picture: how high his hips are, where his hands are and where the
   ball is seen. */
async function drawKeeper(frames, id) {
  const { api, runtime, actors, THREE } = await sceneFixture(), sampler = await strikeGame(), ballAt = api.createSimulationBallAnchor(runtime), pictures = [];
  let index = 1;
  for (let time = frames[0].physicsTime; time < frames.at(-1).physicsTime; time += 1 / PICTURES_PER_SECOND) {
    while (frames[index].physicsTime < time) index++;
    const sample = sampler.sampleSimulationScene({ previousFrame: frames[index - 1], frame: frames[index], accumulatorSeconds: time - frames[index - 1].physicsTime });
    actors.apply(sample);
    const { bones } = runtime.players.find(player => player.id === id && !player.offPitch), placeOf = name => bones[name].getWorldPosition(new THREE.Vector3());
    pictures.push({ time, hips: placeOf('Hips').y, hands: { Left: placeOf('LeftHand'), Right: placeOf('RightHand') }, ball: ballAt(sample).clone() });
  }
  return pictures;
}

// The most his hips change their pace from one picture to the next, in metres a picture.
function largestLeap(pictures) {
  return pictures.slice(2).reduce((most, { hips }, index) => Math.max(most, Math.abs(hips - 2 * pictures[index + 1].hips + pictures[index].hips)), 0);
}

module.exports = { drawKeeper, keepFrame, largestLeap };
