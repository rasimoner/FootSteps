const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAerials, summarizeTaps } = require('../tools/aerial-report/summary.cjs');
const { outcomeOf } = require('../tools/aerial-report/player-taps.cjs');
const { highBallWatcher } = require('../tools/aerial-report/high-balls.cjs');
const { leapWatcher } = require('../tools/aerial-report/leaps.cjs');
const { aerialStrikes } = require('../tools/aerial-report/strikes.cjs');

const highBall = fields => ({ source: 'corner', teamId: 'home', overAHead: false, end: 'head', height: 1.9, byTeamId: 'home', byKeeper: false, inOwnBox: false, inTheirBox: true, ...fields });
const match = fields => ({ highBalls: [], leaps: [], strikes: [], incidents: { duels: 0 }, counts: { goals: 1 }, ...fields });

test('the aerial report tells what met a corner first and how often it went over a head', () => {
  const highBalls = [highBall({}), highBall({ end: 'thigh', height: 0.7, overAHead: true }), highBall({ end: 'hands', byTeamId: 'away', byKeeper: true, inOwnBox: true, inTheirBox: false }), highBall({ end: 'grass' })];
  const { 'what meets a ball in the air first': { corner }, 'the keeper before his goal': { corner: keeper } } = summarizeAerials([match({ highBalls }), match({})]);
  assert.deepEqual([corner['a match'], corner['head %'], corner['thigh %'], corner['hands %'], corner['nobody, on the grass %'], corner['over a head %']], [2, 25, 25, 25, 25, 25]);
  assert.deepEqual(keeper, { 'a match': 2, 'has it first %': 25 });
});

test('the aerial report counts a ball in the box for the defence with and without its keeper', () => {
  const theirs = { byTeamId: 'away', inOwnBox: true, inTheirBox: false }, highBalls = [highBall({}), highBall(theirs), highBall({ ...theirs, byKeeper: true }), highBall({ ...theirs, height: 0.4 }), highBall({ ...theirs, inOwnBox: false })];
  const { 'in the box': { 'who has it first': row } } = summarizeAerials([match({ highBalls })]);
  assert.deepEqual(row, { 'a match': 3, 'the defence %': 66.7, 'the defence without its keeper %': 50 });
});

test('the aerial report tells what became of the headers', () => {
  const contact = fields => ({ type: 'aerialContact', kind: 'header', height: 1.9, ...fields });
  const strikes = aerialStrikes({ events: [contact({ result: 'shot', manner: 'goal' }), { type: 'shot' }, { type: 'goal' }, contact({ result: 'shot', manner: 'down' }), { type: 'shot' }, { type: 'wide' }, contact({ result: 'pass' }), contact({ kind: 'volley', result: 'shot' })] });
  const { 'balls struck out of the air': { headers }, 'what a header is meant for': manners } = summarizeAerials([match({ strikes })]);
  assert.deepEqual([headers['a match'], headers.shots, headers.goals, headers.passes, headers['goal %']], [3, 2, 1, 1, 50]);
  assert.deepEqual(Object.keys(manners), ['down', 'goal']);
});

test('the report of the player counts what he strikes of the crosses that nobody has taken away from him', () => {
  const contact = { type: 'aerialContact', kind: 'header', result: 'shot', fromId: 'h1', timing: 1 }, cross = events => ({ isCorner: true, tapped: true, leaps: [], ...outcomeOf(events, 'h1') });
  const crosses = [cross([contact, { type: 'goal' }]), cross([{ ...contact, fromId: 'a1' }]), cross([{ type: 'offside' }]), cross([{ type: 'keeperClaim' }]), { isCorner: false, tapped: false, leaps: [], by: 'nobody' }];
  const { corners, all } = summarizeTaps(crosses)['one tap on Shoot for a cross'];
  assert.deepEqual([corners.tapped, corners['a whistle or the keeper'], corners['he strikes it %'], corners['goal %']], [4, 2, 50, 100]);
  assert.deepEqual([all.crosses, all['acrobatic %']], [5, 0]);
});

function watchedMatch() {
  const player = (id, x, slot = id) => ({ id, slot, sentOff: false, position: { x, y: 0 } });
  return { teams: [{ id: 'home', direction: 1, players: [player('h1', 0), player('h2', 10), player('h3', 44)] }, { id: 'away', direction: -1, players: [player('a1', 41), player('keeper', 52, 'GK')] }],
    ball: { position: { x: 0, y: 0 }, height: 0, verticalVelocity: 0 }, events: [] };
}

