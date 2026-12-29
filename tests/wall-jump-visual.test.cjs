const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { freeKick, untilRelease } = require('./support/free-kick.cjs');
const { captureFrame } = require('./support/strike-film.cjs');
const { drawStretch } = require('../tools/foot-report/drawn-match.cjs');
const { wall } = require('../src/data/match-sim-restarts.json');

const VIEW = path.join(__dirname, '..'), JUMP_STEPS = 9, LOWEST_SHARE = 0.6, SOLE_METRES = 0.2, LANDED_SECONDS = 0.05;

test('the men in the wall jump as high as the ball meets them, and come down again', async () => {
  const fixture = freeKick({ x: 27, y: 2 }, 1), { api, simulation } = fixture;
  untilRelease(fixture);
  const frames = [captureFrame(simulation)];
  for (let step = 0; step < JUMP_STEPS; step++) { api.stepSimulation(simulation); frames.push(captureFrame(simulation)); }
  // Whoever the ball comes to lifts a foot to it.
  const men = simulation.teams.flatMap(({ players }) => players).filter(({ id, duel }) => duel.wallJump && id !== simulation.ball.ownerId);
  assert.ok(men.length > 1, 'there is a wall');
  const { pictures } = await drawStretch(frames, { view: VIEW });
  for (const { id, duel: { wallJump: { start } } } of men) {
    const drawn = pictures.map(({ time, players }) => ({ time, lowest: Math.min(...Object.values(players.find(player => player.id === id).boots).map(({ y }) => y)) }));
    const highest = Math.max(...drawn.map(({ lowest }) => lowest)), after = drawn.filter(({ time }) => time > start + wall.jumpSeconds + LANDED_SECONDS);
    assert.ok(highest > wall.jumpHeight * LOWEST_SHARE && highest < wall.jumpHeight + SOLE_METRES, `both boots of ${id} are ${highest.toFixed(2)} m up`);
    assert.ok(after.every(({ lowest }) => lowest < SOLE_METRES), `${id} is back on the grass`);
  }
});
