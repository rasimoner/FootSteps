const test = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./support/lab.cjs');
const { strikeFixture, placeReceiver, manualControl, stepUntil, bearingOf } = require('./support/strike.cjs');

const STRIKES = require('../src/data/match-sim-strikes.json'), { maximumHoldSeconds } = STRIKES;
const STEP = 0.1, WIDEST = 60 * Math.PI / 180, FREE = new Set(['inside', 'outside', 'heel']);

function manualPass(fixture, receiver, request = {}) {
  return manualControl(fixture, { action: 'pass', receiver, request: { action: 'pass', power: 0.4, x: 0, y: 0, ...request } });
}

function assertStruckWithinReach(event, heading) {
  const bearing = Math.abs(bearingOf(heading, event.fromPos, event.toPos));
  assert.ok(event.strike, 'the event names the technique the picture draws');
  assert.ok(bearing <= WIDEST + 0.02 || FREE.has(event.strike.technique), `${event.strike.technique} at ${bearing}`);
}

for (const side of [0, 1]) test(`team ${side}: a planned shot winds up, turns to goal and leaves at a known contact`, () => {
  const direction = side ? -1 : 1, away = direction > 0 ? Math.PI : 0;
  const fixture = strikeFixture({ side, position: { x: 38 * direction, y: 4 }, heading: away });
  const { api, simulation, carrier } = fixture;
  simulation.ownerDecision.selected = 'shot';
  simulation.passing.nextEvaluationTick = Infinity;
  api.stepSimulation(simulation);
  const strike = simulation.ball.strike;
  assert.equal(strike.playerId, carrier.id);
  assert.ok(strike.contactAt > simulation.time, 'the contact time is known before the contact');
  assert.equal(simulation.ball.ownerId, carrier.id, 'the ball waits for the foot');
  const { event } = stepUntil(fixture, undefined, { type: 'shot' });
  assertStruckWithinReach(event, carrier.heading);
  assert.equal(simulation.ball.strike, undefined);
});

test('a released pass leaves within a tenth of a second and one short wind-up', () => {
  const fixture = strikeFixture({ speed: 4 });
  const receiver = placeReceiver(fixture, { bearing: 0.2, distance: 12 });
  const pressedAt = fixture.simulation.time;
  const { event } = stepUntil(fixture, manualPass(fixture, receiver), { type: 'pass' });
  assert.ok(event.time - pressedAt <= STEP + 1e-9, `contact after ${event.time - pressedAt}`);
  assert.ok(event.time - event.strike.beganAt >= 0.08, 'even a tap draws the foot back');
});

test('a held button turns the time held into wind-up', () => {
  const fixture = strikeFixture({ speed: 4 });
  const { api, simulation } = fixture;
  const receiver = placeReceiver(fixture, { bearing: 0.2, distance: 12 });
  const preparing = { action: 'pass', receiver, request: { action: 'pass', power: 0.3 } };
  for (let count = 0; count < 3; count++) api.stepSimulation(simulation, undefined, manualControl(fixture, { preparing, stick: { x: 1, y: 0, strength: 1 } }));
  assert.equal(simulation.ball.strike.contactAt, null, 'nothing is committed while the button is down');
  assert.equal(simulation.ball.ownerId, fixture.carrier.id, 'no dribble touch takes the ball off the foot');
  const releasedAt = simulation.time;
  const { event } = stepUntil(fixture, manualPass(fixture, receiver), { type: 'pass' });
  assert.ok(event.time - releasedAt < STEP, 'the foot is already back');
  assert.ok(event.time - event.strike.beganAt > 0.3);
});

test('the moment the strike is decided on is recorded, and the leg that swings then is the leg that strikes', () => {
  for (const degrees of [-100, -60, 20, 60, 100, 180]) {
    const fixture = strikeFixture({ speed: 4 }), { api, simulation, carrier } = fixture;
    const receiver = placeReceiver(fixture, { bearing: degrees * Math.PI / 180, distance: 10 }), command = manualPass(fixture, receiver);
    const preparing = { action: 'pass', receiver, request: command.request };
    for (let step = 0; step < 2; step++) api.stepSimulation(simulation, undefined, manualControl(fixture, { preparing }));
    assert.equal(simulation.ball.strike.committedAt, null, 'the button is still down');
    const releasedAt = simulation.time;
    api.stepSimulation(simulation, undefined, command);
    const decided = simulation.ball.strike && plain(simulation.ball.strike);
    for (let step = 0; step < 8 && simulation.ball.strike; step++) {
      // The receiver runs across: the aim moves, the swing already under way does not change legs.
      receiver.position.y += 1.5;
      api.stepSimulation(simulation, undefined, manualControl(fixture, {}));
    }
    const { strike } = simulation.events.findLast(event => event.type === 'pass' && event.fromId === carrier.id);
    assert.ok(Math.abs(strike.committedAt - releasedAt) < 1e-9);
    if (decided) assert.deepEqual([strike.technique, strike.foot], [decided.technique, decided.foot]);
  }
});

