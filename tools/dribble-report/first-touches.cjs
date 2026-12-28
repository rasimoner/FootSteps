const { clock } = require('../../src/data/match-sim.json');
const { takeHand, stickTo } = require('./hand.cjs');
const { MEN, metres, nearestOpponent, usersTeam } = require('./moments.cjs');

const LONGEST_WAY_SECONDS = 4, WATCHED_SECONDS = 2, GOES = 2, SHOWN = [0, 90, 180, -90], SOON_SECONDS = 0.4;
const along = ({ x, y }, radians) => x * Math.cos(radians) + y * Math.sin(radians), DEGREES = 180 / Math.PI;

/* From one moment: a pass comes to him, and the stick shows a way all the while, told from the way the ball comes. How soon he is off that
   way with the ball, which way the ball goes from his foot, and whether it stays his. `none` leaves the stick alone. */
function touchFrom(game, { checkpoint }) {
  return SHOWN.map(shown => touchOnce(game, checkpoint, shown)).filter(Boolean);
}

function touchOnce(game, checkpoint, shown) {
  const hand = takeHand(game, checkpoint), { simulation } = hand, man = MEN.coming(simulation), { velocity } = simulation.ball, { eventIndex } = simulation.ball.flight;
  const course = Math.atan2(velocity.y, velocity.x) + shown / DEGREES, since = simulation.events.length, touchOf = () => simulation.events.slice(since).find(({ type }) => type === 'firstTouch' || type === 'aerialContact');
  hand.play({ stick: stickTo(course), seconds: LONGEST_WAY_SECONDS, until: () => !!touchOf() || !!simulation.ball.restart });
  const touch = touchOf();
  if (touch?.type !== 'firstTouch' || touch.toId !== man.id || touch.passId !== eventIndex) return null;
  const at = { ...simulation.ball.position }, pressedMetres = nearestOpponent(simulation, man), steps = [];
  hand.play({ stick: stickTo(course), seconds: WATCHED_SECONDS, until: () => !!simulation.ball.restart }, () => steps.push(lookAt(simulation, man, { course, at })));
  return { shown, speed: touch.speed, pressedMetres, skill: (man.attributes.firstTouch + man.attributes.technique) / 2, isClean: touch.success, ...read(steps) };
}

const holderOf = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;

function lookAt(simulation, man, { course, at }) {
  const { position } = simulation.ball, holder = holderOf(simulation), rolled = { x: position.x - at.x, y: position.y - at.y };
  return { forth: along(man.velocity, course), hasIt: holder === man.id, isLost: holder != null && !usersTeam(simulation).players.some(({ id }) => id === holder), ballMetres: metres(man.position, position),
    rolled: along(rolled, course), off: Math.hypot(rolled.x, rolled.y) > 0.3 ? Math.abs(Math.atan2(Math.sin(Math.atan2(rolled.y, rolled.x) - course), Math.cos(Math.atan2(rolled.y, rolled.x) - course))) * DEGREES : null };
}

function read(steps) {
  const goes = steps.findIndex(({ forth, hasIt }) => hasIt && forth >= GOES), lost = steps.findIndex(({ isLost }) => isLost), soon = steps[Math.round(SOON_SECONDS / clock.stepSeconds) - 1];
  return { goSeconds: goes < 0 ? null : (goes + 1) * clock.stepSeconds, isLost: lost >= 0, rolledSoon: soon?.rolled ?? null, offDegrees: soon?.off ?? null, farthestBall: Math.max(0, ...steps.slice(0, lost < 0 ? undefined : lost).map(({ ballMetres }) => ballMetres)) };
}

module.exports = { touchFrom };
