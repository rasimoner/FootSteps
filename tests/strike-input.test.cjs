const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame, sourceDefining } = require('./support/game.cjs');

const controlsModule = sourceDefining('bindDerbyControls', { page: 'derbi.html' }).file;

/* The career match with its real buttons bound to a hand-moved clock: `device` presses with a finger or a key. */
function careerGame(device) {
  const { api, run } = loadGame({ quiet: true });
  const { api: buttons, ctx } = loadGame({ page: 'derbi.html', quiet: true, first: [controlsModule] });
  run("S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d')");
  const match = api.M, simulation = match.simulation, listeners = {}, pointers = {}, nodes = {};
  let now = 0;
  ctx.performance = { now: () => now };
  ctx.addEventListener = (type, listener) => { listeners[type] = listener; };
  const element = id => nodes[id] ??= { style: { setProperty() {}, removeProperty() {} }, firstChild: { style: {} }, lastChild: {}, hidden: false,
    classList: { add() {}, remove() {} }, addEventListener(type, listener) { pointers[`${id}:${type}`] = listener; }, setPointerCapture() {} };
  const controls = buttons.bindDerbyControls({ element, compactDefense: true, state: () => api.careerControl(match), enabled: () => true, signal() {} });
  api.setCareerControl(match, true, controls.read);
  const keys = { pass: 'KeyS', through: 'KeyW', shoot: 'KeyD' };
  const touch = (id, type, y = 0) => pointers[`${id}:${type}`]({ type, pointerId: 1, clientX: 0, clientY: y, preventDefault() {} });
  const key = (id, type) => listeners[type]({ type, code: keys[id], repeat: false, preventDefault() {} });
  return { api, simulation, session: api.careerControl(match), read: controls.read, touch,
    press: id => device === 'touch' ? touch(id, 'pointerdown') : key(id, 'keydown'),
    release: id => device === 'touch' ? touch(id, 'pointerup') : key(id, 'keyup'),
    step(count = 1) { for (let index = 0; index < count; index++) { now += 100; api.careerDriver(match)(); } } };
}

function giveBall(game) {
  const { api, simulation, session } = game, [home, away] = simulation.teams, carrier = home.players.at(-1);
  for (const [index, player] of away.players.entries()) player.position = { x: -45, y: -28 + index * 5 };
  Object.assign(carrier, { position: { x: 30 * home.direction, y: 2 }, heading: home.direction > 0 ? 0 : Math.PI, velocity: { x: 0, y: 0 } });
  carrier.target = { ...carrier.position };
  api.placeSimulationBall(simulation, { teamId: home.id, ownerId: carrier.id, position: { x: carrier.position.x + 0.35 * home.direction, y: 2 } });
  Object.assign(session, { selectedId: carrier.id, defending: false, waiting: null });
  return carrier;
}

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
