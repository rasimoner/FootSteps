const test = require('node:test');
const assert = require('node:assert/strict');
const { skillFixture } = require('./support/ground-skills.cjs');
const { movingReceiver } = require('./reproductions/receiving-turn-fixture.cjs');
const { passFixture, untilPass } = require('./support/flair-pass.cjs');
const { deadBall } = require('./support/free-kick.cjs');
const { puntFixture, advance } = require('./support/keeper-punt.cjs');
const { manualControl, strikeFixture } = require('./support/strike.cjs');
const { reseed } = require('./support/standing-duel.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');
const { filmPlayer, captureFrame } = require('./support/strike-film.cjs');
const SKILL_DATA = require('../src/data/match-sim-skills.json');
const { readLegs, STANDING_SOLE } = require('./support/support-foot.cjs');

/* Whatever one foot does, the other one stands on the grass meanwhile. `stands` says from when until when, in seconds
   from the moment the move is counted from, and `slide` how far that boot may move over the grass in between. */
const SLIDE = 0.02, STEP_SECONDS = 0.1;

async function assertStands({ frames, playerId }, { side: known, from, stands, slide = SLIDE, unplanned = false }) {
  const { pictures } = await filmPlayer(frames, { playerId, ...await readLegs() }), side = known ?? besidePoke(pictures, from);
  for (const [start, end] of stands) {
    const standing = pictures.filter(({ time }) => time >= from + start && time <= from + end), first = standing[0]?.[side];
    assert.ok(standing.length >= 2, `pictures from ${start} to ${end} s`);
    for (const picture of standing) {
      const sole = picture.soles[side], slid = Math.hypot(picture[side].x - first.x, picture[side].z - first.z), when = `${(picture.time - from).toFixed(2)} s after the start`;
      assert.ok(sole <= STANDING_SOLE.highest && sole >= STANDING_SOLE.deepest, `the sole is ${(sole * 100).toFixed(1)} cm from the grass, ${when}`);
      assert.ok(slid <= slide, `the boot has slid ${(slid * 100).toFixed(1)} cm, ${when}`);
      if (!unplanned) assert.ok(onHisSide(picture, side) > 0, `the legs are crossed, ${when}`);
    }
    if (unplanned) assertPutDownUncrossed(pictures, { side, from, first: standing[0] });
  }
}

// He pokes with the foot that is on the ball's side.
function besidePoke(pictures, from) {
  const { act } = pictures.find(({ time }) => time >= from);
  return act.name === 'standingPokeLeft' ? 'Right' : 'Left';
}

// He may have been standing with his legs crossed, or run over the boot since; but he does not put it down that way.
function assertPutDownUncrossed(pictures, { side, from, first }) {
  const before = pictures.findLast(({ time }) => time < from), stoodThere = before.soles[side] <= STANDING_SOLE.highest && Math.hypot(first[side].x - before[side].x, first[side].z - before[side].z) <= SLIDE;
  assert.ok(stoodThere || onHisSide(first, side) > 0, 'he puts the boot down with his legs crossed');
}

// How far the boot is to its own side of the body.
const onHisSide = ({ heading, root, ...boots }, side) => ((boots[side].x - root.x) * Math.cos(heading) - (boots[side].z - root.z) * Math.sin(heading)) * (side === 'Left' ? 1 : -1);

const otherSide = { Left: 'Right', Right: 'Left' };

function playOn({ api, simulation }, steps) {
  const frames = [captureFrame(simulation)];
  for (let step = 0; step < steps; step++) {
    api.stepSimulation(simulation);
    frames.push(captureFrame(simulation));
  }
  return frames;
}

const SKILLS = { stepover: { stands: [[0.15, 0.5]] }, elastico: { stands: [[0.15, 0.5]] }, cruyff: { stands: [[0.15, 0.5]] }, croqueta: { stands: [[0.2, 0.3]] },
  sombrero: { stands: [[0.15, 0.4]], air: true }, rainbow: { stands: [[0.1, 0.2]], air: true }, juggle: { stands: [[0.15, 0.48]], air: true } };

