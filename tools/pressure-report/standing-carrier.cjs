const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { configureCareer, resumeCareer } = require('../current-career-report/driver.cjs');
const { usersCarrier } = require('../../tests/support/preview-scenes.cjs');
const { clock } = require('../../src/data/match-sim.json');

const SEED_BASE = 501, SEED_STRIDE = 37; // matches of their own, so that nothing is tuned to the ones of the other reports
const FIRST_START_SECONDS = 25, BETWEEN_STARTS_SECONDS = 23, STARTS_PER_MATCH = 5;
const LATEST_WAIT_SECONDS = 240;

const metresBetween = (left, right) => Math.hypot(left.position.x - right.position.x, left.position.y - right.position.y);

// Plays on as in the manager's mode until one of the user's men has the ball at his feet in open play.
function playOnToACarrier(api, seconds) {
  const { simulation } = api.M, from = simulation.time;
  while (simulation.time < from + LATEST_WAIT_SECONDS) {
    resumeCareer(api);
    if (simulation.time >= from + seconds && usersCarrier(simulation)) return usersCarrier(simulation);
    if (!api.advanceExperimentalSeconds(clock.stepSeconds)) return undefined;
  }
  return undefined;
}

/* The user has the ball and touches nothing. Watches how long it stays his and what the opponents do meanwhile: `lost`
   is when an opponent has it, `fouled` when the referee gives him a free kick. */
function watchIdleStick(api, { carrier, seconds }) {
  const { simulation } = api.M, control = api.careerControl(api.M), opponents = simulation.teams.find(({ id }) => id !== carrier.teamId).players;
  const since = simulation.events.length, from = simulation.time, near = [];
  let ended = null;
  while (!ended && simulation.time - from < seconds - clock.epsilon) {
    api.stepDerby(control, {});
    near.push(opponents.map(opponent => metresBetween(opponent, carrier)).sort((left, right) => left - right).slice(0, 2));
    ended = howItEnded(simulation, { carrier, events: simulation.events.slice(since) });
  }
  const events = simulation.events.slice(since);
  return { outcome: ended ?? 'kept', seconds: simulation.time - from, near, tackles: events.filter(({ type, toId }) => type === 'tackle' && toId === carrier.id).map(({ time, kind, result, contact }) => ({ at: time - from, kind, result, contact })) };
}

function howItEnded({ ball, referee }, { carrier, events }) {
  const foul = events.find(({ type }) => type === 'foul');
  if (foul) return foul.toId === carrier.id ? 'fouled' : 'fouls';
  if (ball.ownerId != null && ball.teamId !== carrier.teamId || ball.heldBy != null) return 'lost';
  return referee.stoppage || ball.restart ? 'stopped' : null;
}

/* `starts` moments of career matches at which the user stops playing for `seconds`. `view` is the checkout whose engine
   plays, so that two versions can be asked about the same matches. */
function watchStandingCarriers({ starts, seconds, view, first = 0 }) {
  const watched = [];
  for (let match = first; watched.length < starts; match++) {
    for (let moment = 0; moment < STARTS_PER_MATCH && watched.length < starts; moment++) {
      const { api, run } = loadGame({ quiet: true, root: path.join(view, 'src') });
      configureCareer({ api, run }, { fixture: match, seed: SEED_BASE + match * SEED_STRIDE });
      const carrier = playOnToACarrier(api, FIRST_START_SECONDS + moment * BETWEEN_STARTS_SECONDS);
      if (!carrier) continue;
      api.resumeLive();
      api.setCareerControl(api.M, true);
      watched.push({ match, moment, slot: carrier.slot, strength: carrier.attributes.strength, ...watchIdleStick(api, { carrier, seconds }) });
    }
  }
  return watched;
}

module.exports = { watchStandingCarriers };
