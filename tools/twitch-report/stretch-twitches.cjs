const { drawJointsTwice } = require('./drawn-joints.cjs');
const { readTwitches, addTwitches } = require('./twitches.cjs');

// What the recorded stretches come to together at the speed they are played at, both live and the way a goal is shown again.
async function readTwice(recorded, { view, speed = 1 }) {
  const tallies = { live: [], again: [] };
  for (const frames of recorded) {
    const { live, again } = await drawJointsTwice(frames, { view, speed });
    tallies.live.push(readTwitches(live));
    tallies.again.push(...again.map(readTwitches));
  }
  return { live: addTwitches(tallies.live), again: addTwitches(tallies.again) };
}

module.exports = { readTwice };
