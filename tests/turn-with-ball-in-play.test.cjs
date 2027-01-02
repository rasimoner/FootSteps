const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { recordTurnRound, DIRECTIONS } = require('../tools/turn-report/breakaway.cjs');
const { openCarrierView } = require('../tools/turn-report/drawn-carrier.cjs');
const { readRun, summarizeRuns } = require('../tools/turn-report/left-behind.cjs');
const { recordSuddenTurns } = require('../tools/turn-report/sudden-turns.cjs');

/* The same as in turn-with-ball.test.cjs for a man on the run: the user's, with an opponent at him, and the computer's in a career
   match, who turns with the same feet. */
const LONGEST_BEHIND_SECONDS = 0.5, MIDDLE_BEHIND_SECONDS = 0.3, DEEPEST_CENTIMETRES = 6, FIRST_SECONDS = 1.1, RUN_SECONDS = 1.7, TURNS = [2, -3, 4], FIXTURES = [1, 4, 6, 14, 15, 18, 22, 30], LEAST_SUDDEN_TURNS = 6;
const view = openCarrierView(path.join(__dirname, '..'));

const read = async ({ frames, carrierId, setsOffAt, course }) => readRun((await (await view)({ frames, carrierId })).filter(({ time }) => time >= setsOffAt), course);

function staysWithHim(runs) {
  const { longBehind, behindLongestSeconds, behindMedianSeconds, deepestCentimetres } = summarizeRuns(runs);
  assert.equal(longBehind, 0, `it is behind him for ${behindLongestSeconds} s`);
  assert.ok(behindMedianSeconds < MIDDLE_BEHIND_SECONDS);
  assert.ok(deepestCentimetres <= DEEPEST_CENTIMETRES, `a leg is ${deepestCentimetres} cm in it`);
}

for (const [save, pace] of [['under-pressure', 'jog'], ['shield-the-ball', 'jog'], ['running-pass', 'sprint'], ['shot', 'sprint']]) test(`${save}: he turns round on the run with the ball at his feet`, async () => {
  const runs = [];
  for (const [index, turned] of TURNS.entries()) for (let direction = index % 2; direction < DIRECTIONS; direction += 2) {
    const run = recordTurnRound(save, { firstSeconds: FIRST_SECONDS, direction, turned, pace, runSeconds: RUN_SECONDS });
    if (run.turn != null) runs.push(await read(run));
  }
  staysWithHim(runs);
});

// One wins back a ball that rolls away from him, the others run into an opponent long after they have turned. The long report found them.
for (const [save, direction, turned, pace] of [['turn-with-ball', 7, -3, 'sprint'], ['heel-pass', 0, 4, 'sprint'], ['heel-pass', 0, 4, 'jog']]) test(`${save}, ${pace}: a ball that gets away from him in a duel is soon in front of him again`, async () => {
  const { behindSeconds } = await read(recordTurnRound(save, { firstSeconds: FIRST_SECONDS, direction, turned, pace, runSeconds: 3.5 }));
  assert.ok(behindSeconds <= LONGEST_BEHIND_SECONDS, `it is behind him for ${behindSeconds.toFixed(2)} s`);
});

test('an opponent who reaches for the ball and gives up does not send it away from him', async () => {
  const { behindSeconds } = await read(recordTurnRound('shoulder-to-shoulder', { firstSeconds: 0.8, direction: 4, turned: -3, pace: 'jog', runSeconds: RUN_SECONDS }));
  assert.ok(behindSeconds <= LONGEST_BEHIND_SECONDS, `it is behind him for ${behindSeconds.toFixed(2)} s`);
});

// His boot gets there in full swing and is at the ball for one picture, and the sole has to catch up with what it has sent off.
test('a sole that reaches the ball in full swing takes it along', async () => {
  const { behindSeconds, touches } = await read(recordTurnRound('under-pressure', { firstSeconds: 1.2, direction: 0, turned: 4, pace: 'jog', runSeconds: RUN_SECONDS }));
  assert.ok(touches > 0);
  assert.ok(behindSeconds <= LONGEST_BEHIND_SECONDS, `it is behind him for ${behindSeconds.toFixed(2)} s`);
});

test('the men of a career match keep the ball at their feet as they turn suddenly', async () => {
  const runs = [];
  for (const fixture of FIXTURES) for (const turn of recordSuddenTurns(fixture)) runs.push(await read(turn));
  assert.ok(runs.length >= LEAST_SUDDEN_TURNS, `${runs.length} sudden turns`);
  staysWithHim(runs);
});
