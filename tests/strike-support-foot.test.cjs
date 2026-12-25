const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, placeReceiver, manualControl } = require('./support/strike.cjs');
const { filmStrike, filmPlayer, captureFrame } = require('./support/strike-film.cjs');
const { loadBootSoles } = require('./support/boot-sole.cjs');
const { support } = require('../src/data/match-sim-strike-view.json');

/* The boot he stands on carries the strike: it is on the grass before the other one meets the ball and stays where it
   is for a moment after it. Measured on the real boot, studs and all. A stud may press into the blades a little. */
const PICTURE_SECONDS = 0.016, HIGHEST = 0.015, DEEPEST = -0.004, FURTHEST_SLIDE = 0.01, RADIANS = Math.PI / 180, STANDING = 0, RUNNING = 5;
const BENT_DEGREES = 25;

// The motor back-heels and shoots with the right foot from here; `drawnWith` hands the picture the same strike with the other one.
const STRIKES = { 'a pass': { action: 'pass', beside: 0.12, foot: 'Right' }, 'a pass with the left foot': { action: 'pass', bearing: 60, foot: 'Left' },
  'a back-heel': { action: 'pass', bearing: -170, technique: 'heel', beside: 0.12, foot: 'Right' }, 'a back-heel with the left foot': { action: 'pass', bearing: 170, technique: 'heel', drawnWith: 'Left' },
  'a shot': { action: 'shot', beside: 0.12, foot: 'Right' }, 'a shot with the left foot': { action: 'shot', drawnWith: 'Left' } };
const PRESSES = { tapped: 0, 'held briefly': 1, 'held to the full wind-up': 3, 'held long': 6 };

function play(fixture, { action, bearing = 0, held = 0, speed }) {
  const receiver = action === 'pass' ? placeReceiver(fixture, { bearing: bearing * RADIANS, distance: 8 }) : null, { direction } = fixture.team;
  const stick = speed ? { x: direction, y: 0, strength: 1 } : undefined, command = { action, receiver, request: { action, power: 0.5, x: direction, y: 0 } };
  const idle = manualControl(fixture, { stick }), hold = manualControl(fixture, { preparing: command, stick }), fire = manualControl(fixture, { ...command, stick });
  return [...Array(4).fill(idle), ...Array(held).fill(hold), fire, ...Array(9).fill(idle)];
}

const strikeOf = ({ simulation, carrier }) => simulation.events.findLast(event => event.strike && event.fromId === carrier.id);
const otherSide = { Left: 'Right', Right: 'Left' };

async function readLegs() {
  const soles = await loadBootSoles();
  return { pictureSeconds: PICTURE_SECONDS, measure: actor => ({ soles: { Left: soles.height(actor, 'Left'), Right: soles.height(actor, 'Right') },
    knees: { Left: kneeBend(actor, 'Left'), Right: kneeBend(actor, 'Right') } }) };
}

const filmSoles = async (fixture, controls, options) => filmStrike(fixture, controls, { ...await readLegs(), ...options });

function kneeBend(actor, side) {
  const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part].getWorldPosition(actor.pos.clone()));
  return knee.clone().sub(hip).angleTo(ankle.sub(knee)) / RADIANS;
}

/* A pass let go of after a wait meets the ball 0.06 s later: the picture that shows it first comes a little too late to
   stand for the whole 0.05 s. A tap on the run can find the foot more than a metre from where it has to be. */
const settledBefore = midStride => (midStride ? support.latestSeconds : support.settledSeconds) - PICTURE_SECONDS;

