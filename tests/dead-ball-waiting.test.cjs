const test = require('node:test');
const assert = require('node:assert/strict');
const { handAtRestart } = require('./support/hand-at-restart.cjs');

const HARMLESS = { kind: 'freeKick', ball: [60, 12] }, THROW = { kind: 'throwIn', ball: [45, 34] }, KEEPAWAY = 9.15;
const LEFT = { x: 0, y: -1 };
const passOf = ({ events }) => events.find(({ type, restartKind }) => type === 'pass' && restartKind);

test('a harmless free kick is played as soon as its man is at the ball, whoever is still on his way', () => {
  const scene = handAtRestart({ ...HARMLESS, manual: false }), { simulation, own, at, place, until, inPlay } = scene, far = own.players.find(({ slot }) => slot === 'RB');
  place(far, at(100, -30));
  assert.ok(until(inPlay) < 2, 'nobody waits for the others');
  assert.equal(simulation.events.filter(({ type }) => type === 'freeKick').length, 1);
});

test('no free kick is taken before every opponent is as far away as he has to be', () => {
  const { simulation, until, inPlay } = handAtRestart({ ...HARMLESS, rivals: [[58, 12], [60, 9]], manual: false });
  const seconds = until(inPlay), kick = simulation.events.find(({ type }) => type === 'freeKick');
  assert.ok(kick.nearestOpponentDistance >= KEEPAWAY, `${kick.nearestOpponentDistance} m`);
  assert.ok(seconds < 3.5, `${seconds} s`);
});

test('the player is asked as soon as his man is at the ball; the others go on, and once they stand the match waits for him', () => {
  const scene = handAtRestart(HARMLESS), { simulation, own, at, place, session, step, until } = scene, far = own.players.find(({ slot }) => slot === 'RB');
  simulation.ball.restart.targets = null;
  place(far, at(75, -30));
  const asked = until(() => session.waiting);
  assert.ok(asked <= 1.6, `asked after ${asked} s`);
  simulation.ball.restart.targets[far.id] = at(60, -20);
  step();
  assert.ok(session.othersMove, 'the others go on');
  until(() => !session.othersMove);
  assert.ok(session.waiting && !session.othersMove);
  const { tick } = simulation;
  step();
  assert.equal(simulation.tick, tick, 'the match waits');
});

test('a pass button pressed before the man is there is a free kick played on at once', () => {
  const { simulation, session, step, until, inPlay } = handAtRestart(HARMLESS);
  step({ action: 'pass', power: 0.3, ...LEFT });
  assert.ok(simulation.ball.restart.isQuick);
  assert.ok(until(inPlay) < 2);
  assert.equal(session.waiting, null, 'he was never asked');
  assert.equal(simulation.events.filter(({ type }) => type === 'freeKick').length, 1);
});

test('a shot at goal from a dead ball is aimed first, also when the button is pressed early', () => {
  const { simulation, session, step, until } = handAtRestart({ kind: 'freeKick', ball: [22, 4] });
  step({ action: 'shot', power: 0.5 });
  assert.equal(simulation.ball.restart.input, undefined);
  until(() => session.waiting);
  assert.equal(session.waiting, 'freeKick');
});

test('a shot at goal waits for the wall', () => {
  const { api, simulation, session, until, inPlay } = handAtRestart({ kind: 'freeKick', ball: [22, 4] }), { restart } = simulation.ball;
  until(() => session.waiting);
  until(inPlay, () => session.waiting ? { action: 'shot', power: 0.5 } : {});
  const wall = simulation.teams[1].players.filter(({ slot, position }) => slot !== 'GK' && Math.abs(api.pointDistance(position, restart.position) - KEEPAWAY) < 1.5);
  assert.ok(wall.length >= 2, `${wall.length} men`);
});

