const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture } = require('./support/strike.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');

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

test('whatever his place in the team, he runs for it and does not walk there sideways', () => {
  const { api, simulation, taker } = looseBall({ velocity: { x: 0, y: 3 }, rival: { x: 3, y: 0 } });
  taker.role = 'block';
  api.goForBall(simulation, taker);
  for (let step = 0; step < 4; step++) { api.stepSimulation(simulation); assert.notEqual(taker.motionMode, 'watch'); }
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

test('whose foot is already out for a tackle is foreseen to have it when he gets to it before that', () => {
  const { api, simulation, taker } = looseBall({ velocity: { x: 0.5, y: 0 }, rival: { x: 1.3, y: 0 }, run: { x: -4, y: 0 } });
  taker.duel.tackle = { kind: 'standing', contactTick: simulation.tick + 4, aim: { x: 0.4, y: 0.3 } };
  const foreseen = api.foreseeSimulationTaking(simulation), atTheTackle = simulation.time + 0.4;
  assert.equal(foreseen.playerId, taker.id);
  assert.ok(foreseen.time < atTheTackle - 0.1, `he runs into it ${(atTheTackle - foreseen.time).toFixed(2)} s before the tackle`);
});

test('a boot put out for a tackle comes down on the ball, as near to where he aimed as the ball will be', () => {
  const { api, simulation, taker } = looseBall({ velocity: { x: 0, y: -3 }, rival: { x: 0, y: 1 } }), { footRadius } = api.MATCH_SIM_DATA.duels;
  simulation.ball.ownerId = simulation.teams[0].players.at(-1).id;
  const foreseenAt = aim => { taker.duel.tackle = { kind: 'standing', contactTick: simulation.tick + 1, aim }; return api.foreseeSimulationTaking(simulation).position; };
  const near = foreseenAt({ x: 0, y: 0 }), far = foreseenAt({ x: 0, y: 2 });
  assert.ok(near.y < -0.25, `the ball rolls on until then, the boot is drawn to ${near.y.toFixed(2)}`);
  assert.ok(Math.abs(far.y - (2 - footRadius)) < 1e-9, `a ball he misses does not draw his boot to it: ${far.y.toFixed(2)}`);
});

test('the picture still sees the boot come in the very step in which the tackle wins the ball', async () => {
  const { sceneTouchCue } = await bundleModules(['scene-touch-cue.js']), ball = { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, height: 0 };
  const won = { type: 'tackle', kind: 'standing', contact: 'ball', fromId: 'o4', time: 10.1 };
  const cue = contact => sceneTouchCue({ physicsTime: 10, ball }, { physicsTime: 10.1, ball: { ...ball, position: { x: 0.2, y: 0 } }, contacts: [contact] }, 10.05);
  assert.deepEqual([cue(won).playerId, cue(won).time, cue(won).position.x], ['o4', 10.1, 0.2]);
  assert.equal(cue({ ...won, contact: 'none' }), null);
});

test('nobody reaches for the ball through the man who shields it', () => {
  const { api, simulation, taker, carrier } = looseBall();
  carrier.position = { x: 0, y: 0 };
  simulation.ball.position = { x: 0.5, y: 0 };
  taker.position = { x: -0.7, y: 0 };
  assert.equal(api.mayGoForBall(simulation, taker, carrier), false);
  taker.position = { x: 0.5, y: 1.2 };
  assert.equal(api.mayGoForBall(simulation, taker, carrier), false, 'nor when it is close at his feet');
  simulation.ball.position = { x: 0.7, y: 0 };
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

test('a ball that is shielded from him is his only when it is right at his feet', () => {
  const { api } = looseBall(), { strideMetres, feetMetres } = api.BODY_DATA.taking, gap = (strideMetres + feetMetres) / 2;
  const still = { position: { x: gap, y: 0 } }, stands = { position: { x: 0, y: 0 } }, fraction = shielded => api.bootContactFraction(stands, stands.position, { before: still, after: still, shielded });
  assert.equal(fraction(false), 0);
  assert.equal(fraction(true), null);
});

test('the leg that is out for a tackle plays the ball when it gets there, not on the way', () => {
  const contactTick = simulation => simulation.tick + 4, { api, simulation, taker } = looseBall({ ball: { x: 0, y: 0 }, rival: { x: 0.5, y: 0 } });
  taker.duel.tackle = { kind: 'standing', contactTick: contactTick(simulation), aim: { x: 0, y: 0 } };
  taker.duel.state = 'tackling';
  api.stepSimulation(simulation);
  assert.equal(simulation.ball.ownerId, null);
});

test('he does not slow down on his way to a ball that rolls away from him', () => {
  const { api, simulation, taker } = looseBall({ velocity: { x: -3, y: 0 }, rival: { x: 1, y: 0 }, run: { x: -3.5, y: 0 } });
  api.goForBall(simulation, taker);
  api.sendTakerToBall(simulation, null);
  assert.ok(away(taker, { position: taker.target }) > away(taker, simulation.ball) + 0.2, 'he runs through the ball');
});

test('a defender takes the ball off a trick with his boot too', () => {
  const { api, simulation, taker, carrier } = looseBall({ rival: { x: 1, y: 0 } });
  simulation.ball.carry = { playerId: carrier.id, teamId: carrier.teamId, skill: { kind: 'elastico' } };
  assert.equal(api.takesWithBoot(simulation, taker), true);
});
