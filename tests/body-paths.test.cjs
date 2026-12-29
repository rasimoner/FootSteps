const test = require('node:test');
const assert = require('node:assert/strict');
const { createBodyDuel, stand, running, STEP_SECONDS } = require('./support/body-duel.cjs');
const { strikeFixture, manualControl } = require('./support/strike.cjs');

const plain = value => JSON.parse(JSON.stringify(value));

function chase({ shielder, chaser, api, simulation, seconds = 1.5 }) {
  const track = [];
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
    simulation.tick++;
    const aims = api.aimsRoundBodies(simulation, null);
    api.integrateSimPlayer(shielder, null, { aim: aims.get(shielder) });
    api.integrateSimPlayer(chaser, null, { aim: aims.get(chaser) });
    api.separateSimulationBodies(simulation);
    track.push(plain(chaser.position));
  }
  return track;
}

test('an opponent runs round the man who shields the ball, on the side of the ball', () => {
  for (const side of [1, -1]) {
    const { api, simulation, home: [shielder], away: [chaser] } = createBodyDuel();
    stand(shielder, { x: 0, y: 0 });
    shielder.motionMode = 'shield';
    api.placeSimulationBall(simulation, { teamId: shielder.teamId, ownerId: shielder.id, position: { x: 0.35, y: side * 0.2 } });
    running(chaser, { from: { x: -4, y: 0 }, to: { x: 3, y: 0 }, speed: 5 });
    const track = chase({ api, simulation, shielder, chaser });
    const beside = track.reduce((best, place) => Math.abs(place.x) < Math.abs(best.x) ? place : best);
    assert.ok(beside.y * side > 0.4, `he passes ${beside.y.toFixed(2)} m to the side, the ball lies ${side > 0 ? 'left' : 'right'}`);
    assert.ok(track.at(-1).x > 1.5, 'and gets past him');
  }
});

test('team-mates whose ways cross give each other room before they meet', () => {
  const { api, simulation, home: [one, other] } = createBodyDuel();
  running(one, { from: { x: 0, y: 0 }, to: { x: 14, y: 0 }, speed: 5 });
  running(other, { from: { x: 7, y: 0.1 }, to: { x: -7, y: 0.1 }, speed: 5 });
  let nearest = Infinity;
  for (let step = 0; step < 15; step++) {
    simulation.tick++;
    const aims = api.aimsRoundBodies(simulation, null);
    for (const player of [one, other]) api.integrateSimPlayer(player, null, { aim: aims.get(player) });
    nearest = Math.min(nearest, Math.hypot(one.position.x - other.position.x, one.position.y - other.position.y));
  }
  assert.ok(nearest > 0.6, `they pass ${nearest.toFixed(2)} m apart by themselves`);
});

test('nobody but the stick chooses the way of the man it leads', () => {
  const { api, simulation, home: [led], away: [rival] } = createBodyDuel();
  running(led, { from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, speed: 5 });
  stand(rival, { x: 2, y: 0 });
  assert.equal(api.aimsRoundBodies(simulation, { playerId: led.id }).has(led), false);
  assert.equal(api.aimsRoundBodies(simulation, null).has(led), true);
});

function sprintWithStick({ inTheWay, seconds = 3 }) {
  const fixture = strikeFixture({ position: { x: -20, y: 0 } }), { api, simulation, carrier } = fixture;
  if (inTheWay) Object.assign(simulation.teams[1].players[4], { position: { x: -14, y: 0.05 }, target: { x: -14, y: 0.05 }, line: 'midfield', nextDecisionTick: Infinity });
  const input = manualControl(fixture, { stick: { x: 1, y: 0, strength: 1 } });
  Object.assign(fixture.team.players[2], { position: { x: -44.3, y: 30 }, target: { x: -44.3, y: 30 } });
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: fixture.team.players[2].id, position: { x: -44, y: 30 } });
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
    api.stepSimulation(simulation, undefined, input);
    if (inTheWay) simulation.teams[1].players[4].velocity = { x: 0, y: 0 };
  }
  return carrier.position;
}

test('the stick is not held up by a man in the way: he slips past him and is hardly behind', () => {
  const free = sprintWithStick({}), held = sprintWithStick({ inTheWay: true });
  assert.ok(held.x > -10, 'he is past the other one');
  assert.ok(free.x - held.x < 1.6, `he lost ${(free.x - held.x).toFixed(2)} m on the way`);
});
