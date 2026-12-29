const test = require('node:test');
const assert = require('node:assert/strict');
const { facingKeeper, shootTo, playShot } = require('./support/keeper-shots.cjs');

/* A keeper meets the ball with what gets there: where it passes him says how he goes for it, his hands are there when it is, and after
   a dive he has to get up before he is any use. The same for the keepers of both teams. */
const SHOTS = {
  'low and straight at him': { to: { y: 0 }, technique: 'scoop' },
  'at his chest': { to: { y: 0, height: 1.1 }, technique: 'chest' },
  'over his head': { to: { y: 0, height: 2.1 }, technique: 'overhead' },
  'low beside him': { to: { y: 0.8, height: 0.1 }, technique: 'low' },
  'at his side': { to: { y: 0.8, height: 1 }, technique: 'side' },
  'two metres to his right': { to: { y: 2, height: 0.2 }, technique: 'dive' },
  'two metres to his left': { to: { y: -2, height: 0.9 }, technique: 'dive' },
  'into the corner': { to: { y: 3.2, height: 1 }, technique: 'stretch' },
  'low from close by': { metres: 6, to: { y: 0.7, seconds: 0.25 }, technique: 'foot' },
};
const BOTH = [0, 1], GOAL_LINE = 52.5, STEP_SECONDS = 0.1, WITH_HIS_HANDS_METRES = 0.3;
const struck = ({ to, ...place }) => { const fixture = facingKeeper(place), shot = shootTo(fixture, to); return { ...fixture, shot }; };

for (const side of BOTH) for (const [where, { technique, ...shot }] of Object.entries(SHOTS)) test(`a shot ${where}: ${technique} (${side ? 'our' : 'their'} keeper)`, () => {
  const fixture = struck({ side, ...shot }), save = playShot(fixture), { meeting } = fixture.shot.keeper;
  assert.equal(save?.type, 'save');
  assert.equal(save.technique, technique);
  assert.ok(Math.abs(save.time - meeting.time) < 1e-9, 'the ball is saved at the moment he is there');
  assert.ok(Math.hypot(save.toPos.x - meeting.point.x, save.toPos.y - meeting.point.y) < WITH_HIS_HANDS_METRES, 'and where his hands are');
  assert.ok((meeting.point.x - save.fromPos.x) * fixture.forward < 0, 'which is in front of him');
});

test('one hand or a foot never holds the ball', () => {
  for (const name of ['into the corner', 'low from close by']) for (const side of BOTH) {
    const fixture = struck({ side, ...SHOTS[name] });
    assert.notEqual(playShot(fixture).kind, 'catch');
    assert.notEqual(fixture.simulation.ball.heldBy, fixture.keeper.id);
  }
});

test('a ball he does not hold goes away from the goal, or round it', () => {
  for (const y of [2, -2, 0.8]) {
    const fixture = struck({ to: { y, height: 0.9 } }), save = playShot(fixture), { ball } = fixture.simulation;
    if (save.kind === 'catch') { assert.equal(ball.heldBy, fixture.keeper.id); continue; }
    assert.ok(save.kind === 'tip' || ball.velocity.x * fixture.forward < 0, 'it comes out');
    assert.ok(ball.velocity.y * y > 0, 'to the side it came to');
  }
});

test('what he does is chosen in the same way for a ball as far to his left as to his right', () => {
  const [left, right] = [1.6, -1.6].map(y => struck({ to: { y, height: 0.5 } }).shot.keeper.meeting);
  assert.equal(left.technique, right.technique);
  assert.equal(left.side, -right.side);
  assert.ok(Math.abs(left.lateral - right.lateral) < 1e-9);
});

const reactionTo = (shot, place) => struck({ to: shot, ...place }).shot.keeper.reactionSeconds;

