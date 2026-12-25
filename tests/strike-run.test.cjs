const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, placeReceiver, manualControl } = require('./support/strike.cjs');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');

const RUN_SPEED = 6, WOUND_UP_STEPS = 6, KEPT_SHARE = 0.85;
const speedOf = ({ velocity }) => Math.hypot(velocity.x, velocity.y);

function windUp({ speed, action, steps = WOUND_UP_STEPS }) {
  const fixture = strikeFixture({ position: { x: 5, y: 0 }, speed }), { api, simulation, carrier } = fixture;
  const receiver = action === 'pass' ? placeReceiver(fixture, { bearing: 0, distance: 18 }) : null;
  const preparing = action ? { action, receiver, request: { action, power: 0.5, x: 0, y: 0 } } : undefined;
  const speeds = Array.from({ length: steps }, () => { api.stepSimulation(simulation, undefined, manualControl(fixture, { preparing })); return speedOf(carrier); });
  return { speeds, fixture };
}

for (const action of ['shot', 'pass']) {
  test(`a ${action} prepared with the stick let go is struck out of the run he was in`, () => {
    const { speeds, fixture } = windUp({ speed: RUN_SPEED, action });
    assert.ok(Math.min(...speeds) >= RUN_SPEED * KEPT_SHARE, `speeds ${speeds.map(speed => speed.toFixed(1))}`);
    assert.ok(Math.abs(fixture.carrier.position.y) < 0.3, 'he runs on the way he was going');
  });

  test(`a ${action} prepared while standing does not set him running`, () => {
    const { speeds } = windUp({ speed: 0, action });
    assert.ok(Math.max(...speeds) < 0.05, `speeds ${speeds}`);
  });
}

test('without a strike a stick let go still stops him', () => {
  const { speeds } = windUp({ speed: RUN_SPEED, action: null });
  assert.ok(speeds.at(-1) < RUN_SPEED * 0.6, `speeds ${speeds}`);
});

for (const device of ['touch', 'keyboard']) test(`${device}: letting the stick go before the shot button keeps the run up to the contact`, () => {
  const game = careerGame(device), carrier = giveBall(game, { speed: RUN_SPEED, x: 5 }), { simulation } = game, { direction } = simulation.teams[0];
  game.steer(direction);
  game.step(3);
  game.letGoStick(direction);
  game.press('shoot');
  const running = speedOf(carrier);
  let slowest = running;
  while (!simulation.events.some(event => event.strike) && simulation.time < 3) { slowest = Math.min(slowest, speedOf(carrier)); game.step(); }
  assert.ok(simulation.events.some(event => event.strike && event.type === 'shot'));
  assert.ok(slowest >= running * KEPT_SHARE, `ran at ${running.toFixed(1)}, slowed to ${slowest.toFixed(1)}`);
});
