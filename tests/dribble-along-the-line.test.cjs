/* The line does not let a man with the ball run out over it: whoever steers him there runs on along it. He looks the way he
   really goes, instead of sliding along the line with his chest to the stand. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');

const HALF_WIDTH = 34, LOOKS_AWAY = 0.35, RUNS = 1.5, SETTLED_STEP = 8;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle)), degrees = Math.PI / 180;

async function runForTheLine(way, { run = false, steps = 40 } = {}) {
  const api = await loadStrikeGame();
  const simulation = api.createSimulation({ ...api.createLabScenario({ seed: 5 }), durationSeconds: 420, workload: true }), [us, them] = simulation.teams, man = us.players.at(-1);
  for (const [side, team] of [us, them].entries()) for (const [index, player] of team.players.entries()) Object.assign(player, { position: { x: (side ? 1 : -1) * 45, y: -30 + index * 4 }, velocity: { x: 0, y: 0 } });
  Object.assign(man, { position: { x: -20, y: 27 }, heading: way, velocity: { x: 4 * Math.cos(way), y: 4 * Math.sin(way) } });
  api.placeSimulationBall(simulation, { teamId: us.id, ownerId: man.id, position: { x: man.position.x + 0.4 * Math.cos(way), y: man.position.y + 0.4 * Math.sin(way) } });
  return Array.from({ length: steps }, () => {
    api.stepSimulation(simulation, undefined, { playerId: man.id, stick: { x: Math.cos(way), y: Math.sin(way), strength: 1 }, run, derby: true, career: true, runner: null });
    return { heading: man.heading, travel: Math.atan2(man.velocity.y, man.velocity.x), speed: Math.hypot(man.velocity.x, man.velocity.y), outward: man.position.y, mode: man.motionMode, isDead: !!simulation.ball.restart };
  });
}

for (const run of [false, true]) test(`${run ? 'in the open run' : 'in the close dribble'} he looks the way he goes along the line`, async () => {
  const steps = (await runForTheLine(55 * degrees, { run })).slice(SETTLED_STEP);
  assert.ok(Math.max(...steps.map(({ outward }) => outward)) > HALF_WIDTH - 2, 'he comes to the line');
  assert.ok(steps.at(-1).speed > RUNS, `he runs on at ${steps.at(-1).speed.toFixed(1)} m/s`);
  const worst = Math.max(...steps.filter(({ speed }) => speed > RUNS).map(({ heading, travel }) => Math.abs(wrap(heading - travel))));
  assert.ok(worst < LOOKS_AWAY, `he looks ${(worst / degrees).toFixed(0)} degrees away from it`);
});

test('the bend of the line is no sharp turn', async () => {
  assert.ok((await runForTheLine(55 * degrees)).every(({ mode }) => mode === 'dribble'));
});

test('straight at the line he brakes and still looks out over it', async () => {
  const last = (await runForTheLine(90 * degrees)).findLast(({ isDead }) => !isDead);
  assert.ok(last.speed < 2 && last.outward <= HALF_WIDTH, `${last.speed.toFixed(1)} m/s, ${last.outward.toFixed(1)} m out`);
  assert.ok(Math.abs(wrap(last.heading - 90 * degrees)) < 0.05);
});
