const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');

const BOTH = [0, 1], name = side => side ? 'the opponent' : 'the user\'s team';
const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const backLine = team => team.players.filter(({ line }) => line === 'defence');
const spreadOf = ({ team, metresOf }) => { const depths = backLine(team).map(({ position }) => metresOf(position)); return Math.max(...depths) - Math.min(...depths); };

for (const side of BOTH) test(`the back line goes back as one before a man who runs at it (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [55, 0] }), { carrier, team, at, metresOf, simulation } = scene;
  scene.decide();
  const steppedOut = new Set();
  let widest = 0, last = 55, highest = 0;
  const deepest = () => Math.min(...backLine(team).map(({ position }) => metresOf(position)));
  for (let step = 0; step < 40; step++) {
    scene.play(1);
    last -= 0.55;
    Object.assign(carrier, { position: at(last, 0), velocity: { x: -5.5 * team.direction, y: 0 } });
    Object.assign(simulation.ball, { ownerId: carrier.id, teamId: carrier.teamId, position: at(last, 0) });
    highest = Math.max(highest, deepest());
    for (const { id, role } of backLine(team)) if (role === 'press') steppedOut.add(id);
    widest = Math.max(widest, spreadOf({ team: { players: backLine(team).filter(({ id }) => !steppedOut.has(id)) }, metresOf }));
  }
  assert.ok(steppedOut.size < 3, `${steppedOut.size} of them went out to him`);
  assert.ok(highest - deepest() > 4, `went back ${(highest - deepest()).toFixed(1)} m`);
  assert.ok(widest < 4, `${widest.toFixed(1)} m between the first and the last of them`);
});

for (const side of BOTH) test(`the back line steps up on a pressed man and drops off one who has time (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [48, 0] }), { api, simulation, team, by, at, carrier } = scene;
  scene.place(by('CAM') ?? by('LST'), at(47, 0));
  const pressed = api.backLineMetres(simulation, team);
  for (const player of team.players) if (Math.hypot(player.position.x - carrier.position.x, player.position.y) < 12) scene.place(player, at(30, 25));
  assert.ok(pressed - api.backLineMetres(simulation, team) > 2);
});

test('the back line stands higher or deeper as the team is told, and holds the edge of the box all the same', () => {
  const lineFor = (line, metres) => { const { api, simulation, team } = defendingSide({ ball: [metres, 0], tactics: { line } }); return api.backLineMetres(simulation, team); };
  assert.ok(lineFor('Önde', 50) - lineFor('Geride', 50) > 6);
  assert.equal(lineFor('Önde', 14), lineFor('Geride', 14));
});

for (const side of BOTH) test(`one goes to the man on the ball, one stays behind him, and nobody of the back line runs far out for it (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [48, 4] }), { carrier, team, metresOf, roles } = scene;
  scene.decide();
  const [presser, ...others] = roles('press'), [cover, ...more] = roles('cover');
  assert.deepEqual([others.length, more.length], [0, 0]);
  assert.notEqual(presser.line, 'defence');
  assert.equal(cover.coveringId, presser.id);
  assert.ok(metresOf(cover.target) < metresOf(carrier.position) - 3, 'on the side of the goal');
  assert.ok(team.players.filter(({ role, target }) => !['press', 'cover', 'keeper'].includes(role) && distance(target, carrier.position) < 5).length === 0, 'the others keep off the ball');
});

for (const side of BOTH) test(`somebody in front of a runner meets him, and not the nearer one he has run past (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [40, 0] }), { carrier, team, at, by, roles } = scene, beaten = by('LCM'), facing = by('RCB');
  for (const player of team.players) if (player.slot !== 'GK') scene.place(player, at(60, 25));
  scene.place(beaten, at(42.5, 0.5));
  scene.place(facing, at(30, 1));
  Object.assign(carrier, { velocity: { x: -7 * team.direction, y: 0 } });
  scene.decide();
  assert.equal(roles('press').map(({ slot }) => slot).join(), facing.slot);
});

for (const side of BOTH) test(`everybody in the box has an opponent of his own to look after, and stands between him and the goal (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [20, 18] }), { team, at, rivals, roles, metresOf } = scene;
  const inTheBox = [['LCM', 13, -6], ['RCM', 12, 3], ['LW', 8, -9], ['CAM', 9, 4]].map(([slot, metres, y]) => scene.place(rivals.players.find(player => player.slot === slot) ?? rivals.players[6], at(metres, y)));
  scene.decide();
  const marks = roles('mark');
  for (const man of inTheBox) {
    const marker = marks.filter(({ laneTargetId }) => laneTargetId === man.id);
    assert.equal(marker.length, 1, `${man.slot} has one marker`);
    assert.ok(metresOf(marker[0].target) < metresOf(man.position) && distance(marker[0].target, man.position) < 3, `${man.slot} is held from the side of the goal`);
  }
  assert.equal(new Set(marks.map(({ id }) => id)).size, marks.length);
  assert.ok(team.players.every(({ target }) => Number.isFinite(target.x)));
});

for (const side of BOTH) test(`with the ball out wide near the goal the near post, the far post and the penalty spot are manned (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [10, 24] }), { team, at } = scene;
  scene.decide();
  for (const [spot, metres, y] of [['near post', 5, 3.66], ['penalty spot', 10, 0], ['far post', 5, -3.66]]) {
    assert.ok(team.players.some(({ slot, role, target }) => slot !== 'GK' && role !== 'press' && distance(target, at(metres, y)) < 3), spot);
  }
});