// The data names the foot that plays a move to his right.
const standingFoot = (kind, side) => ((SKILL_DATA.ground[kind] ?? SKILL_DATA.air[kind]).feet[0] === 'Left') === side > 0 ? 'Right' : 'Left';

for (const [kind, { stands, air }] of Object.entries(SKILLS)) for (const direction of [-1, 1]) test(`${kind}, attacking ${direction}: he stands on the other foot`, async () => {
  const fixture = skillFixture(direction), { api, simulation, owner, defender } = fixture;
  const begin = air ? api.beginSimulationAirSkill : api.beginSimulationGroundSkill;
  assert.equal(begin(simulation, owner, { kind, defenderId: defender.id }), true);
  const { side, startedAt } = simulation.ball.carry.skill;
  await assertStands({ frames: playOn(fixture, 11), playerId: owner.id }, { side: standingFoot(kind, side), from: startedAt, stands });
});

test('a nutmeg with the heel: he stands on the other foot', async () => {
  const fixture = skillFixture(), { api, simulation, owner, defender } = fixture;
  Object.assign(defender, { position: { ...defender.position, y: 0 }, motionMode: 'jockey', heading: Math.PI });
  defender.target = { ...defender.position };
  Object.assign(defender.duel, { state: 'jockey', nextPlanTick: 10 });
  assert.equal(api.beginSimulationGroundSkill(simulation, owner, { kind: 'flairnutmeg', defenderId: defender.id }), true);
  const { side } = simulation.ball.carry.skill, frames = playOn(fixture, 14), touch = frames.map(({ ball }) => ball.carry?.skill).find(skill => skill?.phase === 1).lastTouch;
  await assertStands({ frames, playerId: owner.id }, { side: side < 0 ? 'Right' : 'Left', from: touch, stands: [[-0.05, 0.02]] });
});

test('a turn with the first touch: he stands on the other foot', async () => {
  const fixture = movingReceiver(1), frames = playOn(fixture, 6), touch = fixture.simulation.events.find(event => event.type === 'firstTouch');
  assert.equal(touch.style, 'pirouette');
  const skill = frames.map(({ ball }) => ball.carry?.skill).find(Boolean), { receivingTurnBootSide } = await loadScene();
  await assertStands({ frames, playerId: fixture.player.id }, { side: otherSide[receivingTurnBootSide(skill)], from: touch.time, stands: [[0, 0.04]] });
});

for (const kind of ['backheel', 'rabona']) for (const direction of [-1, 1]) test(`a special pass, ${kind}, attacking ${direction}: he stands on the other foot`, async () => {
  const fixture = passFixture(kind, direction), frames = [captureFrame(fixture.simulation)], step = fixture.api.stepSimulation;
  const recording = { ...fixture, api: { stepSimulation: simulation => { step(simulation); frames.push(captureFrame(simulation)); } } };
  const pass = untilPass(recording), { readyAt } = pass.technique;
  frames.push(...playOn(fixture, 3).slice(1));
  await assertStands({ frames: frames.slice(-16), playerId: fixture.owner.id }, { side: 'Left', from: readyAt, stands: [[0.15, 0.5]] });
});

const AT_GOAL = { action: 'shot', power: 0.6, x: 0, y: 0 };
const KICKS = { 'a free kick at goal the team plans': { kind: 'freeKick', x: 27, y: 2 }, 'a free kick at goal by the player': { kind: 'freeKick', x: 27, y: 2, input: AT_GOAL },
  'a free kick to a team-mate': { kind: 'freeKick', x: -20, y: 3, standing: true }, 'a corner': { kind: 'corner', x: 52, y: 33.5 }, 'a penalty': { kind: 'penalty', x: 41.5, y: 0 } };

