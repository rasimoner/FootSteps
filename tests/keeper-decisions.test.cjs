const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { facingKeeper, shootTo } = require('./support/keeper-shots.cjs');
const { defendingSide } = require('./support/defending-side.cjs');
const { early } = require('../src/data/match-sim-keeper-decisions.json');

/* What a keeper of a career match makes up his mind about: when he comes out, how he sees a shot, whether he goes for a high ball and what he does with
   the ball in his hands. Both keepers decide by the same rules. */
const BOTH = [0, 1], name = side => side ? 'our keeper' : 'their keeper', GOAL_LINE = 52.5;
const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const outOf = ({ keeper }) => GOAL_LINE - Math.abs(keeper.position.x);

// Before a keeper whose own men are all far up the pitch.
function leftAlone(place) {
  const fixture = facingKeeper(place), { simulation, keeper } = fixture;
  for (const player of simulation.teams.find(({ id }) => id === keeper.teamId).players) if (player !== keeper) { player.position = { x: 0, y: player.position.y }; player.target = { ...player.position }; }
  return fixture;
}

// The same moment with other luck.
function withLuck(fixture, turn) {
  for (let draw = 0; draw < turn; draw++) fixture.api.drawSimulationRandom(fixture.simulation);
  return fixture;
}

function comingAlone({ side, metres, aside = 0, speed = 6 }) {
  const fixture = leftAlone({ side, metres, aside, keeperY: 0 }), { simulation, carrier, forward } = fixture;
  Object.assign(carrier, { velocity: { x: speed * forward, y: 0 }, target: { x: forward * GOAL_LINE, y: aside } });
  Object.assign(simulation.ball, { ownerId: carrier.id });
  return { ...fixture, run(steps) {
    for (let step = 0; step < steps; step++) {
      fixture.api.stepSimulation(simulation);
      Object.assign(carrier, { velocity: { x: speed * forward, y: 0 }, target: { x: forward * GOAL_LINE, y: aside } });
    }
  } };
}

for (const side of BOTH) test(`before a man who comes alone he is out in time, stops there and closes the angle (${name(side)})`, () => {
  const scene = comingAlone({ side, metres: 26, aside: 4 }), { keeper, simulation, forward } = scene;
  scene.run(20);
  assert.ok(outOf(scene) > 4, `${outOf(scene).toFixed(1)} m out`);
  const goal = { x: forward * GOAL_LINE, y: 0 }, way = { x: simulation.ball.position.x - goal.x, y: simulation.ball.position.y };
  const beside = Math.abs((keeper.position.x - goal.x) * way.y - keeper.position.y * way.x) / Math.hypot(way.x, way.y);
  assert.ok(beside < 0.6, `${beside.toFixed(2)} m beside the way to the goal`);
  assert.ok(Math.hypot(keeper.velocity.x, keeper.velocity.y) < 2.5, 'he does not run at him');
});

test('with a defender still between them he stays near his line', () => {
  const fixture = leftAlone({ metres: 22 }), { api, simulation, keeper, forward } = fixture, team = simulation.teams.find(({ id }) => id === keeper.teamId);
  assert.ok(api.placeBeforeLoneAttacker(simulation, team, keeper));
  team.players.find(({ slot }) => slot === 'RCB').position = { x: forward * (GOAL_LINE - 14), y: 0.5 };
  assert.equal(api.placeBeforeLoneAttacker(simulation, team, keeper), null);
});

test('a defender who only runs beside the man with the ball is no help, and the keeper stays out', () => {
  const fixture = leftAlone({ metres: 9 }), { api, simulation, keeper, forward } = fixture, team = simulation.teams.find(({ id }) => id === keeper.teamId), chaser = team.players.find(({ slot }) => slot === 'RCB');
  const isLeftAlone = place => { chaser.position = place; return api.placeBeforeLoneAttacker(simulation, team, keeper) != null; };
  assert.ok(isLeftAlone({ x: forward * (GOAL_LINE - 8.5), y: 1.2 }));
  assert.ok(isLeftAlone({ x: forward * (GOAL_LINE - 6), y: 2.2 }), 'too far aside to stop a shot from there');
  assert.ok(!isLeftAlone({ x: forward * (GOAL_LINE - 6), y: 0.5 }));
});

