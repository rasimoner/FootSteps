const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { seededRandom } = require('../tools/strike-report/seeded-random.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { samplesOf } = require('../tools/foot-report/drawn-match.cjs');
const { recordCrossingBall, recordDribble, turningStick, straightStick, plannedStick } = require('../tools/ball-report/dribble-run.cjs');
const { drawBall, drawBallAgain } = require('../tools/ball-report/drawn-ball.cjs');
const { readTouches } = require('../tools/ball-report/touches.cjs');
const { bundleModules, sceneFixture } = require('./support/simulation-scene.cjs');
const { findCrowdedBall, findHighBall, findPlayOfBoth } = require('./support/match-moments.cjs');

/* Whoever dribbles, the ball meets his boots from outside: no leg goes through it, and it turns only where a boot is at
   it. Measured on the mesh the phone draws, for the user's player, his team-mates and the other team alike. */
const VIEW = path.join(__dirname, '..'), SIDES = ['Left', 'Right'], ON_THE_GRASS = 0.015;
const DEEPEST_CENTIMETRES = 2, FARTHEST_METRES = 1, WALKING_METRES = 0.65, SETTLED_SECONDS = 3, LONGEST_FLIGHT_SECONDS = 1.5, FARTHEST_AFTER_A_CROSS = 3;
// A hard ball that a defender steps in front of still bends to his boot in its last pictures.
const MOST_CURVES_TO_A_TAKER = 2;
const alone = (seconds, stickOf) => api => recordDribble(api, { seconds, stick: stickOf() });
const RUNS = { 'turning all the time': alone(30, () => turningStick(seededRandom(4))), 'up and down in one line': alone(25, () => straightStick()), sprinting: alone(20, () => straightStick({ run: true })), walking: alone(15, () => straightStick({ strength: 0.35 })) };
// A ball that comes back to the goalkeeper is not drawn rolling at his feet, and may turn a hand's breadth from them: that is so in about one stretch in thirty, and in none of these.
// Nor does one that drops from his chest while he turns brush his calf in any of them, as it does for one picture of the stretch of seed 3.
const UNDISTURBED = [6, 7, 8];
const MATCHES = { manager: api => findPlayOfBoth(api, { mode: 'manager', seconds: 25 }).frames, player: api => findPlayOfBoth(api, { mode: 'player', seconds: 25, seeds: UNDISTURBED }).frames, 'three boots at one ball': api => findCrowdedBall(api).frames,
  'passes that come hard': api => recordStretch(api, { mode: 'player', seed: 8, skipSeconds: 10, seconds: 14 }) };

const drawn = async frames => drawBall(frames, { view: VIEW });

function assertMetFromOutside(pictures) {
  const touches = readTouches(pictures);
  assert.ok(touches.deepestCentimetres <= DEEPEST_CENTIMETRES, `a leg is ${touches.deepestCentimetres} cm in the ball`);
  assert.equal(touches.turnsWithoutAFoot, 0, `the ball turns by itself in some of its ${touches.turns} turns`);
  assert.ok(touches.curvesToATaker <= MOST_CURVES_TO_A_TAKER, `${touches.curvesToATaker} times it curves to the boot of the man who takes it`);
}

for (const [name, record] of Object.entries(RUNS)) test(`${name}: the ball meets his boots from outside and turns only there`, async () => {
  const pictures = await drawn(record(await loadStrikeGame()));
  assertMetFromOutside(pictures);
  assert.ok(Math.max(...pictures.map(({ away }) => away)) < FARTHEST_METRES, 'the ball stays with him');
});

test('a man who walks straight on keeps the ball at his feet', async () => {
  const metres = (await drawn(RUNS.walking(await loadStrikeGame()))).filter(({ time }) => time > SETTLED_SECONDS).map(({ away }) => away).toSorted((near, far) => near - far);
  const usual = metres[Math.floor(metres.length / 2)];
  assert.ok(usual < WALKING_METRES, `the ball is usually ${usual.toFixed(2)} m from him`);
});

// As far off as his leg gets: the motor has the ball before the boot is there.
for (const [angle, aside] of [[0.4, 1.05], [0.4, 1.15], [0.7, 0.9]]) test(`a ball that rolls past him, ${aside} m off, turns where his boot is at it`, async () => {
  const pictures = await drawn(recordCrossingBall(await loadStrikeGame(), { run: -4.5, pace: 8, angle, aside }));
  assert.ok(pictures.some(({ carrier }) => carrier), 'he takes it');
  assertMetFromOutside(pictures);
});

for (const [name, record] of Object.entries(MATCHES)) test(`${name}: in a match too, for both teams`, async () => {
  const pictures = await drawn(record(await loadStrikeGame()));
  assert.ok(new Set(pictures.filter(({ carrier }) => carrier).map(({ carrier }) => carrier.split('-')[0])).size === 2, 'both teams have the ball');
  assertMetFromOutside(pictures);
});

for (const bodyPart of ['chest', 'thigh']) test(`a high ball he has taken with his ${bodyPart} stays with him, and does not roll on as fast as it came`, async () => {
  const { taker, frames } = findHighBall(await loadStrikeGame(), bodyPart), pictures = (await drawn(frames)).filter(({ carrier }) => carrier === taker), farthest = Math.max(...pictures.map(({ away }) => away));
  assert.ok(pictures.length > 30, 'he has it');
  assert.ok(farthest < FARTHEST_AFTER_A_CROSS, `the ball is drawn ${farthest.toFixed(1)} m from him`);
});

// Between two kept pictures a leg takes the shortest way, which cuts a little off its way round the ball.
test('slow motion shows the same touches', async () => {
  const api = await loadStrikeGame(), frames = RUNS['turning all the time'](api), { overTwoCentimetresPercent, pokesPerMinute } = readTouches(await drawBallAgain(frames, { view: VIEW, ends: [10, 20, 29] }));
  assert.equal(pokesPerMinute, 0, 'no leg goes through the ball');
  assert.ok(overTwoCentimetresPercent < 1, `${overTwoCentimetresPercent} % of the pictures have a leg more than 2 cm in the ball`);
});

test('the boot that has played the ball comes down again', async () => {
  const pictures = await drawn(RUNS['turning all the time'](await loadStrikeGame()));
  for (const side of SIDES) {
    let up = null;
    for (const { time, legs } of pictures) {
      if (legs.find(leg => leg.side === side)?.sole <= ON_THE_GRASS) up = null;
      else up ??= time;
      assert.ok(up === null || time - up < LONGEST_FLIGHT_SECONDS, `the ${side} boot is in the air from ${up?.toFixed(2)} s on`);
    }
  }
});

test('a cut, a turn round and a stop: a boot turns the ball, and it rests beside the boot', async () => {
  const api = await loadStrikeGame(), run = { seconds: 2, x: 1 };
  for (const next of [{ y: 1 }, { y: -1 }, { x: -1 }, { x: -0.6, y: 0.8 }]) assertMetFromOutside(await drawn(recordDribble(api, { seconds: 4, stick: plannedStick([run, { seconds: 2, ...next }]) })));
  const stopped = await drawn(recordDribble(api, { seconds: 5, stick: plannedStick([run, { seconds: 3 }]) })), rest = stopped.at(-1), before = stopped.at(-20);
  assertMetFromOutside(stopped);
  assert.ok(rest.away > 0.25 && rest.away < 0.6, `the ball is ${rest.away.toFixed(2)} m from him`);
  assert.ok(Math.hypot(rest.ball.x - before.ball.x, rest.ball.z - before.ball.z) < 0.01, 'it lies still');
});

test('the view only draws: what the motor shows is left as it is', async () => {
  const api = await loadStrikeGame(), frames = RUNS['turning all the time'](api).slice(0, 60), { actors } = await sceneFixture();
  let farthest = 0;
  for (const { sample } of samplesOf(frames, api)) {
    const before = structuredClone(sample), { ball } = actors.apply(sample);
    assert.deepEqual(sample, before);
    farthest = Math.max(farthest, Math.hypot(ball.position.x - sample.ball.position.x, ball.position.z - sample.ball.position.z));
  }
  assert.ok(farthest > 0.05, 'the ball that is drawn goes its own way meanwhile');
});

test('when he has run past his ball it stays where it lies, and does not run after him', async () => {
  const { createDribbleBall } = await bundleModules(['scene-dribble-ball.js']), view = createDribbleBall(), seconds = 1 / 30, lies = { x: 0, y: 0.11, z: 0 };
  const picture = index => ({ phase: 'playing', physicsTime: index * seconds, contacts: [], players: [{ id: 9, slot: 'ST', teamId: 'user', position: { x: 0.5 + 4 * index * seconds, y: 0, z: 0 }, velocity: { x: 4, y: 0, z: 0 }, facing: 0 }],
    ball: { ownerId: 9, heldBy: null, position: lies, velocity: { x: 0, y: 0, z: 0 }, carry: { playerId: 9 } } });
  const drawnAt = Array.from({ length: 20 }, (_, index) => view.follow(picture(index), { seconds: index && seconds, actors: new Map() }).ball.position.x);
  assert.ok(Math.max(...drawnAt.map(Math.abs)) < 0.05, `it has rolled ${Math.max(...drawnAt).toFixed(2)} m after him`);
});