for (const [name, { kind, x, y, input, standing }] of Object.entries(KICKS)) for (const direction of [-1, 1]) test(`${name}, attacking ${direction}: he stands on the other foot`, async () => {
  const fixture = deadBall({ kind, position: { x: x * direction, y }, direction }), { api, simulation, owner } = fixture, frames = [captureFrame(simulation)];
  if (input) simulation.ball.restart.input = input;
  while (simulation.ball.restart) {
    api.stepSimulation(simulation);
    frames.push(captureFrame(simulation));
  }
  frames.push(...playOn(fixture, 3).slice(1));
  const kick = simulation.events.findLast(event => event.restartKind === kind && ['shot', 'pass'].includes(event.type));
  assert.equal(kick.fromId, owner.id);
  await assertStands({ frames: frames.slice(-12), playerId: owner.id }, { side: 'Left', from: kick.time, stands: [[standing ? -0.1 : -0.05, 0.06]] });
});

for (const direction of [-1, 1]) for (const manual of [false, true]) test(`a keeper's punt ${manual ? 'by the player' : 'the team plans'}, attacking ${direction}: he stands on the other foot`, async () => {
  const { api, sim, keeper } = puntFixture({ direction, manual }), kickAt = sim.ball.keeperPunt.kickTick * STEP_SECONDS, frames = [captureFrame(sim)];
  while (sim.time < kickAt + 0.7) {
    advance(api, sim);
    frames.push(captureFrame(sim));
  }
  await assertStands({ frames, playerId: keeper.id }, { side: 'Right', from: kickAt, stands: [[-0.1, 0.5]] });
});

const WATCHED_STEPS = 2700, STEPS_AROUND = 6, WATCHED_SEED = 25;

test('every standing tackle both teams make in the first four and a half minutes: he stands on the other foot', async () => {
  const fixture = strikeFixture();
  reseed(fixture.api, fixture.simulation, WATCHED_SEED);
  const frames = playOn(fixture, WATCHED_STEPS);
  // One who has won the ball a moment before his poke is running with it: his legs go on in his stride.
  const hadTheBall = event => frames.findLast(frame => frame.physicsTime < event.time).ball.ownerId === event.fromId;
  const tackles = fixture.simulation.events.filter(event => event.type === 'tackle' && event.kind === 'standing' && !hadTheBall(event));
  assert.equal(new Set(tackles.map(event => event.fromId.split('-')[0])).size, 2, 'both teams tackle');
  for (const event of tackles) {
    const step = frames.findIndex(frame => frame.physicsTime >= event.time);
    // Before it the picture may still have to put down a boot that was in the air; after it he runs on.
    await assertStands({ frames: frames.slice(Math.max(0, step - STEPS_AROUND), step + STEPS_AROUND), playerId: event.fromId }, { from: event.time, stands: [[0, 0.045]], unplanned: true });
  }
});

// A man runs up from the side to somebody whom the player walks on with the ball, and pokes it away from him.
function pokeOnTheRun({ metres, speed }) {
  const fixture = strikeFixture(), { api, simulation, carrier } = fixture, runner = simulation.teams[1].players[6], frames = [captureFrame(simulation)], walksOn = manualControl(fixture, { stick: { x: 1, y: 0, strength: 0.3 } });
  Object.assign(runner, { position: { x: 0.6, y: -metres }, velocity: { x: 0, y: speed }, heading: Math.PI / 2, target: { x: 0.6, y: 0 } });
  let begun = false;
  for (let step = 0; step < 26; step++) {
    api.stepSimulation(simulation, undefined, walksOn);
    const { ball } = simulation, isNear = Math.hypot(runner.position.x - ball.position.x, runner.position.y - ball.position.y) < 1.7;
    if (isNear && !begun) api.beginSimulationTackle(simulation, runner, { victim: carrier, kind: 'standing' });
    begun ||= isNear;
    frames.push(captureFrame(simulation));
  }
  return { frames, runner, poke: simulation.events.find(({ type, contact }) => type === 'tackle' && contact === 'ball') };
}

for (const run of [{ metres: 3, speed: 1.6 }, { metres: 2.8, speed: 3.2 }]) test(`a ball won with a poke from a run of ${run.metres} m at ${run.speed} m/s: he stands on the other foot while his boot gets to it`, async () => {
  const { frames, runner, poke } = pokeOnTheRun(run);
  await assertStands({ frames, playerId: runner.id }, { from: poke.time, stands: [[-0.02, 0.07]], unplanned: true });
});
