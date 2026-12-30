/* The long measurement of the foot that waits for a human finger, in the documents, reaches the goals set for it on matches none of the numbers was tuned with. The tests of
   each rule (foot-timing, steady-stick, tackle-cue) ask the same of a few moments every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const [before, now] = ['0.48.1', '0.48.2'].map(version => require(`../docs/measurements/human-finger-${version}.json`));

const LAST_TUNED_FIXTURE = 731, AT_LEAST_MOMENTS = 1000, BY_CHANCE_POINTS = 2;
const GOALS = { personWins: 65, personFouls: 5, hammerWins: 35, wrongMomentWins: 25, falseRings: 15, ringsBefore: 40 };
const EIGHT_SECONDS = 'eight seconds by what the ring says', HABITS = 'eight seconds against the man with the ball';
const ON_TIME = 'presses in the very moment', PERSON = 'presses 0.35 s after the ring, the stick a little off', PERSON_TAPS_TWICE = 'the same, and taps twice';
const HAMMERS = ['hammers the button every 0.2 s', 'hammers the button every 0.3 s'];
// Nobody presses for the foot here: what the team does by itself must not have changed at all.
const BY_THEMSELVES = ['does nothing', 'calls the second man', 'holds the press button'];

test('both versions were measured from the same moments of matches nothing was tuned with', () => {
  for (const { first, [EIGHT_SECONDS]: rows } of [before, now]) {
    assert.ok(first > LAST_TUNED_FIXTURE, `from match ${first} on`);
    assert.equal(rows[PERSON].moments, before[EIGHT_SECONDS][PERSON].moments);
  }
  assert.ok(now[EIGHT_SECONDS][PERSON].moments >= AT_LEAST_MOMENTS);
});

test('a person who is late and a little off wins the ball two times in three and hardly ever fouls, with one tap or two', () => {
  for (const finger of [PERSON, PERSON_TAPS_TWICE]) {
    const { 'won %': won, 'foul %': fouls } = now[EIGHT_SECONDS][finger];
    assert.ok(won >= GOALS.personWins && fouls <= GOALS.personFouls, `${finger}: ${won} % won, ${fouls} % fouls`);
  }
});

test('whoever is right on time is no worse off than before', () => {
  const [then, onTime] = [before, now].map(({ [EIGHT_SECONDS]: rows }) => rows[ON_TIME]);
  assert.ok(onTime['won %'] >= then['won %'], `${then['won %']} -> ${onTime['won %']} % won`);
  assert.ok(onTime['foul %'] <= then['foul %'] + BY_CHANCE_POINTS, `${then['foul %']} -> ${onTime['foul %']} % fouls`);
});

test('to hammer the button does not pay, and neither does a press where nothing opens', () => {
  for (const finger of HAMMERS) assert.ok(now[EIGHT_SECONDS][finger]['won %'] <= GOALS.hammerWins, `${finger}: ${now[EIGHT_SECONDS][finger]['won %']} %`);
  const { 'won cleanly %': won } = now['one press: tackle']['at the wrong time, and nothing opens within 0.3 s'];
  assert.ok(won <= GOALS.wrongMomentWins, `${won} % at the wrong time`);
});

test('the ring is often there before the opening, and seldom for nothing', () => {
  for (const [finger, { 'nothing comes of it %': wrong }] of Object.entries(now['the ring'])) assert.ok(wrong <= GOALS.falseRings, `${finger}: ${wrong} %`);
  assert.equal(before['the openings']['only steers at the ball']['the ring is there before it %'], 0);
  assert.ok(now['the openings']['only steers at the ball']['the ring is there before it %'] >= GOALS.ringsBefore);
});

test('the team defends as before where he does not press for the foot', () => {
  for (const habit of BY_THEMSELVES) assert.deepEqual(now[HABITS][habit], before[HABITS][habit], habit);
});
