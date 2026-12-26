const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture } = require('./support/strike.cjs');

const BOOT_REACH_METRES = 0.85;
const away = ({ position }, ball) => Math.hypot(position.x - ball.position.x, position.y - ball.position.y);

// The home team's ball rolls free, and one opponent stands or runs near it.
function looseBall({ ball = { x: 0, y: 0 }, velocity = { x: 0, y: 0 }, rival = { x: 1.6, y: 0 }, run = { x: 0, y: 0 } } = {}) {
  const fixture = strikeFixture({ position: { x: -30, y: 20 } }), { api, simulation } = fixture, taker = simulation.teams[1].players[6];
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: null, position: ball });
  Object.assign(simulation.ball, { ownerId: null, velocity: { ...velocity }, lastTouchTeamId: 'user' });
  Object.assign(taker, { position: { ...rival }, velocity: { ...run }, heading: Math.atan2(-rival.y, -rival.x), target: { ...rival } });
  return { ...fixture, taker };
}

test("the other team's ball is his only once his boot can be on it", () => {
  const { api, simulation, taker } = looseBall({ ball: { x: 0, y: 0 }, velocity: { x: 2, y: 0 } });
  let before = null;
  for (let step = 0; step < 20 && simulation.ball.ownerId == null; step++) { before = away(taker, simulation.ball); api.stepSimulation(simulation); }
  assert.equal(simulation.ball.ownerId, taker.id);
  const touch = simulation.events.findLast(event => event.type === 'firstTouch' && event.toId === taker.id);
  assert.ok(touch, 'he takes it with a touch');
  assert.ok(Math.min(before, away(taker, simulation.ball)) <= BOOT_REACH_METRES, `it was ${before.toFixed(2)} m away from him`);
});

test('whoever is first to it goes for it, and the ball stays free until then', () => {
  const { api, simulation, taker } = looseBall({ rival: { x: 1.4, y: 0 } });
  const free = [];
  for (let step = 0; step < 20 && simulation.ball.ownerId == null; step++) { api.stepSimulation(simulation); if (simulation.ball.ownerId == null) free.push(simulation.ball.teamId); }
  assert.ok(free.length > 0 && free.every(team => team === 'user'), "until the touch it is still his opponents' ball");
  assert.equal(simulation.ball.ownerId, taker.id);
  assert.equal(simulation.ball.taking, undefined);
});

test('the picture is told ahead of time whose boot comes, where and when', () => {
  const { api, simulation, taker } = looseBall({ velocity: { x: 3, y: 0 }, rival: { x: 3, y: 0.2 } }), foreseen = [];
  for (let step = 0; step < 25 && simulation.ball.ownerId == null; step++) {
    const taking = api.foreseeSimulationTaking(simulation);
    if (taking) foreseen.push({ ...taking });
    api.stepSimulation(simulation);
  }
  const touch = simulation.events.findLast(event => event.type === 'firstTouch' && event.toId === taker.id), last = foreseen.at(-1);
  assert.ok(foreseen.length >= 2, `it was known ${foreseen.length} steps ahead`);
  assert.equal(last.playerId, taker.id);
  assert.ok(Math.abs(last.time - touch.time) < 0.1, `foreseen for ${last.time.toFixed(2)}, touched at ${touch.time.toFixed(2)}`);
});

test('nobody reaches for the ball through the man who shields it', () => {
  const { api, simulation, taker, carrier } = looseBall();
  carrier.position = { x: 0, y: 0 };
  simulation.ball.position = { x: 0.5, y: 0 };
  taker.position = { x: -0.7, y: 0 };
  assert.equal(api.mayGoForBall(simulation, taker, carrier), false);
  taker.position = { x: 0.5, y: 1.2 };
  assert.equal(api.mayGoForBall(simulation, taker, carrier), true);
});

test('who has gone for it in vain has to come to it himself', () => {
  const { api, simulation, taker } = looseBall();
  simulation.ball.taking = { playerId: taker.id, untilTick: simulation.tick - 1 };
  assert.equal(api.mayGoForBall(simulation, taker, null), false);
  assert.equal(api.takerOf(simulation), null);
});

test('a pass goes to a team-mate as before', () => {
  const { api, simulation, carrier } = looseBall({ rival: { x: 30, y: -20 } });
  carrier.position = { x: 1.2, y: 0 };
  carrier.target = { ...carrier.position };
  api.stepSimulation(simulation);
  assert.equal(api.takesWithBoot(simulation, carrier), false);
});
