const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');

for (const device of ['touch', 'keyboard']) for (const [button, type] of [['pass', 'pass'], ['through', 'pass'], ['shoot', 'shot']]) {
  test(`${device}: holding ${button} winds up before the release and the release strikes`, () => {
    const game = careerGame(device), carrier = giveBall(game), { simulation } = game;
    game.press(button);
    game.step(2);
    const strike = simulation.ball.strike;
    assert.equal(strike?.playerId, carrier.id);
    assert.equal(strike.action, type);
    assert.equal(strike.contactAt, null);
    assert.ok(!simulation.events.some(event => event.type === type && event.fromId === carrier.id), 'the ball waits for the release');
    const releasedAt = simulation.time;
    game.release(button);
    game.step(3);
    const event = simulation.events.findLast(item => item.type === type && item.fromId === carrier.id);
    assert.ok(event?.strike, 'the held strike reached the ball');
    assert.ok(event.time - releasedAt <= (type === 'pass' ? 0.1 : 0.2) + 1e-9, `contact after ${event.time - releasedAt}`);
    assert.ok(event.strike.beganAt < releasedAt, 'the wind-up began under the button');
  });

  test(`${device}: a tap on ${button} still gets a short wind-up`, () => {
    const game = careerGame(device), carrier = giveBall(game);
    game.press(button);
    game.release(button);
    game.step(3);
    const event = game.simulation.events.findLast(item => item.type === type && item.fromId === carrier.id);
    assert.ok(event.time - event.strike.beganAt >= 0.09);
  });
}

test('a shot pulled down into a feint takes the leg back off the ball', () => {
  const game = careerGame('touch'), carrier = giveBall(game), { simulation } = game;
  game.press('shoot');
  game.step(1);
  assert.equal(simulation.ball.strike.action, 'shot');
  const opponent = simulation.teams[1].players[4];
  opponent.position = { x: carrier.position.x + 2.5 * simulation.teams[0].direction, y: carrier.position.y };
  game.api.stepDerby(game.session, { action: 'skill', kind: 'cruyff', x: 0, y: 0 });
  assert.equal(simulation.ball.strike, undefined);
  assert.ok(!simulation.events.some(event => event.type === 'shot' && event.fromId === carrier.id));
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, carrier.id);
});

test('a strike button pressed in defence prepares nothing', () => {
  const game = careerGame('keyboard');
  giveBall(game);
  game.session.defending = true;
  game.press('shoot');
  assert.equal(game.read().preparing, undefined);
});
