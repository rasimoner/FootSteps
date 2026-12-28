const { clock } = require('../../src/data/match-sim.json');
const { takeHand, stickTo } = require('./hand.cjs');
const { MEN, metres, nearestOpponent, usersTeam } = require('./moments.cjs');

const RUN_UP_SECONDS = 0.9, WATCHED_SECONDS = 3.5, WALKS = 1, SHARE_OF_OLD_SPEED = 0.7, KEPT_SECONDS = 2, FACES_COSINE = Math.cos(Math.PI / 3), SLIDES = 1;
const TURNS = [0, 90, -90, 180], PACES = ['jog', 'sprint'], NOBODY_NEAR_METRES = 3;
const along = ({ x, y }, radians) => x * Math.cos(radians) + y * Math.sin(radians);

/* From one moment: he runs on with the ball the way he goes, and then the stick goes another way. How soon he is as fast again that way,
   how long he slides on the old way while he already looks the new one, how far the ball gets from him, and who has it in the end. */
function turnFrom(game, { checkpoint }) {
  return PACES.flatMap(pace => TURNS.map(turn => turnOnce(game, checkpoint, { pace, turn }))).filter(Boolean);
}

function turnOnce(game, checkpoint, { pace, turn }) {
  const hand = takeHand(game, checkpoint), { simulation } = hand, man = MEN.holding(simulation), way = wayOf(man);
  hand.play({ stick: stickTo(way, pace), seconds: RUN_UP_SECONDS });
  if (holderOf(simulation) !== man.id) return null;
  const before = { speed: along(man.velocity, way), ballMetres: metres(man.position, simulation.ball.position), pressedMetres: nearestOpponent(simulation, man), fitness: man.attributes.fitness, agility: (man.attributes.acceleration + man.attributes.dribbling) / 2 };
  if (before.speed < WALKS) return null;
  const course = way + turn * Math.PI / 180, steps = [];
  hand.play({ stick: stickTo(course, pace), seconds: WATCHED_SECONDS, until: () => !!simulation.referee.stoppage || !!simulation.ball.restart }, () => steps.push(lookAt(simulation, man, { course, way })));
  return { pace, turn, ...before, ...read(steps, before.speed), isAlone: before.pressedMetres > NOBODY_NEAR_METRES };
}

const wayOf = ({ velocity, heading }) => Math.hypot(velocity.x, velocity.y) > WALKS ? Math.atan2(velocity.y, velocity.x) : heading;
const holderOf = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;

function lookAt(simulation, man, { course, way }) {
  const { ball } = simulation, holder = holderOf(simulation), isOurs = holder == null ? null : usersTeam(simulation).players.some(({ id }) => id === holder);
  const old = turnedFrom(way, course);
  return { forth: along(man.velocity, course), slide: old == null ? 0 : along(pastHisLook(man), old), faces: Math.cos(man.heading - course) >= FACES_COSINE,
    ballMetres: metres(man.position, ball.position), ballForth: along({ x: ball.position.x - man.position.x, y: ball.position.y - man.position.y }, course), hasIt: holder === man.id, isLost: isOurs === false, touchTick: ball.carry?.touchTick ?? null };
}

// What of his speed does not go where he looks.
function pastHisLook({ velocity, heading }) {
  const ahead = Math.max(0, along(velocity, heading));
  return { x: velocity.x - ahead * Math.cos(heading), y: velocity.y - ahead * Math.sin(heading) };
}

// The old way as far as it is another one than the new.
function turnedFrom(way, course) {
  const across = Math.sin(way - course), forth = Math.cos(way - course);
  if (forth > 1 - 1e-6) return null;
  return Math.abs(across) < 1e-6 ? way : course + Math.sign(across) * Math.PI / 2;
}

// How he runs with it for as long as he has it: how far the ball is from him, how fast he gets, and how often he plays it.
function runningWithIt(steps) {
  const held = steps.filter(({ hasIt }) => hasIt), touches = new Set(held.map(({ touchTick }) => touchTick).filter(tick => tick != null));
  return { usualBall: median(held.map(({ ballMetres }) => ballMetres)), topSpeed: Math.max(0, ...held.map(({ forth }) => forth)), touchesPerSecond: held.length ? touches.size / (held.length * clock.stepSeconds) : null };
}

const median = values => values.toSorted((left, right) => left - right)[Math.floor(values.length / 2)] ?? null;

function read(steps, speed) {
  const { stepSeconds } = clock, wanted = speed * SHARE_OF_OLD_SPEED, lostAt = steps.findIndex(({ isLost }) => isLost), keptSteps = lostAt < 0 ? steps.length : lostAt;
  return { ...runningWithIt(steps.slice(0, keptSteps)), againSeconds: crossing(steps, wanted), slideSeconds: steps.filter(({ faces, slide }) => faces && slide > SLIDES).length * stepSeconds, faceSeconds: secondsUntil(steps, ({ faces }) => faces),
    keptSeconds: keptSteps * stepSeconds, isKept: keptSteps * stepSeconds >= KEPT_SECONDS, isLost: lostAt >= 0, farthestBall: Math.max(...steps.slice(0, keptSteps).filter(({ hasIt }) => hasIt).map(({ ballMetres }) => ballMetres), 0),
    behindSeconds: steps.slice(0, keptSteps).filter(({ forth, ballForth, hasIt }) => hasIt && forth > 0.3 && ballForth < 0).length * stepSeconds };
}

const secondsUntil = (steps, holds) => { const index = steps.findIndex(holds); return index < 0 ? null : (index + 1) * clock.stepSeconds; };

// When he is that fast the new way, between two steps if need be; null when he never is.
function crossing(steps, wanted) {
  const index = steps.findIndex(({ forth }) => forth >= wanted);
  if (index < 0) return null;
  const before = index ? steps[index - 1].forth : 0, share = index && steps[index].forth > before ? (wanted - before) / (steps[index].forth - before) : 1;
  return (index + share) * clock.stepSeconds;
}

module.exports = { turnFrom };
