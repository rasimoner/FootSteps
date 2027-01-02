const fs = require('node:fs');
const path = require('node:path');
const { serialize, deserialize } = require('node:v8');
const { deflateRawSync, inflateRawSync } = require('node:zlib');
const { createKeyboardGame, createScriptedHands, moveHands } = require('../strike-report/player-match.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');

const STEP_SECONDS = 0.1, FRAME_SECONDS = 1 / 60, MATCH_SECONDS = 420, KEPT_FRAMES = 110, TOLD_SECONDS = 30;

/* Plays one match and keeps of every goal what the picture has to know: the states of the engine in the seconds before it, up
   to the one the ball is in, and the log of those seconds. The user's team is the keyboard's in the player's match. */
function recordGoals(api, { mode, seed }) {
  const { simulation, step } = MATCHES[mode](api, seed), frames = [], goals = [];
  for (let scored = 0; simulation.match.phase !== 'ended';) {
    if (simulation.paused) api.resumeSimulation(simulation);
    step();
    frames.push(structuredClone(api.captureSimulationFrame(simulation)));
    if (frames.length > KEPT_FRAMES) frames.shift();
    const logged = simulation.events.filter(({ type }) => type === 'goal');
    if (logged.length === scored) continue;
    scored = logged.length;
    goals.push(structuredClone({ mode, seed, number: scored, frames, ...logOf(simulation.events, logged.at(-1)) }));
  }
  return goals;
}

// The events keep their place in the log: a goal names its shot by it.
function logOf(events, goal) {
  const first = events.findIndex(({ time }) => time > goal.time - TOLD_SECONDS);
  return { goal, firstEvent: first, events: events.slice(first) };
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

const nameOf = ({ mode, seed, number }) => `${mode}-${seed}-${number}.goal`;

function keepGoals(folder, goals) {
  fs.mkdirSync(folder, { recursive: true });
  for (const goal of goals) fs.writeFileSync(path.join(folder, nameOf(goal)), deflateRawSync(serialize(goal), { level: 1 }));
}

const readGoal = file => deserialize(inflateRawSync(fs.readFileSync(file)));

const listGoals = folder => fs.readdirSync(folder).filter(name => name.endsWith('.goal')).toSorted().map(name => path.join(folder, name));

module.exports = { recordGoals, keepGoals, readGoal, listGoals };
