const { clock } = require('../../src/data/match-sim.json');
const { resumeCareer } = require('./driver.cjs');

const SHOWN_EVERY_STEPS = Math.round(10 / clock.stepSeconds);

/* Plays a career match to its end and hands on every single step of the engine. The match screen is told as seldom as `playCurrentCareer` tells it, so that
   both play the same match, and looking at every step costs no more than the look. */
function playStepwise(api, observe) {
  while (!api.M.finished) {
    resumeCareer(api);
    if (!playOn(api, observe)) throw new Error(`the match stands still: ${api.M.reason}`);
    const { M } = api, { simulation } = M;
    M.simulationPlayback = api.createSimulationPlayback(simulation);
    api.synchronizeExperimentalMatch({ time: simulation.time, frame: api.captureSimulationFrame(simulation), forcePlayers: true });
  }
}

function playOn({ M: { simulation }, stepSimulation }, observe) {
  const { half } = simulation.match;
  let steps = 0;
  while (steps < SHOWN_EVERY_STEPS && !simulation.paused && simulation.match.phase !== 'ended' && simulation.match.half === half) {
    stepSimulation(simulation);
    observe(simulation);
    steps++;
  }
  return steps;
}

module.exports = { playStepwise };
