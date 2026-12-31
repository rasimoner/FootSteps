const test = require('node:test');
const assert = require('node:assert/strict');
const { facingKeeper } = require('./support/keeper-shots.cjs');
const { drawKeeper, keepFrame, largestLeap } = require('./support/drawn-keeper.cjs');

/* A phone shows a keeper who goes up for a cross: he bends, jumps, has the ball over his head at the very moment it is there and comes down again. */
const BOTH = [0, 1], GOAL_LINE = 52.5, CROWD = 3, TOUCHING_METRES = 0.25;
// He pushes himself off and lands: his hips stop within a picture there.
const LEAP_METRES = 0.09;

async function cross({ side, crowd = 0 }) {
  const fixture = facingKeeper({ side, metres: 10, aside: 26, out: 1.5, keeperY: 0.5 }), { api, simulation, carrier, keeper, forward } = fixture, frames = [];
  const target = { x: forward * (GOAL_LINE - 4), y: 0.5 }, others = simulation.teams[side].players.filter(({ id, slot }) => id !== carrier.id && slot !== 'GK');
  others.forEach((player, index) => {
    player.position = index < crowd ? { x: target.x + forward * 0.8 * (index - 1), y: target.y + 1 } : { x: target.x - forward * 40, y: index };
    player.target = { ...player.position };
  });
  await keepFrame(fixture, frames);
  api.releaseSimulationPass(simulation, carrier, { toId: others.at(-1).id, target, lofted: true, cross: true });
  const metBy = () => simulation.events.find(({ type }) => ['keeperClaim', 'keeperPunch'].includes(type));
  for (let step = 0, after = 0; step < 40 && after < 10; step++, after += Number(!!metBy())) {
    if (crowd && !metBy()) others.slice(0, crowd).forEach((player, index) => Object.assign(player, { position: { x: keeper.position.x + forward * 0.8 * (index - 1), y: keeper.position.y + 1 }, velocity: { x: 0, y: 0 } }));
    api.stepSimulation(simulation);
    await keepFrame(fixture, frames);
  }
  return { met: metBy(), pictures: await drawKeeper(frames, keeper.id) };
}

function assertGoesUpForIt({ met, pictures }) {
  assert.ok(met.height > 2.3, `${met.height.toFixed(2)} m high`);
  const pictureAt = time => pictures.findLast(picture => picture.time <= time), stands = pictureAt(met.time - 0.7).hips;
  assert.ok(pictureAt(met.time - 0.1).hips > stands + 0.05, 'he is on his way up before it is there');
  assert.ok(pictureAt(met.time).hips > stands + 0.25, 'and off the grass then');
  assert.ok(largestLeap(pictures) < LEAP_METRES, `his hips leap ${(largestLeap(pictures) * 100).toFixed(1)} cm from one picture to the next`);
  const nearestTo = time => pictures.reduce((best, next) => Math.abs(next.time - time) < Math.abs(best.time - time) ? next : best), { hands, ball } = nearestTo(met.time), nearest = Math.min(hands.Left.distanceTo(ball), hands.Right.distanceTo(ball));
  assert.ok(nearest < TOUCHING_METRES, `his hands are ${nearest.toFixed(2)} m from it`);
}

for (const side of BOTH) test(`he jumps for a cross before it is there and takes it over his head (${side ? 'our' : 'their'} keeper)`, async () => {
  const taken = await cross({ side });
  assert.equal(taken.met.type, 'keeperClaim');
  assertGoesUpForIt(taken);
});

test('he goes up in the same way to hit it away from among the others', async () => {
  const hit = await cross({ side: 0, crowd: CROWD });
  assert.equal(hit.met.type, 'keeperPunch');
  assertGoesUpForIt(hit);
});
