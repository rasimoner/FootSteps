const { clock } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { holderId, metres, onHisFeet, theirCarrier, usersTeam } = require('./moments.cjs');
const { REACHES, mayTackle, timingOf } = require('./opening.cjs');
const { towardsBall } = require('./habits.cjs');

const WINS_WITHIN_SECONDS = 0.6, WATCHED_SECONDS = 2, EVERY_STEPS = 5, SHORT_PRESS = 0.4;

/* The ball he has just won with his foot: how long until the pass that is asked for at once has left him, and how fast he goes half a second
   later when he wants to run with it. */
function firstActions(game, { fixture, view }) {
  const actions = [];
  playFirstHalf({ fixture, view }, (simulation, api) => {
    if (simulation.tick % EVERY_STEPS || !theirCarrier(simulation)) return;
    const man = usersTeam(simulation).players.find(player => onHisFeet(player) && mayTackle(simulation, player) && metres(player.position, simulation.ball.position) <= REACHES.tackle && timingOf(simulation, player) === 'in time');
    if (!man) return;
    const checkpoint = JSON.stringify(api.snapshotSimulation(simulation));
    for (const action of ['pass', 'run']) { const seconds = afterWinning(game, checkpoint, { id: man.id, action }); if (seconds !== undefined) actions.push({ action, seconds }); }
  });
  return actions;
}

function afterWinning(game, checkpoint, { id, action }) {
  const hand = takeHand(game, checkpoint), { simulation, session } = hand;
  Object.assign(session, { selectedId: id, defending: true });
  hand.step({ ...towardsBall(hand), action: 'tackle', footOnly: true });
  for (let step = 0; step < WINS_WITHIN_SECONDS / clock.stepSeconds && holderId(simulation) !== id; step++) hand.step({});
  if (holderId(simulation) !== id) return undefined;
  return ACTIONS[action](hand, id);
}

const forward = simulation => ({ x: usersTeam(simulation).direction, y: 0 });
const ACTIONS = {
  pass(hand) {
    const { simulation } = hand, since = simulation.events.length;
    for (let step = 1; step <= WATCHED_SECONDS / clock.stepSeconds; step++) {
      hand.step({ ...forward(simulation), ...(step === 1 ? { action: 'pass', power: SHORT_PRESS } : {}) });
      if (simulation.events.slice(since).some(({ type, teamId }) => type === 'pass' && teamId === 'user')) return Number((step * clock.stepSeconds).toFixed(1));
    }
    return null;
  },
  run(hand, id) {
    const { simulation } = hand, man = usersTeam(simulation).players.find(player => player.id === id), { x } = forward(simulation);
    for (let step = 1; step <= WATCHED_SECONDS / clock.stepSeconds; step++) {
      hand.step({ x, y: 0, run: true });
      if (man.velocity.x * x > RUNS_FROM_SPEED) return Number((step * clock.stepSeconds).toFixed(1));
    }
    return null;
  },
};
const RUNS_FROM_SPEED = 2.5;

module.exports = { firstActions };