for (const side of BOTH) test(`he goes along with a man who runs across right before him, and not with one who is farther away (${name(side)})`, () => {
  const placeFor = metres => {
    const { api, simulation, carrier, keeper } = leftAlone({ side, metres, out: 4, keeperY: 0 }), team = simulation.teams.find(({ id }) => id === keeper.teamId);
    Object.assign(carrier, { velocity: { x: 0, y: 5 } });
    return api.placeBeforeLoneAttacker(simulation, team, keeper).y;
  };
  assert.ok(placeFor(8) > 0.6, `${placeFor(8).toFixed(1)} m along with him`);
  assert.ok(Math.abs(placeFor(16)) < 0.1);
});

// A through ball that rolls towards the goal, with an attacker so many metres behind it.
function throughBall({ side, behind }) {
  const fixture = facingKeeper({ side, metres: 24 }), { api, simulation, carrier, keeper, forward } = fixture, team = simulation.teams.find(({ id }) => id === keeper.teamId);
  api.releaseSimulationPass(simulation, carrier, { toId: carrier.id, target: { x: forward * (GOAL_LINE - 10), y: 0 } });
  Object.assign(simulation.ball, { position: { x: forward * (GOAL_LINE - 18), y: 0 }, velocity: { x: forward * 9, y: 0 }, height: 0, verticalVelocity: 0, spin: { x: 0, y: 0, z: 0 } });
  Object.assign(carrier, { position: { x: forward * (GOAL_LINE - 18 - behind), y: 0 }, velocity: { x: 7 * forward, y: 0 }, heading: forward > 0 ? 0 : Math.PI });
  return { target: api.ballToGoFor(simulation, team, keeper), forward };
}

for (const side of BOTH) test(`he goes for a through ball that he gets to first and for no other (${name(side)})`, () => {
  const { target, forward } = throughBall({ side, behind: 14 });
  assert.ok(target && GOAL_LINE - target.x * forward < 16.5, 'and takes it in his box');
  assert.equal(throughBall({ side, behind: 1 }).target, null);
});

function smotherings({ side, away }) {
  const ends = [];
  for (let seed = 1; seed <= 30; seed++) {
    const fixture = withLuck(leftAlone({ side, metres: 6, out: 3.6 }), seed), { api, simulation, carrier, keeper, forward } = fixture;
    Object.assign(simulation.ball, { position: { x: forward * (GOAL_LINE - 6 + away), y: 0.1 } });
    Object.assign(carrier, { position: { x: forward * (GOAL_LINE - 6), y: 0 } });
    api.smotherAtFeet(simulation);
    const thrown = simulation.events.find(({ type }) => type === 'keeperSmother');
    ends.push({ thrown, isDown: api.isKeeperDown(keeper) });
  }
  return ends;
}

for (const side of BOTH) test(`he throws himself at a ball that has got away from the foot, and seldom at one that is close to it (${name(side)})`, () => {
  const count = away => smotherings({ side, away }).filter(({ thrown }) => thrown).length, [open, closed] = [count(1), count(0.3)];
  assert.ok(open > closed * 2 && open > 8, `${open} and ${closed} of 30`);
  assert.ok(smotherings({ side, away: 1 }).every(({ thrown, isDown }) => !!thrown === isDown), 'he is on the ground then');
});

// A man runs so many metres beside him, at the goal or away from it.
function runsPast({ side, aside, speed }) {
  const fixture = leftAlone({ side, metres: 5.5, aside, out: 4, keeperY: 0 }), { api, simulation, carrier, forward } = fixture;
  Object.assign(carrier, { velocity: { x: speed * forward, y: 0 } });
  for (let step = 0; step < 12; step++) api.smotherAtFeet(simulation);
  return simulation.events.find(({ type }) => type === 'keeperSmother')?.keeper.meeting;
}

