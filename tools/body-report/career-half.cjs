const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { configureCareer, resumeCareer } = require('../current-career-report/driver.cjs');

const STEP_SECONDS = 0.1, SEED_BASE = 301, SEED_STRIDE = 43; // the seeds of the career report, so that both speak of the same matches

/* Plays the first half of a career match one engine step at a time and hands every state on. `view` is the checkout whose
   engine plays, so that two versions can be asked about the same fixture. */
function playFirstHalf({ fixture, view }, observe) {
  const { api } = openCareerMatch({ fixture, view });
  while (api.M.reason !== 'half' && !api.M.finished) {
    resumeCareer(api);
    if (!api.advanceExperimentalSeconds(STEP_SECONDS)) throw new Error(`the match stands still: ${api.M.reason}`);
    observe(api.M.simulation, api);
  }
}

function openCareerMatch({ fixture, view }) {
  const { api, run } = loadGame({ quiet: true, root: path.join(view, 'src') });
  configureCareer({ api, run }, { fixture, seed: SEED_BASE + fixture * SEED_STRIDE });
  return { api };
}

module.exports = { playFirstHalf, openCareerMatch };
