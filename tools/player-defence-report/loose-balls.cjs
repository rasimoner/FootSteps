const { clock, pitch } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { selectedOf, towardsBall } = require('./habits.cjs');
const { metres, onHisFeet, theirMoments, theOthers, usersTeam } = require('./moments.cjs');

const WATCHED_STEPS = Math.round(5 / clock.stepSeconds), AWAY_METRES = { least: 3, most: 9 }, BALL_SPEED = { least: 1, most: 7 }, INSIDE_METRES = 4;
// Nearer than this he has as good as had it; farther off again than that he has run past.
const AT_IT_METRES = 1.1, PAST_IT_METRES = 0.3;

/* The ball is knocked away from the opponent who has it and rolls about near the player's man, who steers him at the place where it is now, as a thumb does:
   a little off, to one side and the other, and corrected now and then. Beside him the computer with the same man. Whether he gets it, and how often he runs past within a step of it. */
const HANDS = {
  walks: { stick: { strength: 0.4 } },
  runs: { stick: { strength: 1 } },
  sprints: { stick: { strength: 1 }, run: true },
};
const OFF_DEGREES = [0, 15, -15, 8, -8], STEPS_BETWEEN_CORRECTIONS = 4;

const speedOf = ({ velocity }) => Math.hypot(velocity.x, velocity.y);

// Spread evenly over everything that may happen, and the same for every version: how far, how fast, where from and where to follow from the number of the ball.
const spread = (index, step) => (index * step + step / 2) % 1;
const between = ({ least, most }, share) => least + (most - least) * share;

function rolling(index) {
  return { metres: between(AWAY_METRES, spread(index, 0.6180339887)), speed: between(BALL_SPEED, spread(index, 0.7548776662)), from: 2 * Math.PI * spread(index, 0.5698402910), way: 2 * Math.PI * spread(index, 0.8191725134) };
}

function knockLoose({ api }, checkpoint, index) {
  const simulation = api.restoreSimulation(JSON.parse(checkpoint)), { position } = nearest(simulation), ball = rolling(index);
  const place = { x: position.x + Math.cos(ball.from) * ball.metres, y: position.y + Math.sin(ball.from) * ball.metres };
  if (Math.abs(place.x) > pitch.length / 2 - INSIDE_METRES || Math.abs(place.y) > pitch.width / 2 - INSIDE_METRES) return null;
  api.placeSimulationBall(simulation, { teamId: simulation.ball.teamId, position: place, velocity: { x: Math.cos(ball.way) * ball.speed, y: Math.sin(ball.way) * ball.speed } });
  // One that lies at an opponent's feet is not his to run for.
  const isNearer = other => metres(other.position, place) < ball.metres;
  return theOthers(simulation).players.filter(onHisFeet).some(isNearer) ? null : JSON.stringify(api.snapshotSimulation(simulation));
}

const nearest = simulation => usersTeam(simulation).players.filter(onHisFeet).toSorted((left, right) => metres(left.position, simulation.ball.position) - metres(right.position, simulation.ball.position))[0];

function chasesFrom(game, { checkpoint }, index) {
  const loose = knockLoose(game, checkpoint, index);
  if (!loose) return [];
  return [...Object.entries(HANDS).map(([hand, plays]) => ({ hand, ...chase(steered(game, loose, { ...plays, offDegrees: OFF_DEGREES[index % OFF_DEGREES.length] })) })), { hand: 'the computer runs', ...chase(left(game, loose)) }];
}

const chasesOf = (game, { fixture, view }) => theirMoments({ fixture, view }).flatMap((moment, index) => chasesFrom(game, moment, index + fixture).map(run => ({ moment: moment.time, ...run })));

function steered(game, checkpoint, { stick, run, offDegrees }) {
  const hand = takeHand(game, checkpoint);
  Object.assign(hand.session, { selectedId: nearest(hand.simulation).id, defending: hand.simulation.ball.teamId !== usersTeam(hand.simulation).id });
  let steps = 0, shown;
  return { simulation: hand.simulation, man: () => selectedOf(hand), step() {
    const corrections = steps++ / STEPS_BETWEEN_CORRECTIONS;
    if (Number.isInteger(corrections)) shown = turned(towardsBall(hand), corrections % 2 ? -offDegrees : offDegrees, stick.strength);
    hand.step({ ...shown, run });
  } };
}

function left({ api }, checkpoint) {
  const simulation = api.restoreSimulation(JSON.parse(checkpoint)), man = nearest(simulation);
  return { simulation, man: () => man, step: () => api.stepSimulation(simulation) };
}

function turned({ x, y }, degrees, strength) {
  const angle = degrees * Math.PI / 180, cosine = Math.cos(angle), sine = Math.sin(angle);
  return { x: (x * cosine - y * sine) * strength, y: (x * sine + y * cosine) * strength };
}

/* `end` is who has the ball in the end; `past` says that before anybody touched it he was within a step of it and then farther off again. `speed` is the
   ball's own when it is knocked loose. */
function chase({ simulation, man, step }) {
  const { ball } = simulation, his = man(), since = simulation.events.length, speed = speedOf(ball);
  let nearestMetres = Infinity, past = false;
  for (let index = 0; index < WATCHED_STEPS && !past && isStillLoose(simulation, since); index++) {
    step();
    const away = metres(his.position, ball.position);
    nearestMetres = Math.min(nearestMetres, away);
    past = isStillLoose(simulation, since) && nearestMetres <= AT_IT_METRES && away > nearestMetres + PAST_IT_METRES;
  }
  return { end: past ? 'runs past it' : endOf(simulation, his), speed: Number(speed.toFixed(1)), nearestMetres: Number(nearestMetres.toFixed(2)) };
}

const isStillLoose = ({ ball, events, match, referee }, since) => ball.ownerId == null && !ball.carry && ball.heldBy == null && !ball.restart && !referee.stoppage && match.phase === 'playing' && !events.slice(since).some(({ type }) => type === 'firstTouch');

function endOf(simulation, his) {
  const { ball } = simulation, holder = ball.ownerId ?? ball.carry?.playerId ?? ball.lastTouchId;
  if (ball.restart || simulation.match.phase !== 'playing') return 'it goes out';
  if (holder === his.id) return 'he has it';
  return theOthers(simulation).players.some(({ id }) => id === holder) ? 'they have it' : 'a team-mate has it';
}

module.exports = { chasesOf };