test('letting go keeps the leg already drawn back, unless the other one reaches the ball sooner', () => {
  // The last two aims move to his other side: the turn the drawn leg asks for takes longer than changing legs.
  for (const { held, released, kept } of [{ held: 60, released: 20, kept: true }, { held: -60, released: 0, kept: true }, { held: 40, released: 130, kept: true },
    { held: 60, released: -90, kept: false }, { held: 100, released: -60, kept: false }]) {
    const fixture = strikeFixture({ speed: 4 }), { api, simulation, carrier } = fixture;
    const [first, second] = [held, released].map((degrees, index) => placeReceiver(fixture, { bearing: degrees * Math.PI / 180, distance: 10, index: 5 + index }));
    for (let step = 0; step < 3; step++) api.stepSimulation(simulation, undefined, manualControl(fixture, { preparing: { action: 'pass', receiver: first, request: manualPass(fixture, first).request } }));
    const { foot } = simulation.ball.strike, releasedAt = simulation.time;
    const { event } = stepUntil(fixture, manualPass(fixture, second), { type: 'pass' });
    assert.equal(event.fromId, carrier.id);
    assert.equal(event.strike.foot === foot, kept, `aim ${held} -> ${released}`);
    assert.ok(event.time - releasedAt <= 0.1, `aim ${held} -> ${released}: struck ${(event.time - releasedAt).toFixed(3)} s after letting go`);
  }
});

test('letting go without a strike gives the dribble back', () => {
  const fixture = strikeFixture({ speed: 4 });
  const receiver = placeReceiver(fixture, { bearing: 0, distance: 12 });
  const stick = { x: 1, y: 0, strength: 1 };
  fixture.api.stepSimulation(fixture.simulation, undefined, manualControl(fixture, { stick, preparing: { action: 'pass', receiver, request: { action: 'pass' } } }));
  fixture.api.stepSimulation(fixture.simulation, undefined, manualControl(fixture, { stick }));
  assert.equal(fixture.simulation.ball.strike, undefined);
  assert.equal(fixture.simulation.ball.carry?.playerId, fixture.carrier.id);
});

test('holding the button is not a way to glue the ball to the foot: after the longest wind-up it is struck', () => {
  const fixture = strikeFixture({ speed: 4 }), { simulation, carrier } = fixture;
  const receiver = placeReceiver(fixture, { bearing: 0, distance: 25 });
  const control = manualControl(fixture, { stick: { x: 1, y: 0, strength: 1 }, preparing: { action: 'pass', receiver, request: { action: 'pass' } } });
  for (let count = 0; count < 10; count++) fixture.api.stepSimulation(simulation, undefined, control);
  const pass = simulation.events.find(event => event.type === 'pass' && event.fromId === carrier.id);
  assert.ok(Math.abs(pass.time - pass.strike.beganAt - maximumHoldSeconds - STRIKES.pass.downswingSeconds) < 1e-9, `struck after ${pass.time - pass.strike.beganAt} s`);
});

for (const side of [0, 1]) for (const degrees of [-170, -90, 0, 90, 170]) test(`team ${side}: a manual shot ${degrees} degrees off the body is struck with a technique that reaches it`, () => {
  const direction = side ? -1 : 1, goal = direction > 0 ? 0 : Math.PI;
  const fixture = strikeFixture({ side, position: { x: 36 * direction, y: 0 }, heading: goal - degrees * Math.PI / 180, speed: 2 });
  const control = manualControl(fixture, { action: 'shot', request: { action: 'shot', power: 0.5, x: direction, y: 0 } });
  const { event } = stepUntil(fixture, control, { type: 'shot' });
  assertStruckWithinReach(event, fixture.carrier.heading);
});

