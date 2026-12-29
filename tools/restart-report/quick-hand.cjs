const { clock } = require('../../src/data/match-sim.json');
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { takeHand } = require('../dribble-report/hand.cjs');
const { restartWatch } = require('./stopwatch.cjs');

const LONGEST_SECONDS = 20, SHORT_PRESS = 0.4;
const BUTTONS = { penalty: 'shot' };

/* The player takes his team's restarts himself, from the moment the ball is dead: he presses `at once`, before anybody is ready, or only
   `when he is asked`. */
function takenByHand(game, { fixture, view }) {
  const taken = [];
  let last = null;
  playFirstHalf({ fixture, view }, (simulation, api) => {
    const { restart } = simulation.ball;
    if (restart && restart !== last && restart.teamId === 'user') {
      const checkpoint = JSON.stringify(api.snapshotSimulation(simulation));
      for (const pressed of ['at once', 'when he is asked']) taken.push({ pressed, ...takeOne(game, checkpoint, pressed) });
    }
    last = restart;
  });
  return taken;
}

function takeOne(game, checkpoint, pressed) {
  const hand = takeHand(game, checkpoint), { simulation, session } = hand, { watch, restarts } = restartWatch(), action = BUTTONS[simulation.ball.restart.kind] ?? 'pass';
  watch(simulation);
  for (let step = 0; step < LONGEST_SECONDS / clock.stepSeconds && !restarts.length && simulation.match.phase === 'playing'; step++) {
    const isPressed = session.waiting || pressed === 'at once' && step === 0;
    hand.step(isPressed ? { action, power: SHORT_PRESS } : {});
    watch(simulation);
  }
  return restarts[0] ?? { kind: 'none', inPlace: null, inPlay: null };
}

module.exports = { takenByHand };
