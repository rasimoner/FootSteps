const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture } = require('./support/strike.cjs');
const { filmStrike, filmPlayer, filmReplay, captureFrame } = require('./support/strike-film.cjs');
const { strikeInput, strikeOf, readLegs, assertStandsFirm } = require('./support/support-foot.cjs');

const STANDING = 0, RUNNING = 5;

function stanceOf({ action, held, speed }) {
  if (speed !== RUNNING) return 'settled';
  if (!held) return 'midStride';
  return action === 'pass' ? 'inStride' : 'settled';
}

// The motor back-heels and shoots with the right foot from here; `drawnWith` hands the picture the same strike with the other one.
const STRIKES = { 'a pass': { action: 'pass', beside: 0.12, foot: 'Right' }, 'a pass with the left foot': { action: 'pass', bearing: 60, foot: 'Left' },
  'a back-heel': { action: 'pass', bearing: -170, technique: 'heel', beside: 0.12, foot: 'Right' }, 'a back-heel with the left foot': { action: 'pass', bearing: 170, technique: 'heel', drawnWith: 'Left' },
  'a shot': { action: 'shot', beside: 0.12, foot: 'Right' }, 'a shot with the left foot': { action: 'shot', drawnWith: 'Left' } };
const PRESSES = { tapped: 0, 'held briefly': 1, 'held to the full wind-up': 3, 'held long': 6 };

const filmSoles = async (fixture, controls, options) => filmStrike(fixture, controls, { ...await readLegs(), ...options });

for (const [name, strike] of Object.entries(STRIKES)) for (const [press, held] of Object.entries(PRESSES)) for (const speed of [STANDING, RUNNING]) {
  test(`${name}, ${press}, ${speed ? 'running' : 'standing'}: he stands on the other foot`, async () => {
    const fixture = strikeFixture({ speed, beside: strike.beside, position: { x: strike.action === 'shot' ? 30 : 0, y: 0 } });
    const film = await filmSoles(fixture, strikeInput(fixture, { ...strike, held, speed }), strike.drawnWith && { arrange: frames => strikeWith(frames, strike.drawnWith) });
    const event = strikeOf(fixture);
    if (strike.drawnWith) event.strike = { ...event.strike, foot: strike.drawnWith };
    else assert.equal(event.strike.foot, strike.foot);
    if (strike.technique && !speed) assert.equal(event.strike.technique, strike.technique);
    assertStandsFirm(film, event, { stance: stanceOf({ action: strike.action, held, speed }) });
  });
}

function strikeWith(frames, foot) {
  for (const { ball, contacts } of frames) for (const strike of [ball.strike, ...contacts.map(contact => contact.strike)]) if (strike) strike.foot = foot;
}

for (const size of [0.93, 1.08]) for (const action of ['pass', 'shot']) test(`a ${action} on the run by a man of ${size} times the usual height: he stands on the other foot`, async () => {
  const fixture = strikeFixture({ speed: RUNNING, position: { x: action === 'shot' ? 30 : 0, y: 0 } });
  const film = await filmSoles(fixture, strikeInput(fixture, { action, held: 1, speed: RUNNING }), { size });
  assertStandsFirm(film, strikeOf(fixture), { stance: stanceOf({ action, held: 1, speed: RUNNING }) });
});

for (const side of [0, 1]) for (const speed of [STANDING, RUNNING]) test(`team ${side}: a shot the team plans, ${speed ? 'running' : 'standing'}: he stands on the other foot`, async () => {
  const direction = side ? -1 : 1, fixture = strikeFixture({ side, speed, position: { x: 30 * direction, y: 4 }, heading: side ? Math.PI : 0 });
  fixture.simulation.ownerDecision.selected = 'shot';
  fixture.simulation.passing.nextEvaluationTick = Infinity;
  const film = await filmSoles(fixture, Array(14).fill(undefined));
  assertStandsFirm(film, strikeOf(fixture));
});

const WATCHED_STEPS = 900, STEPS_BEFORE = 10, STEPS_AFTER = 4;

// Every strike both teams play by themselves in the first minute and a half, each with the steps of the match around it.
function plannedStrikes() {
  const { api, simulation } = strikeFixture(), frames = [captureFrame(simulation)];
  while (frames.length <= WATCHED_STEPS) {
    api.stepSimulation(simulation);
    frames.push(captureFrame(simulation));
  }
  const strikes = simulation.events.filter(event => event.strike && event.time < simulation.time - 1);
  assert.equal(new Set(strikes.map(event => event.teamId)).size, 2, 'both teams strike the ball');
  return strikes.map(event => {
    const step = frames.findIndex(frame => frame.physicsTime >= event.time);
    return { event, frames: frames.slice(Math.max(0, step - STEPS_BEFORE), step + STEPS_AFTER) };
  });
}

test('every pass and shot both teams play by themselves: he stands on the other foot', async () => {
  const legs = await readLegs();
  for (const { event, frames } of plannedStrikes()) assertStandsFirm(await filmPlayer(frames, { playerId: event.fromId, ...legs }), event);
});

test('the slow-motion replay of a strike the team planned shows him standing just as firmly', async () => {
  const legs = await readLegs();
  for (const { event, frames } of plannedStrikes()) assertStandsFirm(await filmReplay(frames, { event, ...legs }), event);
});

for (const action of ['pass', 'shot']) for (const held of [1, 3]) test(`the slow-motion replay of a ${action} by the player, held for ${held} steps on the run, shows him standing just as firmly`, async () => {
  const fixture = strikeFixture({ speed: RUNNING, position: { x: action === 'shot' ? 30 : 0, y: 0 } }), frames = [captureFrame(fixture.simulation, fixture.api)];
  for (const control of [...Array(6).fill(undefined), ...strikeInput(fixture, { action, held, speed: RUNNING })]) {
    fixture.api.stepSimulation(fixture.simulation, undefined, control);
    frames.push(captureFrame(fixture.simulation, fixture.api));
  }
  const event = strikeOf(fixture);
  assertStandsFirm(await filmReplay(frames, { event, ...await readLegs() }), event, { stance: stanceOf({ action, held, speed: RUNNING }) });
});