test('the ball does not change its pace before the contact', () => {
  const fixture = strikeFixture({ speed: 3 });
  const { api, simulation, carrier } = fixture;
  const receiver = placeReceiver(fixture, { bearing: 1.4, distance: 14 });
  let before = plain(simulation.ball.position);
  const control = manualPass(fixture, receiver);
  for (let count = 0; count < 8; count++) {
    api.stepSimulation(simulation, undefined, count ? manualControl(fixture, {}) : control);
    const event = simulation.events.findLast(item => item.type === 'pass');
    const at = event?.fromPos ?? simulation.ball.position;
    assert.ok(Math.hypot(at.x - before.x, at.y - before.y) <= 0.8, 'the ball rolls with the foot, it never jumps');
    if (event) return assert.ok(Math.hypot(at.x - carrier.position.x, at.y - carrier.position.y) <= 0.9);
    before = plain(simulation.ball.position);
  }
  assert.fail('the pass never left');
});

for (const mode of ['manual', 'planned']) test(`${mode}: losing the ball during the wind-up cancels the strike`, () => {
  const fixture = strikeFixture({ position: { x: 36, y: 0 }, heading: Math.PI });
  const { api, simulation, carrier } = fixture;
  const control = manualControl(fixture, { action: 'shot', request: { action: 'shot', power: 0.5, x: 1, y: 0 } });
  if (mode === 'planned') Object.assign(simulation.ownerDecision, { selected: 'shot' });
  simulation.passing.nextEvaluationTick = Infinity;
  api.stepSimulation(simulation, undefined, mode === 'manual' ? control : undefined);
  assert.ok(simulation.ball.strike);
  const thief = simulation.teams[1].players.at(-1);
  thief.position = { x: carrier.position.x + 0.5, y: carrier.position.y };
  api.acquireSimulationBall(simulation, thief);
  assert.equal(simulation.ball.strike, undefined);
  const cursor = simulation.events.length;
  for (let count = 0; count < 5; count++) api.stepSimulation(simulation, undefined, mode === 'manual' ? manualControl(fixture, {}) : undefined);
  assert.ok(!simulation.events.slice(cursor).some(event => event.type === 'shot' && event.fromId === carrier.id), 'no ghost ball');
});

test('a match saved during the wind-up opens and strikes the same ball', () => {
  const fixture = strikeFixture({ position: { x: 36, y: 0 }, heading: Math.PI });
  const { api, simulation } = fixture;
  api.stepSimulation(simulation, undefined, manualControl(fixture, { action: 'shot', request: { action: 'shot', power: 0.5, x: 1, y: 0 } }));
  assert.ok(simulation.ball.strike.contactAt > simulation.time);
  const restored = api.restoreSimulation(plain(api.snapshotSimulation(simulation)));
  const strike = game => { for (let count = 0; count < 12; count++) api.stepSimulation(game); return plain(game.events.findLast(event => event.type === 'shot')); };
  assert.deepEqual(strike(restored), strike(simulation));
});

test('an uncommitted wind-up is dropped when nobody holds the button any more', () => {
  const fixture = strikeFixture({ speed: 3 });
  const receiver = placeReceiver(fixture, { bearing: 0, distance: 12 });
  fixture.api.stepSimulation(fixture.simulation, undefined, manualControl(fixture, { preparing: { action: 'pass', receiver, request: { action: 'pass' } } }));
  fixture.api.stepSimulation(fixture.simulation);
  assert.notEqual(fixture.simulation.ball.strike?.request?.action, 'pass');
});

test('a shot struck inside a step cannot jump past a defender in its lane', () => {
  const fixture = strikeFixture({ position: { x: 36, y: 0 }, speed: 0 });
  const { simulation, carrier } = fixture;
  const blocker = simulation.teams[1].players[4];
  blocker.position = { x: carrier.position.x + 1.7, y: 0 };
  blocker.target = { ...blocker.position };
  const control = manualControl(fixture, { action: 'shot', request: { action: 'shot', power: 0.5, x: 1, y: 0 } });
  stepUntil(fixture, control, { type: 'shot' });
  const contact = stepUntil(fixture, undefined, { type: 'block', steps: 2 });
  assert.equal(contact?.event.fromId ?? simulation.events.findLast(event => event.type === 'block')?.fromId, blocker.id);
});
