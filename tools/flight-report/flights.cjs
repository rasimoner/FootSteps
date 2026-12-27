const { clock, ball: { gravity } } = require('../../src/data/match-sim.json');

const { hypot, sqrt, max, min } = Math;
/* What a ball in flight must have met when it falls less than gravity makes it fall: the turf. */
const TURF_KICK = 0.5, IN_THE_AIR_METRES = 0.02;
const TOUCHES = new Set(['aerialContact', 'ballOut', 'block', 'clearance', 'cross', 'dribble', 'firstTouch', 'goal', 'interception', 'keeperClaim', 'keeperDistribution',
  'keeperPunch', 'keeperPuntDrop', 'pass', 'post', 'save', 'shot', 'skill', 'tackle']);

/* Follows the loose ball of one match from step to step: how it slows down in the air, and what the turf does to it when it comes
   down. It reads nothing but where the ball is and how fast it goes, so that every version of the engine can be asked. */
function createFlightRecorder() {
  const landings = [], airPace = [];
  let last = null, open = null;
  // What the ball has done in a step that nobody has touched it in: the landing it still comes up from, if there is one.
  function followed(before, now, time) {
    const landing = landingBetween(before, now), rising = landing ? { ...landing, time, apex: 0 } : open;
    if (landing) closed(open, landings);
    else if (min(before.height, now.height) > IN_THE_AIR_METRES) airPace.push({ speed: before.speed, share: now.speed / before.speed });
    if (rising) rising.apex = max(rising.apex, reboundApex(now));
    return rising;
  }
  return {
    landings, airPace,
    observe(simulation) {
      const now = looseBall(simulation), touched = simulation.events.slice(last?.events ?? 0).some(({ type }) => TOUCHES.has(type));
      if (!now || !last?.isLoose || touched || now.lastTouchId !== last.lastTouchId) open = closed(open, landings);
      else open = followed(last, now, simulation.time);
      last = { ...(now ?? {}), isLoose: !!now, events: simulation.events.length };
    },
    close() { open = closed(open, landings); },
  };
}

function closed(landing, landings) {
  if (landing) landings.push(landing);
  return null;
}

function looseBall({ ball, match }) {
  if (ball.ownerId != null || ball.heldBy != null || ball.restart || ball.control || ball.carry || match.phase !== 'playing') return null;
  return { height: ball.height, verticalVelocity: ball.verticalVelocity, speed: hypot(ball.velocity.x, ball.velocity.y), lastTouchId: ball.lastTouchId };
}

// The turf has met the ball within the step when it no longer falls as it would have.
function landingBetween(before, after) {
  if (before.height <= IN_THE_AIR_METRES && before.verticalVelocity <= 0) return null;
  if (after.verticalVelocity - before.verticalVelocity + gravity * clock.stepSeconds < TURF_KICK) return null;
  const downwards = sqrt(before.verticalVelocity ** 2 + 2 * gravity * before.height);
  return { downwards, fallMetres: downwards ** 2 / (2 * gravity), speedBefore: before.speed, speedAfter: after.speed };
}

const reboundApex = ({ height, verticalVelocity }) => height + max(0, verticalVelocity) ** 2 / (2 * gravity);

module.exports = { createFlightRecorder };
