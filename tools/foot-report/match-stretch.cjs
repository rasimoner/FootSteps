const { createKeyboardGame, createScriptedHands, moveHands } = require('../strike-report/player-match.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');

const FRAME_SECONDS = 1 / 60, STEP_SECONDS = 0.1, MATCH_SECONDS = 420;

/* The states the engine goes through in one stretch of a match, one for each step. In the manager's match both teams
   decide for themselves; in the player's one a scripted keyboard has the first team. */
function recordStretch(api, { mode, seed, skipSeconds, seconds }) {
  const { simulation, step } = MATCHES[mode](api, seed), first = Math.round(skipSeconds / STEP_SECONDS), last = first + Math.round(seconds / STEP_SECONDS), frames = [];
  for (let count = 0; count <= last; count++) {
    if (simulation.paused) api.resumeSimulation(simulation);
    step();
    if (count >= first) frames.push(structuredClone(api.captureSimulationFrame(simulation)));
  }
  return frames;
}

const MATCHES = {
  manager(api, seed) {
    const simulation = api.createSimulation({ ...api.createLabScenario({ seed }), durationSeconds: MATCH_SECONDS, workload: true });
    return { simulation, step: () => api.stepSimulation(simulation) };
  },
  player(api, seed) {
    const game = createKeyboardGame(api, { seed, picture: null }), hands = createScriptedHands(game, seededRandom(seed)), drive = api.careerDriver(game.match);
    return { simulation: game.simulation, step: () => {
      for (let elapsed = 0; elapsed < STEP_SECONDS - FRAME_SECONDS / 2; elapsed += FRAME_SECONDS) moveHands(hands);
      game.keyboard.advance(STEP_SECONDS);
      drive();
    } };
  },
};

module.exports = { recordStretch };
