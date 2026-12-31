/* The long measurements of the computer's attack, of the man left to himself and of loose balls in the documents reach the goals set for them, on
   matches none of the numbers was tuned with. Which goals were missed, and why, is in docs/computer-attack-report.md. The tests of each rule
   (computer-attack, shadowing, loose-ball-run) ask the same of a few moments every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const read = name => ['0.48.2', '0.49.0'].map(version => require(`../docs/measurements/${name}-${version}.json`));

const [attackBefore, attack] = read('attack'), [handsBefore, hands] = read('hands-off'), [fingersBefore, fingers] = read('fingers'), [wholeBefore, whole] = read('whole-matches');
const LAST_TUNED_FIXTURE = 499, AT_LEAST = { matches: 100, moments: 1000, balls: 300 };
const NEAR = 'nearer than 25 m', MIDFIELD = '35-70 m', LETS_GO = 'lets go of the stick', LEADS_ANOTHER = 'leads another man';
const LATE = 'presses 0.35 s after the ring, the stick a little off', ON_TIME = 'presses in the very moment', LATE_PERSON = 'a person who presses 0.35 s after the ring';
const GOALS = { moreAttacksNear: 3, tackledInMidfield: 6.5, shots: [9, 11], farShots: [1, 2], oneOnOneGoals: [35, 45], penalties: 0.6, winsAlone: [24, 30], foulsAlone: 6, runsPast: 2, runsPastRolling: 3, lateLosesPoints: 4, concedesMore: 0.5 };
const between = (value, [least, most], what) => assert.ok(value >= least && value <= most, `${what}: ${value}`);
const eightSeconds = report => report['eight seconds in which the player does nothing about it'];
const ringFingers = report => report['eight seconds by what the ring says'];

test('both versions were measured on the same matches, and nothing was tuned with them', () => {
  for (const [then, now] of [[attackBefore, attack], [handsBefore, hands], [fingersBefore, fingers], [wholeBefore, whole]]) {
    assert.equal(then.first, now.first);
    assert.ok(now.first > LAST_TUNED_FIXTURE, `from match ${now.first} on`);
  }
  assert.ok(attack.matches >= AT_LEAST.matches && eightSeconds(hands)[LETS_GO].moments >= AT_LEAST.moments && hands['a ball that nobody has'].runs.balls >= AT_LEAST.balls);
});

test('the attack gets near the goal again and is seldom stopped by a tackle in midfield', () => {
  const near = report => report['how far the attacks get'][NEAR]['a match'];
  assert.ok(near(attack) - near(attackBefore) >= GOALS.moreAttacksNear, `${near(attackBefore)} -> ${near(attack)} a match`);
  assert.ok(attack['how far the attacks get'][MIDFIELD].tackle <= GOALS.tackledInMidfield);
});

test('it shoots as often as it should, now and then from far, and takes its time before the keeper', () => {
  const shots = attack['the shots of open play'], both = attack['a match, both teams'];
  between(both.shots, GOALS.shots, 'shots a match');
  between(shots['18 m and farther']['a match'], GOALS.farShots, 'from 18 metres and farther');
  between(shots['one against one']['goal %'], GOALS.oneOnOneGoals, 'goals one against one, %');
  assert.ok(both.penalties <= GOALS.penalties, `${both.penalties} penalties a match`);
});

test('whoever is left to himself wins the ball as often as he should and hardly ever fouls, and a press at the ring stays far better than none', () => {
  between(eightSeconds(hands)[LETS_GO]['won %'], GOALS.winsAlone, 'balls won by a man left to himself, %');
  for (const habit of [LETS_GO, LEADS_ANOTHER]) assert.ok(eightSeconds(hands)[habit]['foul %'] <= GOALS.foulsAlone, habit);
  assert.ok(ringFingers(fingers)[ON_TIME]['won %'] >= 2 * eightSeconds(hands)[LETS_GO]['won %']);
});

test('nobody runs past a loose ball any more', () => {
  const balls = hands['a ball that nobody has'];
  for (const pace of ['walks', 'runs', 'sprints']) {
    assert.ok(balls[pace]['runs past it %'] <= GOALS.runsPast, pace);
    assert.ok(balls[`${pace}, a ball of 3 to 5 m/s`]['runs past it %'] <= GOALS.runsPastRolling, `${pace}, a rolling ball`);
  }
});

test('a late finger still wins the ball, and whoever defends as people do does not concede much more', () => {
  const won = report => ringFingers(report)[LATE]['won %'], conceded = report => report['whole matches, by who defends for the user'][LATE_PERSON].conceded;
  assert.ok(won(fingersBefore) - won(fingers) <= GOALS.lateLosesPoints, `${won(fingersBefore)} -> ${won(fingers)} %`);
  assert.ok(conceded(whole) - conceded(wholeBefore) <= GOALS.concedesMore, `${conceded(wholeBefore)} -> ${conceded(whole)} goals`);
});
