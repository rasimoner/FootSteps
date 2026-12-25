const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, placeReceiver, manualControl } = require('./support/strike.cjs');
const { filmStrike, bootDistance } = require('./support/strike-film.cjs');
const { readLegs } = require('./support/support-foot.cjs');

const VISIBLE_GAP = 0.25, RADIANS = Math.PI / 180, DOWN_SECONDS = 0.12, NEXT_STEP_SECONDS = 0.2;
// Out of the stride a pass leaves 0.06 s after the button: the boot swings from wherever the run has it.
const DRAWN_BACK = { standing: 0.3, running: 0.1 };

function manualRun(fixture, { action, bearing = 0, held = 0, distance = 12, stick }) {
  const receiver = action === 'pass' ? placeReceiver(fixture, { bearing, distance }) : null, { direction } = fixture.team;
  const command = { action, receiver, request: { action, power: 0.5, x: direction, y: 0 } };
  const idle = manualControl(fixture, { stick }), hold = manualControl(fixture, { preparing: command, stick }), fire = manualControl(fixture, { ...command, stick });
  return [...Array(held).fill(hold), fire, ...Array(9).fill(idle)];
}

const strikeOf = ({ simulation, carrier }, type) => simulation.events.findLast(event => event.type === type && event.fromId === carrier.id);

function assertStruckByBoot(film, event) {
  const picture = film.draw(event.time);
  const gap = bootDistance(picture, event.strike.foot, film.scene);
  assert.ok(gap <= VISIBLE_GAP, `${event.strike.technique} ${event.strike.foot}: the boot is ${gap.toFixed(2)} m from the ball`);
  const spot = { x: event.fromPos.x, z: event.fromPos.y };
  assert.ok(Math.hypot(picture.ball.x - spot.x, picture.ball.z - spot.z) < 0.02, 'the ball is where the motor struck it');
}

function behindBall(picture, event) {
  const x = event.toPos.x - event.fromPos.x, z = event.toPos.y - event.fromPos.y, boot = picture[event.strike.foot];
  return ((picture.ball.x - boot.x) * x + (picture.ball.z - boot.z) * z) / Math.hypot(x, z);
}

for (const side of [0, 1]) for (const speed of [0, 5]) for (const bearing of [0, 60, -60, 110, 180]) {
  test(`team ${side}, speed ${speed}: a pass at ${bearing} degrees is drawn back and struck by the boot`, async () => {
    const heading = side ? Math.PI : 0, fixture = strikeFixture({ side, heading, speed });
    const stick = speed ? { x: Math.cos(heading), y: 0, strength: 1 } : undefined;
    const film = await filmStrike(fixture, manualRun(fixture, { action: 'pass', bearing: bearing * RADIANS, held: 2, stick }));
    const event = strikeOf(fixture, 'pass');
    assertStruckByBoot(film, event);
    const before = film.pictures.filter(picture => picture.time > event.time - 0.3 && picture.time < event.time);
    assert.ok(Math.max(...before.map(picture => behindBall(picture, event))) > DRAWN_BACK[speed ? 'running' : 'standing'], 'the boot goes back first');
  });
}

for (const side of [0, 1]) for (const y of [-9, 0, 9]) test(`team ${side}: a planned shot from ${y} m shows wind-up, contact and follow-through`, async () => {
  const direction = side ? -1 : 1, fixture = strikeFixture({ side, position: { x: 36 * direction, y }, heading: side ? Math.PI : 0 });
  fixture.simulation.ownerDecision.selected = 'shot';
  fixture.simulation.passing.nextEvaluationTick = Infinity;
  const film = await filmStrike(fixture, Array(12).fill(undefined));
  const event = strikeOf(fixture, 'shot');
  assertStruckByBoot(film, event);
  const before = film.pictures.filter(picture => picture.time < event.time - 0.05), after = film.pictures.filter(picture => picture.time > event.time + 0.05 && picture.time < event.time + 0.25);
  assert.ok(Math.max(...before.map(picture => behindBall(picture, event))) > 0.5, 'the leg is drawn back');
  assert.ok(Math.max(...after.map(picture => picture[event.strike.foot].y)) > 0.3, 'the leg swings on');
});

test('the ball never starts before the contact and the root never chases the ball', async () => {
  const fixture = strikeFixture({ speed: 5 }), stick = { x: 1, y: 0, strength: 1 };
  const film = await filmStrike(fixture, manualRun(fixture, { action: 'shot', held: 1, stick }));
  const event = strikeOf(fixture, 'shot');
  for (const [index, picture] of film.pictures.entries()) {
    assert.ok(Math.hypot(picture.root.x - picture.position.x, picture.root.z - picture.position.z) < 1e-9);
    if (!index || picture.time > event.time) continue;
    const moved = picture.ball.distanceTo(film.pictures[index - 1].ball) * 60;
    assert.ok(moved < 9, `the ball already travels at ${moved.toFixed(1)} m/s before the contact`);
  }
});

for (const action of ['shot', 'pass']) test(`a ball knocked away during the wind-up of a ${action} puts the raised boot down at once`, async () => {
  const fixture = strikeFixture({ position: { x: 20, y: 0 } }), { api, simulation } = fixture, held = 4;
  const [hold] = manualRun(fixture, { action, held }), legs = await readLegs();
  const knockedAway = () => { Object.assign(simulation.ball, { ownerId: null, velocity: { x: 4, y: 3 }, lastTouchId: null, controlAfterTick: simulation.tick + 5 }); };
  const film = await filmStrike({ ...fixture, api: { ...api, stepSimulation(...step) { api.stepSimulation(...step); if (simulation.tick === held) knockedAway(); } } },
    Array(held + 4).fill(hold), legs);
  const lostAt = held * 0.1 - 0.1, highest = picture => Math.max(picture.soles.Left, picture.soles.Right);
  assert.ok(highest(film.pictures.findLast(picture => picture.time <= lostAt)) > 0.12, 'the leg was up');
  assert.equal(strikeOf(fixture, action), undefined);
  for (const picture of film.pictures) if (picture.time > lostAt + DOWN_SECONDS && picture.time < lostAt + NEXT_STEP_SECONDS)
    assert.ok(highest(picture) < 0.06, `${(picture.time - lostAt).toFixed(3)} s after the ball had gone a boot is ${highest(picture).toFixed(2)} m up`);
});

test('a wind-up cut short lowers the leg without a snap', async () => {
  const fixture = strikeFixture(), hold = manualRun(fixture, { action: 'shot', held: 4 }).slice(0, 4);
  const film = await filmStrike(fixture, [...hold, ...Array(6).fill(manualControl(fixture, {}))]);
  assert.equal(strikeOf(fixture, 'shot'), undefined);
  for (const [index, picture] of film.pictures.entries()) if (index) for (const side of ['Left', 'Right'])
    assert.ok(picture[side].distanceTo(film.pictures[index - 1][side]) < 0.25, `the ${side} boot snaps at ${picture.time.toFixed(2)}`);
});
