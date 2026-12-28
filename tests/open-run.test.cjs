const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordDribble } = require('../tools/ball-report/dribble-run.cjs');
const { drawBall } = require('../tools/ball-report/drawn-ball.cjs');

/* Whoever keeps the sprint button down knocks the ball on ahead of him and plays it again when he is nearly at it; without
   it the ball stays at his feet. In the motor and in the picture. */
const VIEW = path.join(__dirname, '..'), SECONDS = 9, SETTLED_SECONDS = 3, STEP_SECONDS = 0.1;
const straightOn = run => api => recordDribble(api, { seconds: SECONDS, stick: () => ({ x: 1, y: 0, run }) });
const median = values => values.toSorted((left, right) => left - right)[Math.floor(values.length / 2)];

function readRun(frames) {
  const id = frames.at(-1).ball.ownerId, settled = frames.filter(({ physicsTime }) => physicsTime > SETTLED_SECONDS), manOf = ({ players }) => players.find(player => player.id === id);
  const away = settled.map(frame => Math.hypot(frame.ball.position.x - manOf(frame).position.x, frame.ball.position.y - manOf(frame).position.y));
  return { usual: median(away), farthest: Math.max(...away), touchesPerSecond: new Set(settled.map(({ ball }) => ball.carry?.touchTick)).size / (settled.length * STEP_SECONDS), speed: Math.hypot(manOf(settled.at(-1)).velocity.x, manOf(settled.at(-1)).velocity.y) };
}

test('without the sprint button the ball stays at his feet, with it he knocks it on and is faster', async () => {
  const api = await loadStrikeGame(), close = readRun(straightOn(false)(api)), open = readRun(straightOn(true)(api));
  assert.ok(close.farthest < 0.6, `the close dribble has it up to ${close.farthest.toFixed(2)} m away`);
  assert.ok(close.touchesPerSecond > 2, `he plays it ${close.touchesPerSecond.toFixed(1)} times a second`);
  assert.ok(open.usual > close.usual + 0.25, `in the open run it is ${open.usual.toFixed(2)} m ahead and otherwise ${close.usual.toFixed(2)} m`);
  assert.ok(open.farthest < 1.15, 'it does not run away from him');
  assert.ok(open.touchesPerSecond < 1.5, `he plays it ${open.touchesPerSecond.toFixed(1)} times a second`);
  assert.ok(open.speed > close.speed + 0.5, 'he is faster');
});

test('the picture shows the difference', async () => {
  const api = await loadStrikeGame(), [close, open] = await Promise.all([false, true].map(async run => median((await drawBall(straightOn(run)(api), { view: VIEW })).filter(({ time }) => time > SETTLED_SECONDS).map(({ away }) => away))));
  assert.ok(close < 0.58, `the close dribble is drawn ${close.toFixed(2)} m away`);
  assert.ok(open > close + 0.18, `the open run ${open.toFixed(2)} m`);
});

/* A man runs straight at a defender who comes at him, from the same place at the same pace: the defender puts his foot on a ball
   that has been knocked on more often than on one at the feet. */
function duelsLost(api, { run, seeds = 24 }) {
  return Array.from({ length: seeds }, (_, seed) => runAtDefender(api, { run, seed })).filter(Boolean).length / seeds;
}

function runAtDefender(api, { run, seed }) {
  const simulation = api.createSimulation({ ...api.createLabScenario({ seed: seed + 1 }), durationSeconds: 420, workload: true }), [us, them] = simulation.teams;
  for (const [side, team] of [us, them].entries()) for (const [index, player] of team.players.entries()) Object.assign(player, { position: { x: (side ? 1 : -1) * 48, y: -28 + index * 5 }, velocity: { x: 0, y: 0 } });
  const man = us.players.at(-1), defender = them.players.at(-1 - seed % 8);
  Object.assign(man, { position: { x: -10, y: 0 }, heading: 0, velocity: { x: 5, y: 0 } });
  Object.assign(defender, { position: { x: 0, y: seed % 3 - 1 }, heading: Math.PI, role: 'press' });
  api.placeSimulationBall(simulation, { teamId: us.id, ownerId: man.id, position: { x: -9.6, y: 0 } });
  for (let step = 0; step < 25; step++) {
    api.stepSimulation(simulation, undefined, { playerId: man.id, stick: { x: 1, y: 0, strength: 1 }, run, derby: true, career: true, runner: null });
    if (simulation.ball.ownerId != null && simulation.ball.ownerId !== man.id) return them.players.some(({ id }) => id === simulation.ball.ownerId);
  }
  return false;
}

test('a ball knocked on is easier to win than one at the feet', async () => {
  const api = await loadStrikeGame(), open = duelsLost(api, { run: true }), close = duelsLost(api, { run: false });
  assert.ok(open > close, `he loses ${Math.round(100 * open)} % of the balls he has knocked on and ${Math.round(100 * close)} % of the others`);
});
