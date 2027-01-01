/* Whoever goes up for a ball in the air gets there: he corrects his run and the place he leaves the ground at while the ball is on its way, two rivals leave
   each other room under it, and who would not get there stays on the grass and runs to where it comes down. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialCareer, put, playUntil, send } = require('./support/aerial-career.cjs');
const { seededRandom } = require('../tools/strike-report/seeded-random.cjs');

const outfield = team => team.players.filter(({ slot }) => slot !== 'GK');
const isTouch = ({ type }) => ['aerialContact', 'firstTouch', 'foul', 'keeperClaim', 'keeperPunch'].includes(type);
const between = (from, to) => Math.hypot(from.x - to.x, from.y - to.y);

/* A man anywhere within a few metres of where a ball comes down, looking and running anywhere, and a rival close to him when there are two `men`. Everybody else
   is far away. */
function drawn(seed, men) {
  const random = seededRandom(seed), around = most => (random() * 2 - 1) * most, direction = random() < 0.5 ? -1 : 1, place = { x: direction * (15 + random() * 30), y: around(18) };
  const match = aerialCareer({ direction, salt: seed }), [passer, attacker] = outfield(match.user).slice(-2), defender = outfield(match.opponent)[0];
  const how = () => ({ heading: around(Math.PI), velocity: { x: around(5), y: around(5) }, height: 170 + random() * 25, skill: 45 + random() * 45 }), at = { x: place.x + around(6), y: place.y + around(6) };
  put(attacker, at, how());
  if (men > 1) put(defender, { x: at.x + 0.6 + random(), y: at.y + around(1) }, how());
  put(passer, { x: place.x - 10 * direction, y: place.y > 0 ? -30 : 30 });
  send(match, { by: passer, from: passer.position, to: place, height: 1.6 + random() * 0.5, seconds: 1.3 + random() * 0.6 });
  return { ...match, place, attacker, defender, passer };
}

/* Plays one ball to its end: who has gone up for it, and whether anybody has touched it before the last of them was down again. */
function playBall(match) {
  const { simulation } = match, from = simulation.events.length, up = new Set();
  let last = -Infinity;
  playUntil(match, () => false, { steps: 34, each: () => {
    for (const { id, duel: { leap } } of simulation.teams.flatMap(({ players }) => players)) if (leap && simulation.time >= leap.takeoffAt) { up.add(id); last = Math.max(last, leap.contactAt); }
  } });
  return { up, isTouched: simulation.events.slice(from).some(event => isTouch(event) && event.time <= last + 0.15) };
}

for (const [men, name] of [[2, 'two rivals'], [1, 'a man alone']]) test(`${name}: whoever leaves the ground gets the ball, wherever they come from`, () => {
  const played = Array.from({ length: 150 }, (_, seed) => playBall(drawn(seed + 1, men))).filter(({ up }) => up.size > 0);
  const missed = played.filter(({ isTouched }) => !isTouched).length;
  assert.ok(played.length >= 60, `${played.length} balls that somebody goes up for`);
  assert.ok(missed <= played.length * 0.05, `${missed} of ${played.length} are touched by nobody`);
});

test('a man who would come short of it stays on the grass and is where the ball comes down', () => {
  const match = aerialCareer(), [passer, runner] = outfield(match.user).slice(-2), place = { x: 30, y: 4 };
  put(runner, { x: 25.2, y: 1.2 }, { heading: Math.PI, velocity: { x: -5, y: 0 } });
  put(passer, { x: 20, y: -30 });
  send(match, { by: passer, from: passer.position, to: place, height: 1.9, seconds: 1.05 });
  let hasLeft = false;
  const landing = match.api.predictSimulationBall(match.simulation.ball, 1.4).position, before = between(runner.position, landing);
  playUntil(match, ({ ball }) => ball.height === 0 || ball.ownerId, { each: () => { hasLeft ||= match.simulation.time >= runner.duel.leap?.takeoffAt; } });
  assert.equal(hasLeft, false);
  assert.ok(between(runner.position, landing) < before - 2, 'he runs there');
});

test('two rivals leave each other room under the ball: neither shoves the other away from under it', () => {
  const match = aerialCareer(), [passer, attacker] = outfield(match.user).slice(-2), defender = outfield(match.opponent)[0], place = { x: 40, y: 0 };
  put(attacker, { x: 38.5, y: -0.2 }, { velocity: { x: 1, y: 0 } });
  put(defender, { x: 40.3, y: 0.3 }, { heading: Math.PI });
  put(passer, { x: 38, y: 32 });
  send(match, { by: passer, from: passer.position, to: place });
  let nearest = null;
  const met = playUntil(match, ({ events }) => events.find(({ type }) => type === 'aerialContact'), { each: () => {
    if (attacker.duel.leap && defender.duel.leap) nearest = Math.min(nearest ?? Infinity, between(attacker.position, defender.position));
  } });
  assert.ok(met, 'one of them heads it');
  assert.ok(nearest >= 0.45, `${nearest?.toFixed(2)} m between their middles`);
});
