const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadGame } = require('./support/game.cjs');
const { recordSuddenTurns } = require('../tools/turn-report/sudden-turns.cjs');
const { momentsOf } = require('../tools/dribble-report/moments.cjs');
const { turnFrom } = require('../tools/dribble-report/turns.cjs');
const { summarizeTurns } = require('../tools/dribble-report/summary.cjs');

/* A man with the ball who wants to go quite another way plants a foot, brakes, takes the ball the new way and speeds up. How
   fast a footballer really brakes and sets off is in docs/match-sim.md. */
const { api } = loadGame({ quiet: true }), STEP_SECONDS = 0.1, HARDEST_BRAKE = 9, HARDEST_PUSH = 7.5, OLD_SPEED_SHARE = 0.7, SLIDES = 1, LONGEST_SLIDE_SECONDS = 0.2;
const manWith = ({ pace = 75, fitness = 100 } = {}) => ({ attributes: { acceleration: pace, fitness }, limits: { maxSpeed: 8, acceleration: 4 } });
const AWAY = Math.PI, ASIDE = Math.PI / 2, length = ({ x, y }) => Math.hypot(x, y), along = ({ x, y }, way) => x * Math.cos(way) + y * Math.sin(way);

function turn({ speed = 6, way = AWAY, man = manWith() } = {}) {
  const powers = api.turnPowers(man), steps = [{ velocity: { x: speed, y: 0 }, heading: 0 }];
  while (along(steps.at(-1).velocity, way) < speed * OLD_SPEED_SHARE && steps.length < 60) steps.push(api.turnStep(steps.at(-1), { way, pace: speed, powers }, STEP_SECONDS));
  return { steps, seconds: (steps.length - 1) * STEP_SECONDS };
}

test('the faster he comes, the longer he needs to turn round', () => {
  const seconds = [2, 4, 6, 7.5].map(speed => turn({ speed }).seconds);
  assert.deepEqual(seconds.toSorted((left, right) => left - right), seconds);
  assert.ok(seconds.at(-1) > 1.8 * seconds[0], `${seconds.join(' ')} s`);
});

test('an agile man turns sooner than a slow one, and a fresh one sooner than a tired one', () => {
  const [agile, slow, tired] = [{ pace: 95 }, { pace: 40 }, { pace: 95, fitness: 45 }].map(of => turn({ man: manWith(of) }).seconds);
  assert.ok(agile < slow && agile < tired, `${agile} s, a slow one ${slow} s, a tired one ${tired} s`);
});

const gainedAt = (steps, index) => ({ x: (steps[index].velocity.x - steps[index - 1].velocity.x) / STEP_SECONDS, y: (steps[index].velocity.y - steps[index - 1].velocity.y) / STEP_SECONDS });

for (const speed of [3, 5, 7.5]) for (const way of [AWAY, ASIDE, 2.2]) test(`nobody brakes or sets off harder than a footballer can: from ${speed} m/s, ${way.toFixed(1)} rad`, () => {
  const { steps } = turn({ way, speed, man: manWith({ pace: 100 }) }), gains = steps.slice(1).map((_, index) => gainedAt(steps, index + 1));
  const pushes = gains.filter((_, index) => along(steps[index].velocity, way) >= 0).map(gain => along(gain, way));
  assert.ok(Math.max(...gains.map(length)) <= HARDEST_BRAKE, `${Math.max(...gains.map(length)).toFixed(1)} m/s²`);
  assert.ok(Math.max(...pushes) <= HARDEST_PUSH, `he shoots off at ${Math.max(...pushes).toFixed(1)} m/s²`);
});

test('he does not look the new way while he still slides the old one', () => {
  for (const speed of [3, 5, 7.5]) for (const { velocity, heading } of turn({ speed }).steps) if (Math.cos(heading - AWAY) > 0.5) assert.ok(velocity.x < SLIDES, `he slides at ${velocity.x.toFixed(1)} m/s`);
});

test('who stands has to look there before he can push himself off', () => {
  const powers = api.turnPowers(manWith()), stands = { velocity: { x: 0, y: 0 }, heading: 0 }, wanted = { pace: 6, powers };
  const ahead = api.turnStep(stands, { way: 0, ...wanted }, STEP_SECONDS), back = api.turnStep(stands, { way: AWAY, ...wanted }, STEP_SECONDS);
  assert.ok(length(ahead.velocity) > 0.4 && length(back.velocity) < 0.05, `${length(ahead.velocity).toFixed(2)} and ${length(back.velocity).toFixed(2)} m/s`);
});

test('a small change of his way is no sharp turn', () => {
  const runs = { velocity: { x: 6, y: 0 }, heading: 0, powers: api.turnPowers(manWith()) };
  assert.equal(api.turnsSharply(runs, { way: 0.4, pace: 6, turning: false }), false);
  assert.equal(api.turnsSharply(runs, { way: ASIDE, pace: 6, turning: false }), true);
});

// The report's own measure on matches the numbers were not tuned with; four, for in one match it is often the same few men who turn.
const UNSEEN_FIXTURES = [404, 405, 406, 407], VIEW = path.join(__dirname, '..'), TARGETS = { 90: 0.6, 180: 1.1 };
// Out of a full run it takes longer, and how fast they run with the ball is the matches' affair.
const FASTEST_BEFORE = 4.5;

test("the player's man is on his way again soon after a turn, without sliding the old way", () => {
  const runs = UNSEEN_FIXTURES.flatMap(fixture => momentsOf({ fixture, view: VIEW }).holding.flatMap(moment => turnFrom({ api }, moment)));
  for (const [degrees, seconds] of Object.entries(TARGETS)) {
    const turned = runs.filter(({ turn: way, speed }) => Math.abs(way) === Number(degrees) && speed <= FASTEST_BEFORE), { '70% again s': again, 'slides, worst tenth': slides, 'kept 2 s': kept } = summarizeTurns(turned);
    assert.ok(kept > 20, `${kept} turns of ${degrees} degrees`);
    assert.ok(again < seconds, `${degrees} degrees take him ${again} s`);
    assert.ok(slides <= LONGEST_SLIDE_SECONDS, `he slides for ${slides} s`);
  }
});

test('whoever the computer plays turns by the same rule', () => {
  const plants = ({ frames, carrierId }) => frames.some(({ players }) => players.find(({ id }) => id === carrierId).motionMode === 'sharpTurn');
  assert.ok(UNSEEN_FIXTURES.some(fixture => recordSuddenTurns(fixture).some(plants)), 'they plant a foot as well');
});
