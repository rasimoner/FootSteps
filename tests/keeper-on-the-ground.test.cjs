const test = require('node:test');
const assert = require('node:assert/strict');
const { facingKeeper, shootTo, playShot } = require('./support/keeper-shots.cjs');
const { strikeFixture } = require('./support/strike.cjs');
const { drawKeeper, keepFrame, largestLeap } = require('./support/drawn-keeper.cjs');

/* What a keeper does while he lies on the grass, and as the ball leaves his hands: in the motor, and as a phone draws him. */
const BOTH = [0, 1], LARGEST_LEAP = 0.1, SITTING = 0.6, IN_HAND = 0.25;

async function play(fixture, { frames, until }) {
  while (!until()) {
    fixture.api.stepSimulation(fixture.simulation, undefined, fixture.control);
    await keepFrame(fixture, frames);
  }
}

/* He dives for one shot and turns it aside, and the ball comes back to the man who shoots again while he still lies there. */
async function secondShot({ side = 0, aside = 0.1, height = 0.2 } = {}) {
  const fixture = facingKeeper({ side }), { simulation, carrier, keeper } = fixture, frames = [], first = shootTo(fixture, { y: 2, height: 0.3 });
  await keepFrame(fixture, frames);
  await play(fixture, { frames, until: () => first.keeper.meeting.landsAt < simulation.time });
  Object.assign(simulation.ball, { ownerId: carrier.id, heldBy: null, shot: null, restart: null, velocity: { x: 0, y: 0 }, height: 0, verticalVelocity: 0, position: { ...carrier.position } });
  const second = shootTo(fixture, { y: keeper.position.y + aside, height, seconds: 0.5 });
  return { ...fixture, frames, first, second };
}

for (const side of BOTH) test(`a shot that finds him lying he takes from there, and then gets up (${side ? 'ours' : 'theirs'})`, async () => {
  const fixture = await secondShot({ side }), { simulation, keeper, frames, second } = fixture, { meeting } = second.keeper;
  await play(fixture, { frames, until: () => simulation.time > (second.keeper.meeting.upAt ?? meeting.time + 1) + 0.2 });
  assert.ok(second.keeper.contact, 'he saves it');
  const pictures = await drawKeeper(frames, keeper.id), whileDown = pictures.filter(({ time }) => time > second.time && time < second.keeper.meeting.time);
  assert.ok(whileDown.every(({ hips }) => hips < SITTING), 'he does not jump up for it');
  assert.ok(largestLeap(pictures) < LARGEST_LEAP, `his hips leap ${(largestLeap(pictures) * 100).toFixed(0)} cm`);
});

test('beaten while he lies there he stays down, and has nothing left to dive for afterwards', async () => {
  const fixture = await secondShot({ aside: 1.4, height: 1.6 }), { api, simulation, keeper, second } = fixture;
  assert.equal(playShot(fixture)?.type, 'goal');
  assert.ok(second.keeper.meeting.upAt > simulation.time);
  while (simulation.match.phase !== 'playing') api.stepSimulation(simulation);
  assert.ok(Number.isFinite(second.keeper.meeting.upAt));
  for (let step = 0; step < 10; step++) { api.stepSimulation(simulation); assert.equal(keeper.keeper.down, undefined); }
});

test('the whistle stops a shot: he comes down at once if he was on his way, and does not go at all if he was not', () => {
  const stopAfter = seconds => {
    const fixture = facingKeeper({ metres: 18 }), { api, simulation, keeper } = fixture, shot = shootTo(fixture, { y: 2.4, height: 0.5, seconds: 0.8 }), begins = simulation.time;
    while (simulation.time < begins + seconds) api.stepSimulation(simulation);
    api.beginSimulationRestart(simulation, { kind: 'freeKick', teamId: fixture.team.id, position: { ...fixture.carrier.position } });
    api.stepSimulation(simulation);
    assert.ok(simulation.ball.restart, 'the ball is dead');
    return { shot, keeper };
  };
  const late = stopAfter(0.6), early = stopAfter(0.1);
  assert.ok(late.keeper.keeper.down && late.shot.keeper.meeting.landsAt);
  assert.equal(early.keeper.keeper.down, undefined);
  assert.equal(early.shot.keeper.meeting, undefined);
});

