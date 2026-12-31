/* The long measurements of how the computer defends, in the documents, reach the goals set for them on matches none of the numbers was tuned with.
   Which goals were missed, and why, is in docs/computer-defence-report.md. The tests of each rule (computer-challenge, team-defence, foot-timing) ask
   the same of a few moments every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const read = name => ['0.49.0', '0.49.1'].map(version => require(`../docs/measurements/${name}-${version}.json`));

const [attackBefore, attack] = read('attack'), [fingersBefore, fingers] = read('fingers'), [handsBefore, hands] = read('hands-off'), [passesBefore, passes] = read('player-passes');
const earliest = require('../docs/measurements/attack-0.48.2.json');
// The matches the numbers were tuned with, first and last.
const TUNED = { attack: [[0, 239], [5000, 5191]], player: [[0, 731], [1500, 1523]] }, AT_LEAST = { matches: 100, moments: 1000 };
const GOALS = { success: [35, 50], slidesMissed: 2, red: 0.05, fouls: 6.5, near: 11, shots: 8.5, passes: [70, 90], goals: [1.6, 2.3], hammerWins: 35, losesPoints: 3 };
const RING = 'eight seconds by what the ring says', LETS_GO = 'eight seconds in which the player does nothing about it', HAMMERS = /^hammers the button/;
const ON_TIME = 'presses in the very moment', LATE = 'presses 0.35 s after the ring, the stick a little off', TACKLES = 'the tackles of both teams';
const assertUnseen = (tuned, first, count) => tuned.forEach(([from, to]) => assert.ok(first > to || first + count <= from, `${count} matches from ${first} on`));
const between = (value, [least, most], what) => assert.ok(value >= least && value <= most, `${what}: ${value}`);
const bothTeams = attack['a match, both teams'];

test('both versions were measured on the same matches, and nothing was tuned with them', () => {
  for (const [then, now] of [[attackBefore, attack], [fingersBefore, fingers], [handsBefore, hands], [passesBefore, passes]]) assert.equal(then.first, now.first);
  assertUnseen(TUNED.attack, attack.first, attack.matches);
  for (const { first, fixtures } of [fingers, hands, passes]) assertUnseen(TUNED.player, first, fixtures);
  assert.ok(attack.matches >= AT_LEAST.matches && fingers[RING][LATE].moments >= AT_LEAST.moments);
});

test('two tackles in five win the ball again, and hardly a slide goes past it', () => {
  between(attack[TACKLES].all['won %'], GOALS.success, 'tackles that win the ball, %');
  assert.ok(attack[TACKLES].sliding.missed <= GOALS.slidesMissed, `${attack[TACKLES].sliding.missed} slides miss`);
  assert.ok(bothTeams.red <= GOALS.red && bothTeams.fouls <= GOALS.fouls, `${bothTeams.red} red cards, ${bothTeams.fouls} fouls`);
});

test('a good tackler puts his foot in less often than a poor one, and wins more with it', () => {
  const good = attack[TACKLES]['a good tackler, 75 and more'], poor = attack[TACKLES]['a poor one, below 60'];
  assert.ok(good['a minute before the ball'] < poor['a minute before the ball']);
  assert.ok(good['won a minute before the ball'] > poor['won a minute before the ball']);
});

test('the ball is won back within eight seconds as often as before the attack of 0.49.0', () => {
  const won = report => report['eight seconds after the other team has it']['every second']['won %'];
  assert.ok(won(attack) >= (won(attackBefore) + won(earliest)) / 2, `${won(earliest)} -> ${won(attackBefore)} -> ${won(attack)} %`);
});

test('the attack still gets near the goal, shoots and scores as it should', () => {
  assert.ok(attack['how far the attacks get']['nearer than 25 m']['a match'] >= GOALS.near);
  assert.ok(bothTeams.shots >= GOALS.shots, `${bothTeams.shots} shots`);
  between(bothTeams.passes, GOALS.passes, 'passes');
  between(bothTeams.goals, GOALS.goals, 'goals');
});

test('to hammer the button does not pay, and a late finger, a free thumb and the player\'s own passes are as good as they were', () => {
  for (const [finger, { 'won %': won }] of Object.entries(fingers[RING])) if (HAMMERS.test(finger)) assert.ok(won <= GOALS.hammerWins, `${finger}: ${won} %`);
  const losesLittle = (then, now, what) => assert.ok(then - now <= GOALS.losesPoints, `${what}: ${then} -> ${now} %`);
  for (const finger of [ON_TIME, LATE]) losesLittle(fingersBefore[RING][finger]['won %'], fingers[RING][finger]['won %'], finger);
  losesLittle(handsBefore[LETS_GO]['lets go of the stick']['won %'], hands[LETS_GO]['lets go of the stick']['won %'], 'the thumb off');
  losesLittle(passesBefore.all['the player']['kept %'], passes.all['the player']['kept %'], 'his passes');
});

test('whoever runs for a loose ball gets it exactly as before', () => {
  assert.deepEqual(hands['a ball that nobody has'], handsBefore['a ball that nobody has']);
});
