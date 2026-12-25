const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, manualControl } = require('./support/strike.cjs');
const { filmPlayer, captureFrame } = require('./support/strike-film.cjs');
const { readLegs } = require('./support/support-foot.cjs');

/* A runner's boot keeps the spot of its step while the body goes on over it. It has to stand on the grass there, not
   where the run happened to have it when the step was noticed, and it leaves the grass when the leg is at full
   stretch. */
const STEPS = 40, PICTURES_TO_SETTLE = 3, HIGHEST = 0.025, DEEPEST = -0.004;

async function filmRunner() {
  const fixture = strikeFixture(), { api, simulation, carrier, team } = fixture, runner = team.players.find(player => player.slot !== 'GK' && player.id !== carrier.id);
  const input = manualControl(fixture, { stick: { x: team.direction, y: 0, strength: 1 } }), frames = [captureFrame(simulation)];
  for (let step = 0; step < STEPS; step++) {
    api.stepSimulation(simulation, undefined, input);
    frames.push(captureFrame(simulation));
  }
  const legs = await readLegs(), held = ({ scenePlants }, side) => scenePlants?.[side] && !scenePlants[side].releasing ? scenePlants[side].target.x : null;
  const { pictures } = await filmPlayer(frames, { playerId: runner.id, ...legs, measure: actor => ({ ...legs.measure(actor), held: { Left: held(actor, 'Left'), Right: held(actor, 'Right') } }) });
  return pictures;
}

// The soles of every step, picture by picture, while the boot holds its spot.
function stepsOf(pictures, side) {
  const steps = new Map();
  for (const { held, soles, time } of pictures) if (held[side] !== null) steps.set(held[side], [...steps.get(held[side]) ?? [], { sole: soles[side], time }]);
  return [...steps.values()];
}

test('a runner stands on the grass with every step', async () => {
  const pictures = await filmRunner(), steps = ['Left', 'Right'].flatMap(side => stepsOf(pictures, side));
  assert.ok(steps.length >= 8, 'he makes his steps');
  for (const { sole, time } of steps.flatMap(step => step.slice(PICTURES_TO_SETTLE)))
    assert.ok(sole <= HIGHEST && sole >= DEEPEST, `the sole is ${(sole * 100).toFixed(1)} cm from the grass at ${time.toFixed(2)} s`);
});
