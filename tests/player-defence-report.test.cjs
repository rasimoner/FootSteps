const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizePlayerDefence } = require('../tools/player-defence-report/summary.cjs');

test('the player defence report tells how each habit of the thumb ends', () => {
  const duel = (habit, end, timings = []) => ({ habit, end, timings });
  const { 'eight seconds against the man with the ball': rows } = summarizePlayerDefence({ duels: [duel('waits', 'won', ['in time']), duel('waits', 'foul', ['in time', 'from behind']), duel('waits', 'won by a team-mate'), duel('waits', 'they keep it', ['covered']), duel('runs', 'foul')] });
  assert.deepEqual(rows.waits, { moments: 4, 'won %': 50, 'of these by a team-mate %': 25, 'foul %': 25, 'they keep it %': 25, presses: 4, 'in time %': 50 });
  assert.equal(rows.runs['foul %'], 100);
});

test('the player defence report sets their shots against the time they have the ball', () => {
  const half = fields => ({ use: 'always', shots: 2, theirShots: 1, theirSeconds: 60, fitness: 90, mostTired: 80, ...fields });
  const { always } = summarizePlayerDefence({ halves: [half({}), half({ shots: 3, theirShots: 2, theirSeconds: 30, mostTired: 70 })] })['whole first halves, the second man called'];
  assert.deepEqual(Object.values(always), [2, 2.5, 1.5, 2, 90, 75]);
});

test('the player defence report keeps the tackles in time and the others apart', () => {
  const tackle = (timing, end) => ({ button: 'tackle', timing, end });
  const { 'one press: tackle': rows } = summarizePlayerDefence({ tackles: [tackle('in time', 'won'), tackle('in time', 'missed'), tackle('from behind', 'foul'), tackle('too far', 'missed')] });
  assert.deepEqual(rows['in time'], { tackles: 2, 'won cleanly %': 50, 'foul %': 0, 'missed %': 50 });
  assert.deepEqual(rows['at the wrong time'], { tackles: 2, 'won cleanly %': 0, 'foul %': 50, 'missed %': 50 });
});

test('the player defence report counts who is in hand after their pass, and only passes that came to somebody for the distance', () => {
  const pass = fields => ({ isBest: false, wasBest: false, hasChanged: false, goesWrong: false, isFar: null, ...fields });
  const { all } = summarizePlayerDefence({ passes: [pass({ isBest: true, isFar: true }), pass({ wasBest: true, isFar: false }), pass({}), pass({ isBest: true, hasChanged: true, goesWrong: true })] })['after their pass, stick pushed'];
  assert.deepEqual(Object.values(all), [4, 50, 25, 25, 100, 50]);
});

test('the player defence report tells what becomes of the ball while the player does nothing about it', () => {
  const run = (hand, end, tackles) => ({ hand, end, tackles });
  const { 'eight seconds in which the player does nothing about it': rows } = summarizePlayerDefence({ 'hands-off': [run('lets go of the stick', 'won', 1), run('lets go of the stick', 'won by a team-mate', 0), run('lets go of the stick', 'foul', 1), run('lets go of the stick', 'they keep it', 0), run('leads another man', 'they keep it', 2)] });
  assert.deepEqual(rows['lets go of the stick'], { moments: 4, 'won %': 50, 'foul %': 25, 'tackles in eight seconds': 0.5 });
  assert.deepEqual(rows['leads another man'], { moments: 1, 'won %': 0, 'foul %': 0, 'tackles in eight seconds': 2 });
});

test('the player defence report counts the loose balls he runs past, and those that roll neither slowly nor fast by themselves', () => {
  const chase = (end, speed) => ({ hand: 'runs', end, speed });
  const { 'a ball that nobody has': rows } = summarizePlayerDefence({ 'loose-balls': [chase('he has it', 2), chase('runs past it', 3), chase('they have it', 4.9), chase('he has it', 5)] });
  assert.deepEqual(rows.runs, { balls: 4, 'he has it %': 50, 'they have it %': 25, 'runs past it %': 25 });
  assert.deepEqual(rows['runs, a ball of 3 to 5 m/s'], { balls: 2, 'he has it %': 0, 'they have it %': 50, 'runs past it %': 50 });
});

test('the player defence report counts what a match costs whoever defends', () => {
  const match = (hand, conceded) => ({ hand, conceded, scored: 1, theirShots: 4, fouls: 2 });
  const { 'whole matches, by who defends for the user': rows } = summarizePlayerDefence({ matches: [match('the computer', 1), match('the computer', 2), match('lets go of the stick', 3)] });
  assert.deepEqual(rows, { 'the computer': { matches: 2, conceded: 1.5, scored: 1, 'their shots': 4, 'our fouls': 2 }, 'lets go of the stick': { matches: 1, conceded: 3, scored: 1, 'their shots': 4, 'our fouls': 2 } });
});
