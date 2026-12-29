/* The long measurements of the player's own defending and of the restarts in the documents reach the goals set for them, on matches none of
   the numbers was tuned with. The tests of each rule (player-tackle, second-man, defensive-stance, shadowing, player-selection, dead-ball-waiting)
   ask the same of a few moments every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const [first, before, now] = ['0.47.0', '0.48.0', '0.48.1'].map(version => require(`../docs/measurements/defending-${version}.json`));
const wholeHalves = require('../docs/measurements/second-man-whole-halves.json');
const restarts = require('../docs/measurements/restarts-after.json');

const LAST_TUNED_FIXTURE = { defence: 475, restarts: 47 };
const TACKLE_GOALS = { wonInTime: 65, foulInTime: 10, wonAtTheWrongTime: 25 }, BEST_MAN_GOAL = 85, SECOND_MAN_POINTS = 12, WAITING_PAYS_POINTS = 12;
const BY_CHANCE_POINTS = 2;
const IN_PLAY_SECONDS = { throwIn: 2.5, freeKick: 3, goalKick: 3 }, NEAR_THROW_SECONDS = 1.5, IDLE_SECONDS = 0.3;
const AT_LEAST = { moments: 500, tackles: 100, passes: 100, restarts: 10, halves: 50 };
const HABITS = 'eight seconds against the man with the ball', IN_TIME = 'heads for the ball and waits for the opening', IN_TIME_HELPED = 'the same with the second man';

test('all were measured on matches nothing was tuned with, the three versions from the same moments', () => {
  for (const { first: fixture } of [first, before, now, wholeHalves]) assert.ok(fixture > LAST_TUNED_FIXTURE.defence, `from match ${fixture} on`);
  assert.ok(restarts.first > LAST_TUNED_FIXTURE.restarts);
  for (const { [HABITS]: rows } of [first, before, now]) assert.equal(rows[IN_TIME].moments, now[HABITS][IN_TIME].moments);
  assert.ok(now[HABITS][IN_TIME].moments >= AT_LEAST.moments);
});

test('with the stick let go the team wins the ball back as often as in 0.47.0, and fouls no more', () => {
  const [then, idle] = [first, now].map(({ [HABITS]: rows }) => rows['does nothing']);
  assert.ok(idle['won %'] >= then['won %'], `${idle['won %']} % after ${then['won %']} %`);
  assert.ok(idle['foul %'] <= then['foul %'] + BY_CHANCE_POINTS, `${idle['foul %']} % fouls`);
});

test('a second man wins it back far more often, for who lets go of the stick as well as for who goes for the ball himself', () => {
  const rows = now[HABITS], pairs = [['does nothing', 'calls the second man'], [IN_TIME, IN_TIME_HELPED]];
  for (const [alone, helped] of pairs) assert.ok(rows[helped]['won %'] >= rows[alone]['won %'] + SECOND_MAN_POINTS, `${helped}: ${rows[helped]['won %']} %, alone ${rows[alone]['won %']} %`);
});

test('but he costs something: always called they shoot more often in the time they have the ball, and it pays less than calling him when it matters', () => {
  const { never, always, 'when the ball is near': atTimes } = wholeHalves['whole first halves, the second man called'], gain = row => row['our shots'] - row['their shots'], each = 'their shots for a minute with the ball';
  assert.ok(always.halves >= AT_LEAST.halves);
  assert.ok(always[each] > 2 * never[each], `${never[each]} -> ${always[each]}`);
  assert.ok(gain(atTimes) > gain(always) && gain(atTimes) > gain(never));
  assert.ok(always['fitness of the most tired'] < atTimes['fitness of the most tired'] && atTimes['fitness of the most tired'] < never['fitness of the most tired']);
});

test('a foot put in at the right moment wins the ball as it did in 0.48.0, without a button to hold; at any other it does not', () => {
  const { 'in time': inTime, 'at the wrong time': wrong } = now['one press: tackle'], { 'in time': then } = before['one press: tackle'];
  assert.ok(inTime.tackles >= AT_LEAST.tackles && wrong.tackles >= AT_LEAST.tackles);
  assert.ok(inTime['won cleanly %'] >= Math.max(TACKLE_GOALS.wonInTime, then['won cleanly %'] - BY_CHANCE_POINTS), `${inTime['won cleanly %']} % in time`);
  assert.ok(inTime['foul %'] <= Math.min(TACKLE_GOALS.foulInTime, then['foul %'] + BY_CHANCE_POINTS), `${inTime['foul %']} % fouls in time`);
  assert.ok(wrong['won cleanly %'] <= TACKLE_GOALS.wonAtTheWrongTime, `${wrong['won cleanly %']} % at the wrong time`);
});

test('to go for the ball and wait for the opening is the best a player can do, and nearly without a foul', () => {
  const rows = now[HABITS], { [IN_TIME]: waits, 'runs at the ball and tackles': rushes } = rows, held = before[HABITS]['stands before him and waits for the opening'];
  assert.ok(waits['won %'] >= before[HABITS][IN_TIME]['won %'] - BY_CHANCE_POINTS && waits['foul %'] <= held['foul %'], `${waits['won %']} % won, ${waits['foul %']} % fouls`);
  assert.ok(waits['won %'] >= rushes['won %'] + WAITING_PAYS_POINTS && rushes['foul %'] > TACKLE_GOALS.foulInTime);
  for (const habit of Object.keys(rows)) if (![IN_TIME, IN_TIME_HELPED].includes(habit)) assert.ok(waits['won %'] > rows[habit]['won %'], habit);
});

test('a moment after their pass he has the man in hand who is best for it, whatever the stick does', () => {
  const { all } = now['after their pass, stick pushed'];
  assert.ok(all.passes >= AT_LEAST.passes);
  assert.ok(all['the best man in hand after 0.3 s %'] >= BEST_MAN_GOAL, `${all['the best man in hand after 0.3 s %']} %`);
});

test('a throw-in, a free kick without danger and a goal kick are soon in play, and nobody waits once the taker is there', () => {
  const automatic = restarts['the computer takes them'], byHand = restarts['the player presses at once'];
  for (const [kind, seconds] of Object.entries(IN_PLAY_SECONDS)) {
    assert.ok(automatic[kind].restarts >= AT_LEAST.restarts, kind);
    assert.ok(automatic[kind]['in play s'] < seconds, `${kind}: ${automatic[kind]['in play s']} s`);
    assert.ok(byHand[kind]['in play s'] < seconds, `${kind}, by hand: ${byHand[kind]['in play s']} s`);
    assert.ok(automatic[kind]['idle s'] <= IDLE_SECONDS, `${kind}: idle for ${automatic[kind]['idle s']} s`);
  }
  assert.ok(byHand.throwIn['taker near, in play s'] <= NEAR_THROW_SECONDS, `${byHand.throwIn['taker near, in play s']} s with the thrower near`);
});