function assertStandsFirm({ pictures }, { time, strike }, midStride = false) {
  const side = otherSide[strike.foot], standing = pictures.filter(picture => picture.time > time - settledBefore(midStride) && picture.time < time + support.holdSeconds);
  assert.ok(standing.length >= 5, 'the pictures around the contact are there');
  for (const picture of standing) {
    const when = `${(picture.time - time).toFixed(3)} s from the contact`, slide = Math.hypot(picture[side].x - standing[0][side].x, picture[side].z - standing[0][side].z);
    assert.ok(picture.soles[side] <= HIGHEST, `the sole is ${(picture.soles[side] * 100).toFixed(1)} cm off the grass, ${when}`);
    assert.ok(picture.soles[side] >= DEEPEST, `the sole is ${(-picture.soles[side] * 100).toFixed(1)} cm in the grass, ${when}`);
    assert.ok(slide <= FURTHEST_SLIDE, `the boot has slid ${(slide * 100).toFixed(1)} cm, ${when}`);
  }
  const loaded = pictures.find(picture => picture.time >= time);
  assert.ok(loaded.knees[side] >= BENT_DEGREES, `the knee under his weight is bent by ${loaded.knees[side].toFixed(0)} degrees`);
}

for (const [name, strike] of Object.entries(STRIKES)) for (const [press, held] of Object.entries(PRESSES)) for (const speed of [STANDING, RUNNING]) {
  test(`${name}, ${press}, ${speed ? 'running' : 'standing'}: he stands on the other foot`, async () => {
    const fixture = strikeFixture({ speed, beside: strike.beside, position: { x: strike.action === 'shot' ? 30 : 0, y: 0 } });
    const film = await filmSoles(fixture, play(fixture, { ...strike, held, speed }), strike.drawnWith && { arrange: frames => strikeWith(frames, strike.drawnWith) });
    const event = strikeOf(fixture);
    if (strike.drawnWith) event.strike = { ...event.strike, foot: strike.drawnWith };
    else assert.equal(event.strike.foot, strike.foot);
    if (strike.technique && !speed) assert.equal(event.strike.technique, strike.technique);
    assertStandsFirm(film, event, !held && speed === RUNNING);
  });
}

function strikeWith(frames, foot) {
  for (const { ball, contacts } of frames) for (const strike of [ball.strike, ...contacts.map(contact => contact.strike)]) if (strike) strike.foot = foot;
}

for (const size of [0.93, 1.08]) for (const action of ['pass', 'shot']) test(`a ${action} on the run by a man of ${size} times the usual height: he stands on the other foot`, async () => {
  const fixture = strikeFixture({ speed: RUNNING, position: { x: action === 'shot' ? 30 : 0, y: 0 } });
  const film = await filmSoles(fixture, play(fixture, { action, held: 1, speed: RUNNING }), { size });
  assertStandsFirm(film, strikeOf(fixture));
});

for (const side of [0, 1]) for (const speed of [STANDING, RUNNING]) test(`team ${side}: a shot the team plans, ${speed ? 'running' : 'standing'}: he stands on the other foot`, async () => {
  const direction = side ? -1 : 1, fixture = strikeFixture({ side, speed, position: { x: 30 * direction, y: 4 }, heading: side ? Math.PI : 0 });
  fixture.simulation.ownerDecision.selected = 'shot';
  fixture.simulation.passing.nextEvaluationTick = Infinity;
  const film = await filmSoles(fixture, Array(14).fill(undefined));
  assertStandsFirm(film, strikeOf(fixture));
});

const WATCHED_STEPS = 400, STEPS_BEFORE = 6, STEPS_AFTER = 4;

test('every pass and shot both teams play by themselves in the first forty seconds: he stands on the other foot', async () => {
  const { api, simulation } = strikeFixture(), frames = [captureFrame(simulation)], legs = await readLegs();
  while (frames.length <= WATCHED_STEPS) {
    api.stepSimulation(simulation);
    frames.push(captureFrame(simulation));
  }
  const strikes = simulation.events.filter(event => event.strike && event.time < simulation.time - 1);
  assert.equal(new Set(strikes.map(event => event.teamId)).size, 2, 'both teams strike the ball');
  for (const event of strikes) {
    const step = frames.findIndex(frame => frame.physicsTime >= event.time);
    assertStandsFirm(await filmPlayer(frames.slice(Math.max(0, step - STEPS_BEFORE), step + STEPS_AFTER), { playerId: event.fromId, ...legs }), event);
  }
});
