const { recordStretch } = require('../../tools/foot-report/match-stretch.cjs');
const { ball: { firstTouch }, clock: { stepSeconds: STEP_SECONDS } } = require('../../src/data/match-sim.json');

/* Moments of a kind, looked for in the matches of a few seeds: a test that needs one does not depend on what happens at a
   given second of a given match. */
const SEEDS = Array.from({ length: 45 }, (_, index) => index + 1), SEARCH_SECONDS = 110, STEPS_BEFORE = 5, STEPS_KEPT = 10, STEPS_AFTER = 40, FEET_METRES = 0.95, FEET_HEIGHT = 0.3, STEPS_AROUND = 25, CROWD = 3;
const HEIGHTS = { chest: [firstTouch.chestHeight, firstTouch.headHeight], thigh: [firstTouch.thighHeight, firstTouch.chestHeight] };

// An outfield player takes a high ball down with his chest or his thigh and keeps it for a moment: he plays it on soon.
function findHighBall(api, bodyPart) {
  const [lowest, highest] = HEIGHTS[bodyPart];
  return findMoment(api, { mode: 'manager' }, (frames, step) => {
    const { ball: { ownerId, height } } = frames[step];
    if (!ownerId || ownerId.endsWith('GK') || ownerId === frames[step - 1].ball.ownerId || height < lowest || height >= highest) return null;
    const after = frames.slice(step, step + STEPS_AFTER);
    return after.filter(({ ball }) => ball.ownerId === ownerId).length > STEPS_KEPT && { taker: ownerId, frames: frames.slice(step - STEPS_BEFORE, step + STEPS_AFTER) };
  });
}

// Three men of both teams have the ball at their feet at once, and both teams have it around then.
function findCrowdedBall(api) {
  return findMoment(api, { mode: 'player' }, (frames, step) => {
    const { phase, players, ball } = frames[step], around = frames.slice(step - STEPS_AROUND, step + STEPS_AROUND);
    const near = players.filter(({ slot, position }) => slot !== 'GK' && Math.hypot(position.x - ball.position.x, position.y - ball.position.y) < FEET_METRES);
    return phase === 'playing' && ball.height < FEET_HEIGHT && near.length >= CROWD && teamsOf(near) === 2 && teamsWithBall(around) === 2 && { frames: around };
  });
}

// A stretch of play in which both teams have the ball.
function findPlayOfBoth(api, { mode, seconds, seeds }) {
  const steps = seconds / STEP_SECONDS;
  return findMoment(api, { mode, seeds }, (frames, step) => step % steps === 0 && teamsWithBall(frames.slice(step, step + steps)) === 2 && { frames: frames.slice(step, step + steps) });
}

const teamsOf = players => new Set(players.map(({ teamId }) => teamId)).size;

const teamsWithBall = frames => new Set(frames.map(({ ball: { ownerId } }) => ownerId?.split('-')[0]).filter(Boolean)).size;

function findMoment(api, { mode, seeds = SEEDS }, momentAt) {
  for (const seed of seeds) {
    const frames = recordStretch(api, { mode, seed, skipSeconds: STEPS_AROUND * STEP_SECONDS, seconds: SEARCH_SECONDS });
    for (let step = STEPS_AROUND; step < frames.length - STEPS_AFTER; step++) {
      const moment = momentAt(frames, step);
      if (moment) return moment;
    }
  }
  throw new Error(`none of the ${seeds.length} matches has such a moment`);
}

module.exports = { findHighBall, findCrowdedBall, findPlayOfBoth };
