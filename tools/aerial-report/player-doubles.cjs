/* One tap and two for the same balls, in places and stances drawn at random: does it become a bicycle kick, a volley lying in the air or a diving header, and
   only then. The man has the technique for it; of all that is drawn only those count in which the computer would take him to stand for one as well. */
const { doubleTapMs } = require('../../src/data/santra.json').derby;
const { KINDS, chanceFor, untilChance } = require('../../tests/support/acrobatic-chances.cjs');
const { play, tap } = require('../../tests/support/air-ball-play.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');

const SKILL = 88, OFF = { metres: 0.6, radians: 0.6, height: 0.25 }, FLIGHT = { least: 0.95, more: 0.5 }, FIRST_BEFORE = { least: 0.7, more: 0.25 }, QUICKEST_SECONDS = 0.12;

function doubleTaps(count) {
  return Object.fromEntries(KINDS.map(kind => {
    const drawn = Array.from({ length: count }, (_, seed) => drawChance(kind, seededRandom(seed + 1))).filter(standsForOne);
    return [kind, { balls: drawn.length, 'two taps %': shareBegun(drawn, true), 'one tap %': shareBegun(drawn, false) }];
  }));
}

function drawChance(kind, random) {
  const between = (least, more) => least + random() * more, around = most => (random() * 2 - 1) * most, seconds = between(FLIGHT.least, FLIGHT.more);
  return { kind, plan: { skill: SKILL, seconds, direction: random() < 0.5 ? -1 : 1, side: random() < 0.5 ? -1 : 1, off: { x: around(OFF.metres), y: around(OFF.metres), heading: around(OFF.radians), height: around(OFF.height) } },
    first: Math.max(0, seconds - between(FIRST_BEFORE.least, FIRST_BEFORE.more)), later: between(QUICKEST_SECONDS, doubleTapMs / 1000 - QUICKEST_SECONDS) };
}

function standsForOne({ kind, plan }) {
  const match = chanceFor(kind, plan);
  return !!untilChance(match, match.striker, [kind]);
}

const shareBegun = (drawn, isTwice) => Number((drawn.filter(chance => begins(chance, isTwice)).length / drawn.length * 100).toFixed(1));

function begins({ kind, plan, first, later }, isTwice) {
  const match = chanceFor(kind, plan), { controller, striker } = match, runs = kind === 'divingHeader' ? { x: plan.direction, y: 0 } : {};
  Object.assign(controller, { manual: true, selectedId: striker.id, defending: false });
  const once = tap('shot', first), again = tap('shot', first + later, { count: 2 });
  const events = play(match, time => ({ ...runs, ...once(time), ...(isTwice && time >= first + later - 0.1 ? again(time) : {}) }));
  return events.some(({ type }) => type.endsWith('Preparation'));
}

module.exports = { doubleTaps };