test('a throw-in: his man has the ball in his hands on the run, two mates come to him, and it is in play within half a second', () => {
  const { api, simulation, restart, own, session, step, until, inPlay } = handAtRestart(THROW), was = Object.fromEntries(own.players.map(({ id, position }) => [id, { ...position }]));
  const asked = until(() => session.waiting), taker = own.players.find(({ id }) => id === restart.takerId);
  assert.ok(asked < 1.6, `asked after ${asked} s`);
  assert.equal(simulation.ball.heldBy, taker.id);
  assert.equal(restart.askers.length, 2);
  for (const id of restart.askers) assert.ok(api.pointDistance(restart.targets[id], restart.position) <= Math.max(11, api.pointDistance(was[id], restart.position)));
  const pressed = simulation.time;
  step({ action: 'pass' });
  until(inPlay);
  assert.ok(simulation.time - pressed <= 0.5, `${simulation.time - pressed} s after the button`);
  assert.equal(passOf(simulation).toId, restart.receiverId);
});

test('the stick picks the man at a throw-in, he stays picked when it is let go, and he is marked', () => {
  const scene = handAtRestart(THROW), { api, simulation, restart, own, session, step, until, place, at, inPlay } = scene, [first, second] = [own.players.find(({ slot }) => slot === 'RB'), own.players.find(({ slot }) => slot === 'LB')];
  place(first, at(36, 24)); place(second, at(54, 24));
  Object.assign(restart, { targets: null });
  until(() => session.waiting && !session.othersMove);
  const towards = player => { const x = player.position.x - restart.position.x, y = player.position.y - restart.position.y, metres = Math.hypot(x, y); return { x: x / metres, y: y / metres }; };
  for (const mate of [first, second]) {
    step(towards(mate));
    step();
    assert.equal(restart.receiverId, mate.id);
    assert.equal(session.meantPass.receiverId, mate.id);
    assert.match(session.meantPass.outlook, /open|tight|closed/);
  }
  const { tick } = simulation;
  step(towards(second));
  assert.equal(simulation.tick, tick, 'pointing at him again plays nothing');
  step({ action: 'pass' });
  until(inPlay);
  assert.equal(passOf(simulation).toId, second.id);
  assert.ok(api.pointDistance(passOf(simulation).toPos, second.position) < 1.5);
});

test('a throw asked for early goes as soon as he has the ball', () => {
  const { session, step, until, inPlay } = handAtRestart(THROW);
  step({ action: 'pass' });
  const seconds = until(inPlay);
  assert.ok(seconds <= 2, `${seconds} s`);
  assert.equal(session.waiting, null);
});

test('no throw while an opponent stands before him', () => {
  const { simulation, until, inPlay } = handAtRestart({ ...THROW, rivals: [[45, 32.8]], manual: false });
  until(inPlay);
  assert.ok(simulation.events.find(({ type }) => type === 'throwIn').nearestOpponentDistance >= 2);
});

test('a goal kick does not wait for opponents who are still leaving the penalty area', () => {
  const { simulation, until, inPlay } = handAtRestart({ kind: 'goalKick', ball: [99.5, 6], taker: { slot: 'GK', metres: 2 }, rivals: [[92, 18], [90, -14]], manual: false });
  const seconds = until(inPlay), kick = simulation.events.find(({ type }) => type === 'goalKick');
  assert.ok(seconds < 3, `${seconds} s`);
  assert.ok(kick.nearestOpponentDistance >= KEEPAWAY);
});

test('at a penalty everybody but the keeper and the taker is out of the area first', () => {
  const { api, simulation, until, inPlay } = handAtRestart({ kind: 'penalty', ball: [11, 0], taker: { slot: 'ST', metres: 3 }, rivals: [[8, 6], [14, -4]], manual: false }), { restart } = simulation.ball, defending = simulation.teams[1];
  until(inPlay);
  const inside = simulation.teams.flatMap(({ players }) => players).filter(({ id, slot, position }) => id !== restart.takerId && slot !== 'GK' && api.simulationPenaltyAreaContains(defending, position));
  assert.equal(inside.map(({ slot }) => slot).join(), '');
  assert.ok(simulation.events.some(({ type }) => type === 'shot'));
});
