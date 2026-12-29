/* The long measurements of the player's own defending and of the restarts in the documents reach the goals set for them, on matches none of
   the numbers was tuned with. The tests of each rule (player-tackle, second-man, player-selection, dead-ball-waiting) ask the same of a few moments
   every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const defence = require('../docs/measurements/player-defence-after.json');
const restarts = require('../docs/measurements/restarts-after.json');

const LAST_TUNED_FIXTURE = 47;
const TACKLE_GOALS = { wonInTime: 65, foulInTime: 10, wonAtTheWrongTime: 25 }, BEST_MAN_GOAL = 85;
const IN_PLAY_SECONDS = { throwIn: 2.5, freeKick: 3, goalKick: 3 }, NEAR_THROW_SECONDS = 1.5, IDLE_SECONDS = 0.3;
const AT_LEAST = { tackles: 100, passes: 100, restarts: 10 };

test('both were measured on matches nothing was tuned with', () => {
  for (const { first } of [defence, restarts]) assert.ok(first > LAST_TUNED_FIXTURE, `from match ${first} on`);
});

test('a foot put in at the right moment from the front wins the ball cleanly; too early, too late, covered or from behind it does not', () => {
  const { 'in time': inTime, 'at the wrong time': wrong } = defence['one press: tackle'];
  assert.ok(inTime.tackles >= AT_LEAST.tackles && wrong.tackles >= AT_LEAST.tackles);
  assert.ok(inTime['won cleanly %'] >= TACKLE_GOALS.wonInTime, `${inTime['won cleanly %']} % in time`);
  assert.ok(inTime['foul %'] < TACKLE_GOALS.foulInTime, `${inTime['foul %']} % fouls in time`);
  assert.ok(wrong['won cleanly %'] <= TACKLE_GOALS.wonAtTheWrongTime, `${wrong['won cleanly %']} % at the wrong time`);
});

test('a moment after their pass he has the man in hand who is best for it, whatever the stick does', () => {
  const { all } = defence['after their pass, stick pushed'];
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
