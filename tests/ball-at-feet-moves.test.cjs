const test = require('node:test');
const assert = require('node:assert/strict');
const { ball: { radius } } = require('../src/data/match-sim.json');
const { readLegSurface } = require('../tools/ball-report/leg-surface.cjs');
const { movingReceiver } = require('./reproductions/receiving-turn-fixture.cjs');
const { SRC, locate } = require('./support/game.cjs');
const { skillFixture } = require('./support/ground-skills.cjs');
const { captureFrame, filmPlayer } = require('./support/strike-film.cjs');

/* In a trick and at a first touch the ball goes the way the motor has it, on the grass or through the air: the legs meet
   it from outside there too. */
const SIDES = ['Left', 'Right'], DEEPEST_METRES = 0.02, TRICK_STEPS = 16, RECEIVING_STEPS = 10;
const GROUND = ['stepover', 'elastico', 'cruyff', 'croqueta', 'roulette', 'dragBack'], AIR = ['sombrero', 'rainbow', 'juggle'];

async function assertOffBall({ api, simulation }, playerId, steps) {
  const surfaceOf = await readLegSurface({ SRC, locate }), frames = [captureFrame(simulation)];
  for (let step = 0; step < steps; step++) { api.stepSimulation(simulation); frames.push(captureFrame(simulation)); }
  const { pictures } = await filmPlayer(frames, { playerId, measure: (actor, ball) => ({ gaps: SIDES.map(side => ({ side, gap: surfaceOf(actor, side, ball) - radius })) }) });
  for (const { time, gaps } of pictures) for (const { side, gap } of gaps) assert.ok(gap >= -DEEPEST_METRES, `the ${side} leg is ${(-100 * gap).toFixed(1)} cm in the ball at ${time.toFixed(2)} s`);
}

for (const kind of [...GROUND, ...AIR]) for (const direction of [1, -1]) test(`${kind}, going ${direction > 0 ? 'right' : 'left'}: no leg goes through the ball`, async () => {
  const fixture = skillFixture(direction), { api, simulation, owner, defender } = fixture, begin = AIR.includes(kind) ? api.beginSimulationAirSkill : api.beginSimulationGroundSkill;
  assert.ok(begin(simulation, owner, { kind, defenderId: defender.id }), 'the trick begins');
  await assertOffBall(fixture, owner.id, TRICK_STEPS);
});

for (const side of [1, -1]) test(`a first touch on the turn, side ${side}: no leg goes through the ball`, async () => {
  const fixture = movingReceiver(side);
  await assertOffBall(fixture, fixture.player.id, RECEIVING_STEPS);
});