test('he draws his arm back before he throws, and the ball leaves the hand that throws it', async () => {
  const fixture = facingKeeper(), { simulation, keeper, forward } = fixture, frames = [], shot = shootTo(fixture, { y: 0, height: 0.9, seconds: 0.9 });
  const receiver = simulation.teams.find(({ id }) => id === keeper.teamId).players.find(({ slot }) => slot !== 'GK'), thrown = () => simulation.events.find(({ type }) => type === 'keeperDistribution');
  Object.assign(receiver, { position: { x: keeper.position.x - forward * 14, y: 8 }, target: { x: keeper.position.x - forward * 14, y: 8 } });
  await keepFrame(fixture, frames);
  await play(fixture, { frames, until: () => simulation.ball.heldBy === keeper.id });
  fixture.control = { derby: true, playerId: keeper.id, receiver, request: { kind: 'ground' }, stick: { x: 0, y: 0, strength: 0 } };
  await play(fixture, { frames, until: thrown });
  const { time, kind } = thrown();
  await play(fixture, { frames, until: () => simulation.time > time + 1 });
  assert.equal(kind, 'throw');
  assert.ok(shot.keeper.contact);
  const pictures = await drawKeeper(frames, keeper.id), leaving = pictures.findLast(picture => picture.time < time), drawn = pictures.find(picture => picture.time > time - 0.15);
  assert.ok(leaving.ball.distanceTo(leaving.hands.Right) < IN_HAND, `${leaving.ball.distanceTo(leaving.hands.Right).toFixed(2)} m from his hand`);
  assert.ok(drawn.hands.Right.y > drawn.hips + 0.3, 'his arm is up');
  assert.ok(largestLeap(pictures) < LARGEST_LEAP, `his hips leap ${(largestLeap(pictures) * 100).toFixed(0)} cm`);
});

/* The picture hears of a ball he heads away only once he has done it. He goes up into it nevertheless, and is not up there at once. */
test('a header the picture hears of late does not have him in the air at once', async () => {
  const fixture = facingKeeper(), { simulation, keeper } = fixture, frames = [], headedAt = 0.97;
  await keepFrame(fixture, frames);
  await play(fixture, { frames, until: () => simulation.time > 2 });
  for (const frame of frames) if (frame.physicsTime > headedAt) frame.contacts.push({ type: 'firstTouch', kind: 'head', time: headedAt, toId: keeper.id, height: 1.9 });
  const pictures = await drawKeeper(frames, keeper.id), highest = Math.max(...pictures.map(({ hips }) => hips));
  assert.ok(highest > pictures[0].hips + 0.1, 'he jumps for it');
  assert.ok(largestLeap(pictures) < 0.06, `his hips leap ${largestLeap(pictures).toFixed(3)} m`);
});

/* He has the ball at his feet and a man beside him, shields it and plays it away. The boot that kicks passes below the grass in the
   recorded swing; what bears him is the other one. */
test('he plays the ball away from under pressure without being lifted by the boot that kicks it', async () => {
  const fixture = strikeFixture(), { api, simulation, team, carrier } = fixture, keeper = team.players.find(({ slot }) => slot === 'GK'), rival = simulation.teams[1].players[8], frames = [];
  Object.assign(keeper, { position: { x: -45, y: 0 }, velocity: { x: 0, y: 0 }, heading: 0, target: { x: -45, y: 0 } });
  Object.assign(rival, { position: { x: -45, y: -1.6 }, target: { x: -45, y: -1.6 } });
  carrier.position = { x: 20, y: 10 };
  Object.assign(simulation.ball, { ownerId: keeper.id, position: { x: -44.65, y: 0 } });
  api.invalidateSimulationRuntime(simulation);
  await keepFrame(fixture, frames);
  const passed = () => simulation.events.find(event => event.type === 'pass' && event.fromId === keeper.id);
  await play(fixture, { frames, until: () => passed() || simulation.time > 6 });
  await play(fixture, { frames, until: () => simulation.time > passed().time + 0.4 });
  const pictures = await drawKeeper(frames.filter(({ physicsTime }) => physicsTime > passed().time - 1), keeper.id);
  assert.ok(largestLeap(pictures) < 0.06, `his hips leap ${largestLeap(pictures).toFixed(3)} m`);
});