test('he stands between the ball and the goal, a little nearer to the near post, however near the goal line the ball is', () => {
  for (const side of BOTH) for (const [out, aside] of [[20, 0], [16, 12], [6, 14], [3, -10], [2, 18]]) {
    const { api, simulation, keeper, carrier, forward } = facingKeeper({ side, metres: out, aside }), team = simulation.teams.find(({ id }) => id === keeper.teamId);
    const stands = api.simulationKeeperTarget(simulation, team, keeper), goal = { x: forward * 52.5, y: 0 }, way = { x: simulation.ball.position.x - goal.x, y: carrier.position.y };
    const beside = (stands.y * way.x - (stands.x - goal.x) * way.y) * Math.sign(way.x * way.y || 1) / Math.hypot(way.x, way.y);
    assert.ok(beside > -0.35 && beside < 0.6, `${out} m from the line and ${aside} m aside he stands ${beside.toFixed(2)} m beside the way to the goal`);
    assert.ok(Math.abs(stands.x - goal.x) >= 0.45, 'and has room behind him');
  }
});

/* A cross from the wing that comes down in front of the middle of the goal: nobody is near, and the test holds everybody but the keeper where he is. */
for (const side of BOTH) test(`during a cross he goes to where it comes down, not to where it is (${side ? 'our' : 'their'} keeper)`, () => {
  const { api, simulation, keeper, carrier, forward } = facingKeeper({ side, metres: 14, aside: 24, out: 1, keeperY: 2.8 }), { ball } = simulation, seconds = 1.8;
  const from = { ...ball.position }, target = { x: forward * 41.5, y: 0 };
  Object.assign(ball, api.launchToArriveIn({ position: from, height: 0.1 }, { position: target, height: 0 }, { seconds, contact: api.strikeContactOn('cross') }), { ownerId: null, carry: null,
    teamId: carrier.teamId, flight: { eventIndex: 0, teamId: carrier.teamId, fromId: carrier.id, toId: carrier.id, fromPos: from, target, launchTick: simulation.tick, cross: true } });
  const team = simulation.teams.find(({ id }) => id === keeper.teamId);
  assert.ok(Math.abs(api.simulationKeeperTarget(simulation, team, keeper).y) < 0.5, 'he sets off for the middle as soon as it is in the air');
  assert.ok(Math.abs(forward * GOAL_LINE - api.simulationKeeperTarget(simulation, team, keeper).x) > 0.5, 'and before his line');
});

/* He may not leave his line before a penalty is taken, and goes along it: his hands are beside him then more than before him, and a ball that
   he only just gets his fingers to is over the line all the same. */
for (const side of BOTH) test(`at a penalty he goes along his line, and one off his finger tips still goes in (${side ? 'our' : 'their'} keeper)`, () => {
  const fixture = facingKeeper({ side, metres: 11, out: 0 }), { api, simulation, forward } = fixture;
  shootTo(fixture, { y: 2.9, height: 0.6, seconds: 0.5, penalty: true });
  const save = playShot(fixture);
  assert.equal(save?.type, 'save');
  assert.ok(Math.abs(forward * GOAL_LINE - save.toPos.x) < 0.15, `he meets it ${Math.abs(forward * GOAL_LINE - save.toPos.x).toFixed(2)} m before his line`);
  assert.equal(save.kind, 'tip');
  for (let step = 0; step < 10; step++) api.stepSimulation(simulation);
  assert.ok(simulation.events.some(({ type }) => type === 'goal'));
});

test('caught on the move he reacts later, and later still when it goes the other way', () => {
  const [stands, sameWay, wrongFooted] = [{}, { runs: 2 }, { runs: -2 }].map(place => reactionTo({ y: 2 }, place));
  assert.ok(sameWay > stands, `${sameWay} s on the move, ${stands} s standing`);
  assert.ok(wrongFooted > sameWay, `${wrongFooted} s on the wrong foot`);
});

test('a ball that is past him as soon as it is struck has to hit him', () => {
  const [hits, passes] = [1.4, 3.3].map(y => playShot(struck({ metres: 2.8, to: { y, height: 0.6, seconds: 0.12 } })));
  assert.equal(hits?.type, 'save');
  assert.equal(passes?.type, 'goal');
});

test('his arms and legs need time to spread: what they cover from farther off passes him from close by', () => {
  const [close, farther] = [{ metres: 4, y: 2.5, seconds: 0.18 }, { metres: 9, y: 1.6, seconds: 0.45 }].map(({ metres, ...to }) => playShot(struck({ metres, to: { height: 0.9, ...to } })));
  assert.equal(close?.type, 'goal');
  assert.equal(farther?.type, 'save');
  assert.ok(farther.toPos.y - farther.fromPos.y > 1.1, 'as far to his side as the other one');
});