for (const side of BOTH) test(`he throws himself as far as he can at a ball that is taken past him, but does not go down for one he cannot get (${name(side)})`, () => {
  const far = runsPast({ side, aside: 2.4, speed: 5 });
  assert.ok(far.lateral > 1.7, `${far.lateral.toFixed(1)} m to the side`);
  assert.equal(runsPast({ side, aside: 4.5, speed: 5 }), undefined, 'too far away');
  assert.equal(runsPast({ side, aside: 2.4, speed: -3 }), undefined, 'he does not come past');
});

for (const side of BOTH) test(`on his line he lands on it, not behind it (${name(side)})`, () => {
  const { api, simulation, carrier, keeper, forward } = leftAlone({ side, metres: 1.6, out: 0.4, keeperY: 0 });
  Object.assign(simulation.ball, { position: { x: forward * (GOAL_LINE - 0.1), y: 0.6 } });
  Object.assign(carrier, { velocity: { x: 0, y: 0 } });
  for (let step = 0; step < 60 && !api.isKeeperDown(keeper); step++) api.smotherAtFeet(simulation);
  const { landing } = simulation.events.find(({ type }) => type === 'keeperSmother').keeper.meeting;
  assert.ok(Math.abs(landing.x) <= GOAL_LINE, `${(Math.abs(landing.x) - GOAL_LINE).toFixed(2)} m behind the line`);
});

test('who takes the ball past him in that moment has the goal open', () => {
  const fixture = leftAlone({ metres: 6, out: 3.6 }), { api, simulation, carrier, keeper, forward } = fixture;
  Object.assign(carrier, { position: { x: forward * (GOAL_LINE - 6.6), y: 0 }, velocity: { x: 0, y: 0 } });
  for (let step = 0; step < 60 && !simulation.events.some(({ type }) => type === 'keeperSmother'); step++) { simulation.ball.position = { x: forward * (GOAL_LINE - 5.3), y: 0 }; api.smotherAtFeet(simulation); }
  const smother = simulation.events.find(({ type }) => type === 'keeperSmother');
  assert.ok(smother);
  Object.assign(carrier, { position: { x: forward * (GOAL_LINE - 5.6), y: 3 } });
  simulation.ball.position = { x: forward * (GOAL_LINE - 5), y: 3 };
  simulation.time = smother.keeper.meeting.time;
  api.smotherAtFeet(simulation);
  assert.equal(smother.success, false);
  assert.equal(simulation.ball.heldBy, null);
  assert.ok(api.isKeeperDown(keeper));
});

const seen = (place, change = () => {}) => {
  const fixture = facingKeeper({ metres: 18, ...place });
  change(fixture);
  return shootTo(fixture, { y: 2.5, height: 1, seconds: 0.8 }).keeper;
};

test('men in his way and a ball that bends make him see it later', () => {
  const [open, hidden] = [seen({}), seen({}, ({ simulation, forward }) => { simulation.teams[0].players[5].position = { x: forward * (GOAL_LINE - 10), y: 0.2 }; })];
  assert.equal(open.hidden, 0);
  assert.equal(hidden.hidden, 1);
  assert.ok(hidden.reactionSeconds - open.reactionSeconds > 0.05);
  const fixture = facingKeeper({ metres: 18 }), { api, simulation, keeper } = fixture;
  shootTo(fixture, { y: 2.5, seconds: 0.8 });
  const { velocity, position } = simulation.ball, line = { position: { x: Math.sign(velocity.x) * GOAL_LINE, y: position.y + velocity.y * 0.8 } };
  assert.ok(api.readShot(simulation, keeper, { position: { ...line.position, y: line.position.y + 2 } }).bent > 1.9);
});

for (const side of BOTH) test(`a shot from far out is read later than one from the edge of the box (${name(side)})`, () => {
  const [near, far, farther] = [16, 20, 30].map(metres => seen({ side, metres }).reactionSeconds);
  assert.ok(far - near > 0.05, `${(far - near).toFixed(2)} s later`);
  assert.ok(farther - near < 0.15, 'but never very late');
});