test('a cross is followed over the heads of the first men to the one who heads it', () => {
  const simulation = watchedMatch(), { watch, highBalls } = highBallWatcher();
  simulation.events.push({ type: 'pass', lofted: true, cross: true, fromId: 'h1', teamId: 'home', fromPos: { x: 0, y: 0 }, toPos: { x: 44, y: 0 } });
  Object.assign(simulation.ball, { position: { x: 40, y: 0 }, height: 2.4, verticalVelocity: -2 });
  watch(simulation);
  Object.assign(simulation.ball, { position: { x: 42, y: 0 }, height: 2.2, verticalVelocity: -3 });
  watch(simulation);
  simulation.events.push({ type: 'aerialContact', kind: 'header', fromId: 'h3', fromPos: { x: 44, y: 0 }, height: 2 });
  watch(simulation);
  const [{ source, overAHead, end, byTeamId, inTheirBox }] = highBalls;
  assert.deepEqual({ source, overAHead, end, byTeamId, inTheirBox }, { source: 'cross', overAHead: true, end: 'head', byTeamId: 'home', inTheirBox: true });
});

test('a long ball that nobody gets to comes down on the grass', () => {
  const simulation = watchedMatch(), { watch, highBalls } = highBallWatcher();
  simulation.events.push({ type: 'pass', lofted: true, fromId: 'h1', teamId: 'home', fromPos: { x: 0, y: 0 }, toPos: { x: 30, y: 9 } });
  Object.assign(simulation.ball, { position: { x: 30, y: 9 }, height: 0.3, verticalVelocity: -6 });
  watch(simulation);
  Object.assign(simulation.ball, { height: 0.1, verticalVelocity: 3 });
  watch(simulation);
  assert.deepEqual([highBalls[0].source, highBalls[0].end], ['long pass', 'grass']);
});

/* Men who leave the ground at 1 s to have their heads to the ball at `contactAt`; the match is looked at every tenth of a second until 2 s. */
function watchLeaps(men, events) {
  const players = men.map(({ id, teamId, contactAt = 1.3, ...leap }) => ({ id, teamId, duel: { leap: { takeoffAt: 1, contactAt, lift: 0.4, ...leap } } }));
  const simulation = { teams: ['home', 'away'].map(name => ({ players: players.filter(({ teamId }) => teamId === name) })), events: [], time: 0.9 }, { balls, watch } = leapWatcher();
  for (let step = 9; step <= 20; step++) {
    Object.assign(simulation, { time: step / 10, events: events.filter(({ time }) => time <= step / 10) });
    watch(simulation);
  }
  return balls;
}

test('a ball that two rivals leave the ground for is one ball, and whoever of them heads it has touched it', () => {
  const [ball, ...others] = watchLeaps([{ id: 'h1', teamId: 'home' }, { id: 'a1', teamId: 'away', contactAt: 1.35 }], [{ type: 'aerialContact', time: 1.35, fromId: 'a1' }]);
  assert.deepEqual([ball.men, ball.teams, ball.outcome, others.length], [['h1', 'a1'], ['home', 'away'], 'them', 0]);
});

test('a ball goes by those who are up for it when none of them has touched it, though somebody behind them has', () => {
  const up = [{ id: 'h1', teamId: 'home' }], outcome = events => watchLeaps(up, events)[0].outcome;
  assert.equal(outcome([]), 'nobody');
  assert.equal(outcome([{ type: 'firstTouch', time: 1.4, toId: 'a7' }]), 'nobody');
  assert.equal(outcome([{ type: 'keeperPunch', time: 1.15, fromId: 'keeper' }]), 'before');
  assert.equal(outcome([{ type: 'foul', time: 1.3, fromId: 'a7' }]), 'whistle');
  assert.deepEqual(watchLeaps([{ ...up[0], kind: 'bicycle' }], []), [], 'an acrobatic strike is counted elsewhere');
});

test('the aerial report says how many of the balls that somebody goes up for nobody touches', () => {
  const ball = (teams, outcome) => ({ teams, men: teams, outcome }), both = ['home', 'away'];
  const { 'who leaves the ground for a header': rows } = summarizeAerials([match({ leaps: [ball(both, 'them'), ball(both, 'nobody'), ball(both, 'before'), ball(both, 'whistle'), ball(['home'], 'them')] }), match({})]);
  assert.deepEqual([rows['two rivals'].balls, rows['two rivals']['a match'], rows['two rivals']['nobody touches it %'], rows['one man']['nobody touches it %'], rows.all['nobody touches it']], [4, 2, 25, 0, 1]);
});
