const { clock } = require('../../src/data/match-sim.json');

/* The player's hand on a match played on from a save: `play` holds the stick, and whatever else it is given, for one step after the other
   until the time is up or `until` says so. `button` is what one press asks for, in the first step alone. `session` tells whom he steers. */
function takeHand({ api }, checkpoint) {
  const simulation = api.restoreSimulation(JSON.parse(checkpoint)), match = { simulation, fieldView: '3d', activeTab: 'pitch' };
  let input = {};
  api.setCareerControl(match, true, () => input);
  const step = next => { input = { touchSteering: true, ...next }; api.careerDriver(match)(); };
  return { simulation, step, session: api.careerControl(match), play({ stick, button = {}, seconds, until = () => false }, see = () => {}) {
    for (let index = 0; index < Math.round(seconds / clock.stepSeconds) && !until(); index++) { step({ ...stick, ...(index ? {} : button) }); see(index); }
  } };
}

const PACES = { jog: {}, sprint: { run: true } };
const stickTo = (radians, pace = 'jog') => ({ x: Math.cos(radians), y: Math.sin(radians), ...PACES[pace] });

module.exports = { takeHand, stickTo };