// How often a keeper so calm goes before he has seen it, and how often to the wrong side.
function earlyDives({ composure, penalty = false }) {
  const kinds = [];
  for (let seed = 1; seed <= 80; seed++) {
    const fixture = withLuck(facingKeeper({ metres: 8 }), seed);
    fixture.keeper.attributes.composure = composure;
    kinds.push(shootTo(fixture, { y: 2.6, height: 0.5, seconds: 0.4, penalty }).keeper.early);
  }
  return kinds.filter(Boolean);
}

test('from near a nervous keeper often goes too early and a calm one seldom; to a penalty he goes as he always did', () => {
  const nervous = earlyDives({ composure: 25 }), calm = earlyDives({ composure: 95 });
  assert.ok(nervous.length > calm.length * 1.8, `${nervous.length} and ${calm.length} of 80`);
  assert.ok(nervous.includes('right') && nervous.includes('wrong'));
  assert.equal(earlyDives({ composure: 25, penalty: true }).length, 0);
});

test('who lies in the wrong corner saves nothing but what hits his legs', () => {
  const fixture = facingKeeper({ metres: 8 }), { api, simulation, keeper } = fixture, shot = shootTo(fixture, { y: 1.4, height: 0.5, seconds: 0.4 });
  const at = { touching: { ...simulation.ball, position: { x: keeper.position.x, y: 1.4 }, height: 0.5 }, time: simulation.time + 0.6, position: keeper.position };
  shot.keeper.early = 'right';
  assert.ok(api.keeperReachDifficulty(simulation, keeper, at).difficulty < 1);
  shot.keeper.early = 'wrong';
  assert.ok(api.keeperReachDifficulty(simulation, keeper, at).difficulty > 1);
  assert.ok(api.keeperReachDifficulty(simulation, keeper, { ...at, touching: { ...at.touching, position: { ...at.touching.position, y: early.leftBehindMetres / 2 } } }).difficulty < 1);
});

function deflected({ moved, isDown = false }) {
  const fixture = facingKeeper({ metres: 18 }), { api, simulation, keeper } = fixture, shot = shootTo(fixture, { y: 2, height: 0.4, seconds: 0.9 });
  const before = { ...shot.keeper }, at = keeper.keeper.reactionAt + (moved ? 0.1 : -0.05);
  simulation.ball.velocity.y = -simulation.ball.velocity.y * 1.2;
  if (isDown) api.throwToGround(simulation, keeper, { meeting: shot.keeper.meeting, mood: 'beaten', landing: { ...keeper.position } });
  api.seeDeflection(simulation, at);
  return { api, simulation, shot, before, keeper, at };
}

test('a shot that somebody turns he has to see anew, and once he has gone he cannot turn any more', () => {
  const inTime = deflected({ moved: false });
  assert.ok(inTime.keeper.keeper.reactionAt > inTime.at + 0.1);
  assert.ok(inTime.keeper.keeper.target.y < 0);
  assert.equal(inTime.shot.keeper.early, undefined);
  assert.equal(deflected({ moved: true }).shot.keeper.misled, true);
});

test('a keeper who already lies on the grass when the ball comes off somebody stays there, and is on his feet again at the kick-off', () => {
  const { api, simulation, keeper, shot } = deflected({ moved: false, isDown: true });
  assert.ok(shot.keeper.meeting.upAt > simulation.time && keeper.keeper.down);
  api.relocateTeamsToKickoff(simulation);
  assert.equal(keeper.keeper.down, undefined);
});

test('who has thrown himself at a shot and lies there does not go for it again, though the ball is still before him, and gets up for the kick-off', () => {
  const { api, simulation, keeper, shot } = deflected({ moved: false, isDown: true }), { upAt } = shot.keeper.meeting;
  api.prepareSimulationKeepers(simulation);
  assert.equal(shot.keeper.meeting.upAt, upAt);
  api.relocateTeamsToKickoff(simulation);
  assert.equal(keeper.keeper.down, undefined);
});

