const { clock } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { holderId, metres, onHisFeet, theirCarrier, usersTeam } = require('./moments.cjs');
const { REACHES, mayTackle, timingOf } = require('./opening.cjs');
const { towardsBall } = require('./habits.cjs');

const WATCHED_SECONDS = 2, EVERY_STEPS = 3, SOON_STEPS = Math.round(0.3 / clock.stepSeconds);
const PRESSES = { tackle: { action: 'tackle', footOnly: true }, slide: { action: 'slide' } };

/* One press of a button from wherever somebody of the team stands within reach of the man with the ball, whether he should or not: what
   becomes of it, by whether it came in time, and whether the ball would have come into the open within 0.3 s had he waited. */
function singleTackles(game, { fixture, view }) {
  const tackles = [];
  playFirstHalf({ fixture, view }, (simulation, api) => {
    if (simulation.tick % EVERY_STEPS || !theirCarrier(simulation)) return;
    const near = usersTeam(simulation).players.filter(player => onHisFeet(player) && mayTackle(simulation, player) && metres(player.position, simulation.ball.position) <= REACHES.slide);
    if (!near.length) return;
    const checkpoint = JSON.stringify(api.snapshotSimulation(simulation));
    for (const { id, position } of near) for (const button of Object.keys(PRESSES)) {
      if (metres(position, simulation.ball.position) <= REACHES[button]) tackles.push({ time: Number(simulation.time.toFixed(1)), button, opensSoon: opensSoon(game, checkpoint, id), ...pressOnce(game, checkpoint, { id, button }) });
    }
  });
  return tackles;
}

function manInHand(game, checkpoint, id) {
  const hand = takeHand(game, checkpoint);
  Object.assign(hand.session, { selectedId: id, defending: true });
  return { hand, man: usersTeam(hand.simulation).players.find(player => player.id === id) };
}

function opensSoon(game, checkpoint, id) {
  const { hand, man } = manInHand(game, checkpoint, id), isOpen = () => game.api.tackleMoment?.(hand.simulation, man) === 'open';
  let step = 0;
  for (; step < SOON_STEPS && !isOpen() && hand.session.selectedId === id; step++) hand.step(towardsBall(hand));
  return hand.session.selectedId === id && isOpen();
}

function pressOnce(game, checkpoint, { id, button }) {
  const { hand, man } = manInHand(game, checkpoint, id), { simulation } = hand, since = simulation.events.length, timing = timingOf(simulation, man), sign = game.api.tackleMoment?.(simulation, man) ?? null;
  hand.step({ ...towardsBall(hand), ...PRESSES[button] });
  const isOurs = () => usersTeam(simulation).players.some(player => player.id === holderId(simulation)), isFoul = () => simulation.events.slice(since).some(({ type, fromId }) => type === 'foul' && fromId === id);
  let isWon = isOurs();
  for (let step = 1; step < WATCHED_SECONDS / clock.stepSeconds && !isWon && !isFoul(); step++) { hand.step(towardsBall({ simulation, session: { selectedId: id } })); isWon = isOurs(); }
  return { timing, sign, end: isFoul() ? 'foul' : isWon ? 'won' : 'missed' };
}

module.exports = { singleTackles };