test('nobody leaves his feet for a ball that is there before he has reacted', () => {
  const save = playShot(struck({ metres: 5, to: { y: 1.6, height: 0.9, seconds: 0.25 } }));
  assert.equal(save?.type, 'save');
  assert.equal(save.technique, 'side');
});

test('beaten before he has begun he throws up an arm; one that goes wide he leaves alone', () => {
  const caughtOut = struck({ metres: 6, to: { y: 3, height: 1, seconds: 0.2 } });
  assert.equal(playShot(caughtOut).type, 'goal');
  assert.equal(caughtOut.shot.keeper.meeting.technique, 'flinch');
  assert.equal(struck({ to: { y: 7, height: 1 } }).shot.keeper.meeting.technique, 'leave');
});

test('after a dive he lies where it took him, gets up, and only then goes on', () => {
  const fixture = struck({ to: { y: 2, height: 0.3 } }), { api, simulation, keeper, shot } = fixture;
  playShot(fixture);
  const { meeting } = shot.keeper, from = keeper.position.y;
  assert.equal(keeper.duel.state, 'grounded');
  while (simulation.time < meeting.landsAt) api.stepSimulation(simulation);
  const lies = { ...keeper.position };
  assert.ok(lies.y - from > 0.4, `the dive takes him ${(lies.y - from).toFixed(2)} m`);
  while (simulation.time < meeting.upAt - STEP_SECONDS * 1.5) {
    api.stepSimulation(simulation);
    assert.deepEqual({ ...keeper.position }, lies, 'nobody moves him while he is down');
  }
  for (let step = 0; step < 3; step++) api.stepSimulation(simulation);
  assert.equal(keeper.duel.state, 'idle');
  assert.equal(keeper.keeper.down, undefined);
});

test('beaten by a goal he comes down too, though the match stands still', () => {
  const fixture = struck({ to: { y: 3.5, height: 2.2, seconds: 0.35 } }), { api, simulation, keeper, shot } = fixture;
  assert.equal(playShot(fixture)?.type, 'goal');
  const { landing } = shot.keeper.meeting;
  for (let step = 0; step < 10; step++) api.stepSimulation(simulation);
  assert.ok(Math.hypot(keeper.position.x - landing.x, keeper.position.y - landing.y) < 0.01 || !keeper.keeper.down, 'he does not hang in the air');
});

test('a ball that drops dead beside him on the grass he takes from there', () => {
  const fixture = struck({ to: { y: 2, height: 0.3 } }), { api, simulation, keeper } = fixture;
  playShot(fixture);
  while (keeper.keeper.down.slideTicks) api.stepSimulation(simulation);
  Object.assign(simulation.ball, { position: { x: keeper.position.x - 0.4 * fixture.forward, y: keeper.position.y }, velocity: { x: 0, y: 0 }, height: 0, verticalVelocity: 0, excludedId: null });
  api.stepSimulation(simulation);
  assert.equal(simulation.ball.heldBy, keeper.id);
});

/* What he remembers: the last two corners a man has aimed at. */
function shotAfter(corners, y) {
  const fixture = facingKeeper(), { simulation, carrier } = fixture;
  for (const corner of corners) simulation.events.push({ type: 'shot', fromId: carrier.id, teamId: carrier.teamId, time: 0, tick: 0, keeper: { corner } });
  return shootTo(fixture, { y }).keeper;
}

test('a man who has aimed at one corner twice finds the keeper there sooner, and later in the other one', () => {
  const { corner, reactionSeconds: usual } = shotAfter([], 2), other = corner === 'left' ? 'right' : 'left';
  assert.ok(shotAfter([corner, corner], 2).reactionSeconds < usual);
  assert.ok(shotAfter([other, other], 2).reactionSeconds > usual);
  assert.equal(shotAfter([corner], 2).reactionSeconds, usual, 'once is nothing to go by');
  assert.equal(shotAfter([corner, other], 2).reactionSeconds, usual);
  assert.ok(shotAfter([corner, corner], 0).reactionSeconds > shotAfter([], 0).reactionSeconds, 'down the middle is something else, too');
});