// A cross that comes down before the goal, with attackers so far from there.
function crossBefore({ side, metres = 4, rivals = [] }) {
  const fixture = facingKeeper({ side, metres: 10, aside: 26, out: 1.5, keeperY: 0.5 }), { api, simulation, carrier, keeper, forward } = fixture, team = simulation.teams.find(({ id }) => id === keeper.teamId);
  const target = { x: forward * (GOAL_LINE - metres), y: 0.5 }, others = simulation.teams.find(({ id }) => id !== team.id).players.filter(({ id, slot }) => id !== carrier.id && slot !== 'GK');
  others.forEach((player, index) => { player.position = { x: target.x - forward * (rivals[index] ?? 40), y: target.y + index }; });
  api.releaseSimulationPass(simulation, carrier, { toId: others[0].id, target, lofted: true, cross: true });
  return { ...fixture, team, others, target };
}

for (const side of BOTH) test(`he comes for a cross that he has his hands on first, and stays for one an attacker heads (${name(side)})`, () => {
  const alone = crossBefore({ side }), { api, simulation, team, keeper } = alone, place = api.highBallToTake(simulation, team, keeper);
  assert.ok(place && distance(place, alone.target) < 3);
  const contested = crossBefore({ side, metres: 10.5, rivals: [0.5] });
  assert.equal(api.highBallToTake(contested.simulation, contested.team, contested.keeper), null);
});

test('once he has set off for a cross he keeps going as long as he is no later than he took himself to be', () => {
  for (const rivalMetres of [3, 4, 5, 6]) {
    const { api, simulation, team, keeper } = crossBefore({ side: 0, rivals: [rivalMetres] });
    if (!api.highBallToTake(simulation, team, keeper)) continue;
    keeper.keeper.mode = 'rush';
    assert.ok(api.highBallToTake(simulation, team, keeper), `an attacker ${rivalMetres} m from it`);
  }
});

test('with room around him he takes it in both hands, in a crowd he hits it away', () => {
  const { api, simulation, keeper, others } = crossBefore({ side: 0 }), ball = { position: { ...keeper.position }, velocity: { x: 9, y: 9 } };
  assert.equal(api.takesInBothHands(simulation, keeper, ball), true);
  for (const [index, player] of others.slice(0, 2).entries()) player.position = { x: keeper.position.x + index - 0.5, y: keeper.position.y + 0.8 };
  assert.equal(api.takesInBothHands(simulation, keeper, ball), false);
});

test('with one attacker at his side only a keeper with sure hands holds on to it', () => {
  const { api, simulation, keeper, others } = crossBefore({ side: 0 }), ball = { position: { ...keeper.position }, velocity: { x: 9, y: 0 } }, { gk } = keeper.attributes;
  others[0].position = { x: keeper.position.x, y: keeper.position.y + 1 };
  for (const [handling, holds] of [[65, false], [85, true]]) { gk.handling = handling; assert.equal(api.takesInBothHands(simulation, keeper, ball), holds); }
});

function withBallInHand({ side, isFree }) {
  const scene = defendingSide({ side, ball: [30, 0] }), { api, simulation, team, by, rivals, at, place } = scene, keeper = by('GK');
  for (const [index, player] of rivals.players.entries()) if (player.slot !== 'GK') place(player, at(isFree ? 22 : 34, -25 + index * 3));
  for (const player of team.players) if (player !== keeper) place(player, at(isFree ? 8 : 30, isFree ? -8 : 25));
  place(by('ST'), at(28, 18));
  if (!isFree) { place(rivals.players[4], at(29, 17)); place(by('LCB'), at(22, -18)); }
  api.claimSimulationKeeperBall(simulation, keeper);
  return { ...scene, keeper, waits(seconds) { simulation.tick = simulation.ball.heldSinceTick + Math.round(seconds * 10); } };
}

for (const side of BOTH) test(`with a man free in front of him he throws at once, otherwise he calms the match down (${name(side)})`, () => {
  const quick = withBallInHand({ side, isFree: true });
  quick.waits(0.5);
  quick.api.advanceSimulationKeeperPossession(quick.simulation);
  assert.equal(quick.simulation.ball.keeperThrow?.outlet.toId, quick.by('ST').id);
  const calm = withBallInHand({ side, isFree: false });
  for (const seconds of [0.5, 1.5, 4]) { calm.waits(seconds); calm.api.advanceSimulationKeeperPossession(calm.simulation); }
  assert.equal(calm.simulation.ball.keeperThrow ?? calm.simulation.ball.keeperPunt, undefined);
  calm.waits(5.1);
  calm.api.advanceSimulationKeeperPossession(calm.simulation);
  assert.ok(calm.simulation.ball.keeperThrow ?? calm.simulation.ball.keeperPunt);
});

