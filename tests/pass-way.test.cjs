const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { labFixture } = require('./support/lab.cjs');

/* A player who weighs up a pass does not fly every ball he thinks of: he goes by lobs worked out beforehand and by one run along the grass
   that stands for all of them. Both have to say what the ball then does. */
const { api } = loadGame({ quiet: true });
const START = { x: 12, y: -4 }, WAY = { x: 0.6, y: 0.8 }, placeOnWay = metres => ({ x: START.x + WAY.x * metres, y: START.y + WAY.y * metres });
const LENGTHS = [6.3, 11, 17.9, 24.5, 33.3, 41.7], apart = (one, other) => Math.hypot(one.x - other.x, one.y - other.y);
const LOBS = [{ name: 'a lofted pass', arrivalHeight: 0, contact: api.strikeContactOn('loft') }, { name: 'a cross', arrivalHeight: 1.5, contact: api.strikeContactOn('cross', {}, 0.83) }];

for (const { name, arrivalHeight, contact } of LOBS) test(`${name} comes down where it was meant to, whatever its length`, () => {
  for (const metres of LENGTHS) {
    const target = placeOnWay(metres), flight = api.simulationPassFlight(START, target, { lofted: true, arrivalHeight, contact });
    const arrived = api.predictSimulationBall(flight, api.lobSeconds(metres) - 1e-6);
    assert.ok(apart(arrived.position, target) < 0.1, `${metres} m: ${apart(arrived.position, target).toFixed(3)} m beside`);
    assert.ok(Math.abs(arrived.height - arrivalHeight) < 0.1, `${metres} m: ${arrived.height.toFixed(3)} m high`);
  }
});

for (const { name, arrivalHeight, contact } of LOBS) test(`${name} that is only thought of goes the way of the one that is struck`, () => {
  for (const metres of LENGTHS) {
    const target = placeOnWay(metres), flight = api.simulationPassFlight(START, target, { lofted: true, arrivalHeight, contact });
    const way = api.knownWay(api.lineBetween(START, target), { arrivalHeight, contact: api.nearestKnownContact(contact) });
    for (let seconds = 0; seconds < way.ballSeconds; seconds += 0.07) {
      const thought = way.placeAfter(seconds), struck = api.predictSimulationBall(flight, seconds);
      assert.ok(apart(thought, struck.position) < 0.2 && Math.abs(thought.height - struck.height) < 0.15, `${metres} m after ${seconds.toFixed(2)} s: ${apart(thought, struck.position).toFixed(3)} m aside`);
    }
  }
});

test('a lob says from when until when it is over all heads', () => {
  const { contact } = LOBS[0], { reachableHeight } = api.MATCH_SIM_DATA.ball;
  for (const metres of LENGTHS.slice(1)) {
    const { ballSeconds, highFrom, highUntil, placeAfter } = api.knownWay(api.lineBetween(START, placeOnWay(metres)), { arrivalHeight: 0, contact });
    assert.ok(highFrom < ballSeconds * 0.4 && highUntil > ballSeconds * 0.6, `${metres} m: high from ${highFrom.toFixed(2)} to ${highUntil.toFixed(2)} of ${ballSeconds.toFixed(2)} s`);
    for (let seconds = highFrom; seconds <= highUntil; seconds += 0.05) assert.ok(placeAfter(seconds).height > reachableHeight);
  }
});

test('a pass along the grass runs as the ball does, sliding first and rolling after', () => {
  for (const above of [api.strikeContactOn('pass').above, 0, 0.02]) for (const pace of [5, 11, 19]) {
    const ball = api.struck({ position: { x: 0, y: 0 }, height: 0 }, { velocity: { x: pace, y: 0 }, verticalVelocity: 0 }, { right: 0, above });
    for (const seconds of [0.05, 0.4, 1.7]) {
      const run = api.runOnGrass({ pace, above }), metres = run.metresAfter(seconds);
      assert.ok(Math.abs(metres - api.predictSimulationBall(ball, seconds).position.x) < 1e-6);
      assert.ok(Math.abs(run.secondsTo(metres) - seconds) < 1e-6);
    }
  }
});

test('a ball that is meant to run so far lies still there and no sooner', () => {
  const contact = api.strikeContactOn('pass'), pace = api.paceToRunOut(14, contact);
  const ball = api.struck({ position: { x: 0, y: 0 }, height: 0 }, { velocity: { x: pace, y: 0 }, verticalVelocity: 0 }, { ...contact, right: 0 });
  assert.ok(Math.abs(api.predictSimulationBall(ball, 12).position.x - 14) < 1e-6);
  assert.equal(api.runOnGrass({ pace, above: contact.above }).secondsTo(14.01), Infinity);
});

// Everybody but these three is out of the way; the opponent stands a step ahead of the ball, so far beside its way.
function passBeside(metresBeside) {
  const { api: lab, simulation } = labFixture({ seed: 5 }), [team, others] = simulation.teams, [opponent, ...rest] = others.players;
  const passer = team.players.find(({ slot }) => slot !== 'GK'), receiver = team.players.find(player => player !== passer && player.slot !== 'GK');
  const stand = (player, position) => Object.assign(player, { position, velocity: { x: 0, y: 0 } });
  rest.forEach((player, index) => stand(player, { x: -40, y: -20 + index * 4 }));
  stand(passer, { x: -0.1, y: 0.45 });
  stand(receiver, { x: 25, y: 0 });
  stand(opponent, { x: 0.9, y: -metresBeside });
  lab.placeSimulationBall(simulation, { teamId: team.id, ownerId: passer.id, position: { x: 0, y: 0 } });
  const request = { fromId: passer.id, toId: receiver.id, target: { x: 25, y: 0 }, lofted: true };
  return [lab.evaluateSimulationPass(simulation, request), lab.evaluateSimulationPassAhead(simulation, request, 0.15)].map(({ safe }) => safe);
}

test('an opponent beside the ball stops a lofted pass before it is over him, one farther off does not', () => {
  assert.deepEqual(passBeside(0.95), [false, false]);
  assert.deepEqual(passBeside(2), [true, true]);
});
