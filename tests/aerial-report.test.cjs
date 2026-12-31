const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAerials, summarizeTaps } = require('../tools/aerial-report/summary.cjs');
const { outcomeOf } = require('../tools/aerial-report/player-taps.cjs');
const { highBallWatcher } = require('../tools/aerial-report/high-balls.cjs');
const { aerialStrikes } = require('../tools/aerial-report/strikes.cjs');

const highBall = fields => ({ source: 'corner', teamId: 'home', overAHead: false, end: 'head', height: 1.9, byTeamId: 'home', byKeeper: false, inOwnBox: false, inTheirBox: true, ...fields });
const match = fields => ({ highBalls: [], strikes: [], incidents: { duels: 0 }, counts: { goals: 1 }, ...fields });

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
  const contact = { type: 'aerialContact', kind: 'header', result: 'shot', fromId: 'h1', timing: 1 }, cross = events => ({ isCorner: true, tapped: true, ...outcomeOf(events, 'h1') });
  const crosses = [cross([contact, { type: 'goal' }]), cross([{ ...contact, fromId: 'a1' }]), cross([{ type: 'offside' }]), cross([{ type: 'keeperClaim' }]), { isCorner: false, tapped: false, by: 'nobody' }];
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
