const test = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./support/lab.cjs');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');
const { meantPlace } = require('../src/data/player-passes.json');

/* Pas let go while a pass is still on its way: the man it comes to plays it on as it comes, to whom the thumb shows. */
const STEP = 0.1;

// In their own half, where nobody is offside, the passer gives the ball to the man ten metres ahead of him; a third one stands beside that man, and nobody else is near.
function triangle({ direction = 1 } = {}) {
  const career = careerGame('keyboard'), { api, simulation, session } = career, team = simulation.teams[0];
  for (const each of simulation.teams) each.direction = each === team ? direction : -direction;
  const passer = giveBall(career, { x: -35 }), [man, last] = [team.players[5], team.players[6]];
  for (const [index, player] of team.players.entries()) if (player !== passer) Object.assign(player, { position: { x: -50 * direction, y: -28 + index * 5 }, velocity: { x: 0, y: 0 } });
  for (const [player, ahead, beside] of [[man, -25, 2], [last, -23, 14]]) Object.assign(player, { position: { x: ahead * direction, y: beside }, target: { x: ahead * direction, y: beside }, heading: direction > 0 ? Math.PI : 0 });
  return { api, simulation, game: session, passer, man, last, ahead: { x: direction, y: 0 } };
}

const TAP = { action: 'pass', power: 0.3 }, BESIDE = { x: 0.1, y: 1 };

const passesOf = ({ events }) => events.filter(({ type }) => type === 'pass');

/* A tap towards the man, and a second one towards the last once the ball has been on its way for `after` seconds. */
function play({ api, simulation, game, man, ahead }, { after = 0.3, kind } = {}) {
  const isOnItsWay = () => simulation.ball.flight?.toId === man.id && (simulation.tick - simulation.ball.flight.launchTick) * STEP >= after - 1e-9;
  api.stepDerby(game, { ...TAP, ...ahead, kind });
  let taps = 1;
  for (let step = 0; step < 40 && passesOf(simulation).length < 2; step++) api.stepDerby(game, taps < 2 && isOnItsWay() && taps++ ? { ...TAP, ...BESIDE } : BESIDE);
  return plain(simulation.events).filter(({ type }) => ['pass', 'firstTouch'].includes(type));
}

for (const direction of [1, -1]) test(`he plays it on without taking it down, direction ${direction}`, () => {
  const fixture = triangle({ direction }), [first, second, ...rest] = play(fixture);
  assert.deepEqual([first.type, first.toId, second?.type, second?.fromId, second?.toId, rest.length], ['pass', fixture.man.id, 'pass', fixture.man.id, fixture.last.id, 0]);
  assert.ok(first.success && first.actualToId === fixture.man.id, 'the first pass has come to him');
  assert.ok(second.strike && second.time > first.time, 'and his boot has struck the second one');
});

test('the thumb may still change its mind while the ball is on its way', () => {
  const fixture = triangle(), { api, simulation, game, man, passer } = fixture;
  api.stepDerby(game, { ...TAP, x: 1, y: 0 });
  for (let step = 0; step < 4; step++) api.stepDerby(game, {});
  api.stepDerby(game, { ...TAP, ...BESIDE });
  for (let step = 0; step < 15; step++) api.stepDerby(game, { x: -1, y: 0 });
  const second = passesOf(simulation)[1];
  assert.deepEqual([second.fromId, second.toId], [man.id, passer.id]);
});

test('once he has played it on nothing is asked for any more', () => {
  const fixture = triangle(), { simulation, game, last } = fixture;
  play(fixture);
  assert.equal(simulation.ball.flight?.toId, last.id, 'the second pass is on its way');
  fixture.api.stepDerby(game, {});
  assert.deepEqual([game.pending, game.meantPass], [null, null]);
});

test('a button pressed twice in a hurry is one pass', () => {
  const played = play(triangle(), { after: 0 });
  assert.equal(played.filter(({ type }) => type === 'pass').length, 1);
});

test('without the button he takes the ball down', () => {
  const [pass, touch, ...rest] = play(triangle(), { after: Infinity }).map(({ type }) => type);
  assert.deepEqual([pass, touch, rest.includes('pass')], ['pass', 'firstTouch', false]);
});

test('one that comes high he takes down first, and then passes', () => {
  const fixture = triangle(), played = play(fixture, { kind: 'loft' }), second = played.filter(({ type }) => type === 'pass')[1];
  assert.deepEqual([second.fromId, second.toId, played.some(({ type }) => type === 'firstTouch')], [fixture.man.id, fixture.last.id, true]);
});

test('with his leg on its way he plays it where he meant to, unless that place is lost', () => {
  const { api, simulation, passer, last } = triangle(), metres = (from, to) => Math.hypot(from.x - to.x, from.y - to.y);
  last.velocity = { x: 7, y: 0 };
  const plan = meant => api.planPlayerPass(simulation, passer, { receiver: last, request: { power: 0.5 }, meant }).target, best = plan();
  const shorter = { x: (last.position.x + best.x) / 2 - meantPlace.withinMetres / 2, y: last.position.y };
  assert.ok(metres(plan(best), best) < 1e-6);
  assert.ok(metres(best, shorter) > meantPlace.withinMetres && metres(plan(shorter), shorter) <= meantPlace.withinMetres, 'the place he has turned to counts for more than one that is a little better');
  assert.ok(metres(plan({ x: best.x, y: best.y - 40 }), best) < 1e-6, 'nobody can be there');
});