test('a man of the back line lets a runner go who is offside behind it, as long as the ball is far', () => {
  const scene = defendingSide({ ball: [45, 0] }), { api, simulation, team, at, rival, by, metresOf } = scene, lineMetres = api.backLineMetres(simulation, team);
  const runner = scene.place(rival('LW') ?? rival('LM'), at(lineMetres - 9, 2));
  scene.decide();
  scene.play(5);
  assert.ok(metresOf(by('RCB').target) > metresOf(runner.position) + 4);
});

for (const side of BOTH) test(`a pass that is struck sends a man to where it goes, whether it is his turn to decide or not (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [50, -15] }), { api, simulation, team, rival, at, roles } = scene, receiver = scene.place(rival('CAM') ?? rival('LCM'), at(42, 12));
  for (const player of team.players) player.nextDecisionTick = simulation.tick + 4;
  api.releaseSimulationPass(simulation, scene.carrier, { ...api.evaluateSimulationPass(simulation, { toId: receiver.id, target: at(42, 12) }), autonomous: false });
  api.updateOffBallDecisions(simulation, team);
  const [presser] = roles('press');
  assert.ok(distance(presser.target, receiver.position) < distance(presser.position, receiver.position));
});

for (const side of BOTH) test(`the man behind the one who presses stays there instead of putting his foot in too (${name(side)})`, () => {
  const scene = defendingSide({ side, ball: [40, 0] }), { team, at, by, carrier, metresOf } = scene;
  scene.place(by('CAM') ?? by('LST'), at(38, 0.5));
  scene.place(by('LCM'), at(33, 0.5));
  scene.decide();
  scene.play(6);
  const cover = team.players.find(({ role }) => role === 'cover');
  assert.ok(distance(cover.position, carrier.position) > 3 && metresOf(cover.position) < metresOf(carrier.position), `${distance(cover.position, carrier.position).toFixed(1)} m away`);
});

test('the player presses himself, and a team-mate covers behind him', () => {
  const scene = defendingSide({ side: 0, ball: [45, 0] }), { by, at, roles, metresOf, carrier } = scene, steered = scene.place(by('LCM'), at(43, 1));
  scene.decide(steered.id);
  assert.equal(roles('press').filter(({ id }) => id !== steered.id).length, 0);
  const [cover] = roles('cover');
  assert.equal(cover.coveringId, steered.id);
  assert.ok(metresOf(cover.target) < metresOf(carrier.position) - 3);
});

test('while the player keeps away a team-mate presses for him', () => {
  const scene = defendingSide({ side: 0, ball: [45, 0] }), { by, at, roles } = scene, steered = scene.place(by('LCM'), at(43, 20));
  scene.decide(steered.id);
  assert.equal(roles('press').length, 1);
  assert.notEqual(roles('press')[0].id, steered.id);
});

/* A pass that is being struck to somebody 14 m away: his leg is drawn back, and the ball leaves in a moment. */
function passBeingStruck(side) {
  const scene = defendingSide({ side, ball: [50, 0] }), { simulation, carrier, rival, at, by } = scene, receiver = scene.place(rival('LCM') === carrier ? rival('RCM') : rival('LCM'), at(44, 13));
  scene.place(by('CAM') ?? by('LST'), at(47.5, 0));
  scene.place(by('LCM'), at(37, 12));
  simulation.ball.strike = { playerId: carrier.id, action: 'pass', contactAt: simulation.time + 0.2, target: { ...receiver.position } };
  return { ...scene, receiver };
}

for (const side of BOTH) test(`somebody sets off for the man a pass is meant for while the leg still swings (${name(side)})`, () => {
  const scene = passBeingStruck(side), { receiver, roles } = scene;
  scene.decide();
  const [presser] = roles('press');
  assert.ok(distance(presser.position, receiver.position) < 9, 'the one who is near him');
  assert.ok(distance(presser.target, receiver.position) < 2.5, `${distance(presser.target, receiver.position).toFixed(1)} m from him`);
});

test('a team with a man in the player\'s hand waits for the ball to leave, as it always has', () => {
  const scene = passBeingStruck(0), { carrier, by, at, roles } = scene, steered = scene.place(by('LB'), at(20, -20));
  scene.decide(steered.id);
  assert.ok(distance(roles('press')[0].position, carrier.position) < 4);
});

/* The man on the ball could play it on to somebody who stands free nearer to the goal; a midfielder is not far from the way there. */
function shortPassOpen(side) {
  const scene = defendingSide({ side, ball: [55, 0] }), { rivals, rival, carrier, at, by } = scene, free = rivals.players.find(player => player.slot === 'RCM' && player !== carrier) ?? rival('LCM');
  scene.place(free, at(42, 9));
  scene.place(by('CAM') ?? by('LST'), at(53, 0));
  return { ...scene, free };
}

const metresOff = (place, { from, to }) => Math.abs((to.x - from.x) * (from.y - place.y) - (from.x - place.x) * (to.y - from.y)) / distance(from, to);

for (const side of BOTH) test(`while one goes to the man on the ball a second one stands in the way of the short pass that would hurt the most (${name(side)})`, () => {
  const scene = shortPassOpen(side), { carrier, free, roles, simulation } = scene;
  scene.decide();
  const [second] = roles('pressLane');
  assert.equal(second?.laneTargetId, free.id);
  assert.ok(metresOff(second.target, { from: simulation.ball.position, to: free.position }) < 0.1, 'in the way of it');
  assert.ok(distance(second.target, carrier.position) > 2 && distance(second.target, free.position) > 2, 'at the feet of neither');
  assert.equal(roles('press').length + roles('cover').length, 2, 'and one stays behind them');
});

test('in a team that the player leads the second man is his to call', () => {
  const scene = shortPassOpen(0), { by, at, roles } = scene, steered = scene.place(by('LB'), at(20, -20));
  scene.decide(steered.id);
  assert.equal(roles('pressLane').length, 0);
  assert.equal(roles('cover').length, 1);
});
