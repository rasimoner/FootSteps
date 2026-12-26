const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { seededRandom } = require('../tools/strike-report/seeded-random.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { recordDribble, turningStick, straightStick, stoppingStick } = require('../tools/ball-report/dribble-run.cjs');
const { recordTricks } = require('../tools/joint-report/tricks.cjs');
const { drawLegs, drawLegsAgain } = require('../tools/joint-report/drawn-legs.cjs');
const { createJointLog } = require('../tools/joint-report/joint-log.cjs');

/* Whatever he does with the ball or without it, no hip, knee or ankle of anybody is drawn as no man can bend it, and no leg is
   flung round from one picture to the next. Read from where the bones of the drawn legs are. */
const VIEW = path.join(__dirname, '..'), MOST_PERCENT = 1, LONGEST_SECONDS = 0.1, MOST_FLUNG_PER_MINUTE = 3, MOST_SEATED_PERCENT = 3;
const alone = (seconds, stickOf) => api => [recordDribble(api, { seconds, stick: stickOf() })], match = (mode, seed) => api => [recordStretch(api, { mode, seed, skipSeconds: 20, seconds: 15 })];
const STRETCHES = {
  'turning all the time': alone(20, () => turningStick(seededRandom(4))), 'up and down in one line': alone(15, () => straightStick()), walking: alone(12, () => straightStick({ strength: 0.35 })),
  sprinting: alone(12, () => straightStick({ run: true })), stopping: alone(15, () => stoppingStick()), 'every trick to both sides': recordTricks, 'a match of the manager': match('manager', 1), 'a match of the player': match('player', 3),
};

async function readLegs(record, draw = drawLegs) {
  const log = createJointLog();
  for (const [index, frames] of record(await loadStrikeGame()).entries()) await draw(frames, { view: VIEW, see: man => log.add(`${index} ${man.id}`, man) });
  return log.read();
}

function assertHuman(legs) {
  assert.ok(legs.seconds > 1, 'there is something to see');
  assert.ok(legs.overPercent < MOST_PERCENT, `a joint is bent too far in ${legs.overPercent} % of the pictures`);
  assert.ok(legs.longestSeconds <= LONGEST_SECONDS, `a joint is bent too far for ${legs.longestSeconds} s`);
  assert.ok(legs.flungPerMinute < MOST_FLUNG_PER_MINUTE, `a leg is flung round ${legs.flungPerMinute} times a minute`);
}

for (const [name, record] of Object.entries(STRETCHES)) test(`${name}: every joint of a leg stays within what a man's does`, async () => assertHuman(await readLegs(record)));

test('he stands on one boot while the other goes to the ball, and does not hang over it with both', async () => {
  const { seatedPercent } = await readLegs(STRETCHES['turning all the time']);
  assert.ok(seatedPercent < MOST_SEATED_PERCENT, `he sits in the air in ${seatedPercent} % of the pictures`);
});

test('slow motion shows the same legs', async () => assertHuman(await readLegs(STRETCHES['turning all the time'], drawLegsAgain)));