for (const side of BOTH) test(`he never throws at a man who stands in the way, and waits until there is a way out (${name(side)})`, () => {
  const { api, simulation, keeper, rivals, team, by, at, place, waits } = withBallInHand({ side, isFree: false }), chosen = by('LCB');
  for (const player of team.players) if (player !== keeper) place(player, at(26, 0));
  place(chosen, at(26, 1));
  place(rivals.players[4], at(8, 0.5));
  waits(5.1);
  api.advanceSimulationKeeperPossession(simulation);
  assert.equal(simulation.ball.keeperThrow ?? simulation.ball.keeperPunt, undefined, 'they all stand behind that man');
  place(chosen, at(22, 20));
  api.advanceSimulationKeeperPossession(simulation);
  assert.equal(simulation.ball.keeperThrow?.outlet.toId, chosen.id);
});

for (const side of BOTH) test(`the others go back to their places while the keeper has the ball in his hands (${name(side)})`, () => {
  const scene = withBallInHand({ side: 1 - side, isFree: false }), { api, simulation, keeper, rivals, at, place } = scene, pest = rivals.players.find(({ slot }) => slot === 'ST');
  place(pest, at(6.5, 0));
  for (const player of rivals.players) player.nextDecisionTick = simulation.tick;
  api.updateOffBallDecisions(simulation, rivals);
  assert.equal(rivals.players.filter(({ role }) => role === 'press' || role === 'cover').length, 0);
  assert.ok(distance(pest.target, keeper.position) > 10, `he goes to ${distance(pest.target, keeper.position).toFixed(1)} m from him`);
});

test('whoever plays the keeper himself throws when he wants to', () => {
  const { api, simulation, keeper, waits } = withBallInHand({ side: 0, isFree: true });
  waits(0.5);
  api.advanceSimulationKeeperPossession(simulation, { derby: true, playerId: keeper.id });
  assert.equal(simulation.ball.keeperThrow, undefined);
});

for (const side of BOTH) test(`with the keeper out of his goal the nearest man runs back onto the line (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [14, 6] }), { by, at, metresOf, roles, place, team } = scene;
  place(by('GK'), at(1.5, 1));
  scene.decide();
  assert.equal(roles('goalLine').length, 0);
  place(by('GK'), at(5, 1.5));
  scene.decide();
  const [last, ...others] = roles('goalLine');
  assert.ok(last && others.length === 0);
  assert.ok(metresOf(last.target) < 1 && last.target.y < 0, 'to the side the keeper leaves open');
  assert.ok(!['press', 'cover'].some(role => last.role === role) && team.players.some(({ role }) => role === 'press'), 'and somebody still goes to the ball');
});

test('a keeper who has the ball after he has thrown himself at it is drawn once, not twice', () => {
  const taken = Array.from({ length: 12 }, (_, turn) => withLuck(leftAlone({ metres: 6, out: 3.6 }), turn)).find(fixture => {
    const { api, simulation, carrier, forward } = fixture;
    Object.assign(carrier, { position: { x: forward * (GOAL_LINE - 6.6), y: 0 }, velocity: { x: 0, y: 0 } });
    simulation.ball.position = { x: forward * (GOAL_LINE - 5.3), y: 0 };
    for (let step = 0; step < 6; step++) api.stepSimulation(simulation);
    return simulation.events.some(({ type, success }) => type === 'keeperSmother' && success) && simulation.ball.heldBy === fixture.keeper.id;
  });
  assert.ok(taken, 'one of the twelve times he has it');
  const { api } = loadGame({ quiet: true }), drawn = api.captureSimulationFrame(taken.simulation).players.find(({ id }) => id === taken.keeper.id);
  assert.equal(drawn.keeperPresentation.attempts.length, 1);
});
