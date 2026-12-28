const { careerGame, giveBall } = require('./career-buttons.cjs');
const { running } = require('../../src/data/match-sim-skills.json');

const SWIPES = { rainbow: ['run', { y: -40 }], dash: ['run', { x: 40 }], stepover: ['run', { y: 40 }], roulette: ['run', { x: -40 }], cruyff: ['shoot', { x: -40 }] };
const RUN_SPEED = 5;

/* The player's man runs with the ball at one defender who waits for him, or comes at him, that far from the ball; `swipe` does one of
   the moves of the real buttons. */
function runningAt({ metres, speed = RUN_SPEED, comes = 1, skill = 70, reading = 60 }) {
  const game = careerGame('touch'), carrier = giveBall(game, { speed, x: 5 }), { simulation } = game, { direction } = simulation.teams[0], rival = simulation.teams[1].players[3];
  Object.assign(carrier.attributes, { dribbling: skill, technique: skill });
  Object.assign(rival.attributes, { positioning: reading, reactions: reading });
  Object.assign(rival, { position: { x: simulation.ball.position.x + direction * metres, y: carrier.position.y }, velocity: { x: -direction * comes, y: 0 }, heading: direction > 0 ? Math.PI : 0 });
  game.steer(direction);
  return { ...game, carrier, rival, direction, swipe(kind) { const [button, to] = SWIPES[kind]; game.touch(button, 'pointerdown'); game.touch(button, 'pointermove', to); game.touch(button, 'pointerup', to); } };
}

// So far away that he is in the middle of the move's span when it counts.
const metresInTime = kind => { const { at, nearest, farthest } = running.moves[kind].fools; return (nearest + farthest) / 2 + at * (RUN_SPEED + 1); };

module.exports = { runningAt, metresInTime, RUN_SPEED, MOVES: Object.keys(SWIPES) };
