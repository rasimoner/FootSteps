const { clock } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { holderId, metres, onHisFeet, theOthers, usersTeam } = require('./moments.cjs');
const { mayTackle, timingOf } = require('./opening.cjs');

const WATCHED_SECONDS = 1.2, LOOKS_AHEAD_SECONDS = 0.6, LOW_METRES = 0.3, NEAR_METRES = 2.2;

/* Every time a pass of theirs, or a ball one of them has pushed too far, comes by somebody of the team on the grass: what becomes of it when he
   slides into its way, and what when nobody does. */
function slidesAtFreeBalls(game, { fixture, view }) {
  const slides = [];
  let lastFlight = null;
  playFirstHalf({ fixture, view }, (simulation, api) => {
    const { ball } = simulation;
    if (!isTheirsOnItsWay(ball) || lastFlight === flightOf(ball)) return;
    const near = usersTeam(simulation).players.find(player => onHisFeet(player) && mayTackle(simulation, player) && comesBy(api, ball, player));
    if (!near) return;
    lastFlight = flightOf(ball);
    const checkpoint = JSON.stringify(api.snapshotSimulation(simulation)), what = ball.flight ? 'their pass' : timingOf(simulation, near) === 'from behind' ? 'a ball pushed ahead, from behind' : 'a ball pushed ahead, from the front';
    for (const button of ['slide', null]) slides.push({ what, button, ...watch(game, checkpoint, { id: near.id, button }) });
  });
  return slides;
}

const isTheirsOnItsWay = ({ restart, ownerId, heldBy, shot, teamId }) => !restart && ownerId == null && heldBy == null && !shot && teamId !== 'user';
const flightOf = ({ flight, carry }) => flight?.eventIndex ?? carry?.touchTick ?? null;

function comesBy(api, ball, { position }) {
  for (let seconds = clock.stepSeconds; seconds <= LOOKS_AHEAD_SECONDS; seconds += clock.stepSeconds) {
    const at = api.predictSimulationBall(ball, seconds);
    if (at.height <= LOW_METRES && metres(at.position, position) <= NEAR_METRES) return true;
  }
  return false;
}

function watch(game, checkpoint, { id, button }) {
  const hand = takeHand(game, checkpoint), { simulation, session } = hand, since = simulation.events.length;
  Object.assign(session, { selectedId: id, defending: true });
  hand.step(button ? { action: button } : {});
  for (let step = 1; step < WATCHED_SECONDS / clock.stepSeconds && simulation.match.phase === 'playing' && !simulation.referee.stoppage; step++) hand.step({ x: 0, y: 0 });
  const made = simulation.events.slice(since), slide = made.find(({ type, fromId }) => type === 'tackle' && fromId === id), theirs = theOthers(simulation).players.some(player => player.id === holderId(simulation));
  return { hasSlid: !!slide, hasBall: slide?.contact === 'ball', isFoul: made.some(({ type, fromId }) => type === 'foul' && fromId === id), theyKeepIt: theirs };
}

module.exports = { slidesAtFreeBalls };
