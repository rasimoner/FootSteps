const test = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./support/lab.cjs');
const { strikeFixture, manualControl } = require('./support/strike.cjs');
const { bootDistance, filmStrike } = require('./support/strike-film.cjs');

/* Whoever lets go of the shot button before the ball has come to him strikes it as it comes up off the grass, without taking it down
   first. Everything else that comes to him he still takes down. */
const GOAL_LINE = 52.5;

function bouncingBall({ direction = 1, verticalVelocity = 3, height = 0.1, heading = 0 } = {}) {
  const fixture = strikeFixture({ position: { x: 40 * direction, y: 4 }, heading: heading + (direction < 0 ? Math.PI : 0) }), { api, simulation, team, carrier } = fixture;
  for (const each of simulation.teams) each.direction = each === team ? direction : -direction;
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: null, position: { x: 40.7 * direction, y: 4.1 } });
  Object.assign(simulation.ball, { velocity: { x: -5 * direction, y: 0 }, height, verticalVelocity, lastTouchId: team.players[3].id, lastTouchTeamId: team.id });
  Object.assign(carrier.attributes, { technique: 85, finishing: 85, composure: 85, firstTouch: 95 });
  return fixture;
}

function play({ asked = { letGo: true }, lateral = 0, ...ball } = {}) {
  const fixture = bouncingBall(ball), { api, simulation, carrier } = fixture, { direction = 1 } = ball;
  const way = { x: GOAL_LINE * direction - carrier.position.x, y: lateral - carrier.position.y }, length = Math.hypot(way.x, way.y);
  const preparing = asked && { action: 'shot', request: { action: 'shot', power: 0.5, x: way.x / length, y: way.y / length }, receiver: null, ...asked };
  for (let step = 0; step < 4; step++) api.stepSimulation(simulation, undefined, manualControl(fixture, preparing ? { preparing } : {}));
  return { ...fixture, events: plain(simulation.events).filter(({ fromId, toId }) => [fromId, toId].includes(carrier.id)) };
}

const kindsOf = ({ events }) => events.filter(({ type }) => ['aerialContact', 'shot', 'firstTouch'].includes(type)).map(({ type, kind, style }) => [type, kind ?? style]);

for (const direction of [-1, 1]) test(`a shot let go before the ball has come is a half volley at the corner he shows, direction ${direction}`, () => {
  for (const lateral of [-3, 3]) {
    const played = play({ direction, lateral }), shot = played.events.find(({ type }) => type === 'shot');
    assert.deepEqual(kindsOf(played), [['aerialContact', 'halfVolley'], ['shot', 'halfVolley']]);
    assert.ok(Math.abs(shot.target.y - lateral) < 0.7, `it is meant for ${shot.target.y.toFixed(1)} m, not ${lateral} m`);
    assert.ok(played.simulation.ball.velocity.x * direction > 10, 'and flies there at once');
  }
});

test('a little later, when it has come up to his knee, it is a volley', () => {
  assert.deepEqual(kindsOf(play({ height: 0.6, verticalVelocity: 2 })), [['aerialContact', 'volley'], ['shot', 'volley']]);
});

test('with the button still down, or without it, he takes the ball down', () => {
  for (const asked of [null, { letGo: false }])
    assert.deepEqual(kindsOf(play({ asked })).map(([type]) => type), ['firstTouch']);
});

test('one that still falls he volleys before it is down', () => {
  assert.deepEqual(kindsOf(play({ height: 0.35, verticalVelocity: -1 })), [['aerialContact', 'volley'], ['shot', 'volley']]);
});

test('a ball that rolls, and one behind his back, he takes down first', () => {
  for (const ball of [{ height: 0, verticalVelocity: 0 }, { heading: Math.PI }])
    assert.equal(kindsOf(play(ball))[0][0], 'firstTouch');
});

const LET_GO = { action: 'shot', request: { action: 'shot', power: 0.5, x: 1, y: -0.2 }, receiver: null, letGo: true };

for (const direction of [-1, 1]) test(`his boot is on its way before the ball has come, and is at it when he strikes, direction ${direction}`, async () => {
  const fixture = bouncingBall({ direction, height: 0.05 }), { simulation, carrier } = fixture, foreseen = [];
  Object.assign(simulation.ball, { position: { x: 42.2 * direction, y: 4 }, velocity: { x: -9 * direction, y: 0 } });
  const preparing = { ...LET_GO, request: { ...LET_GO.request, x: direction } };
  const film = await filmStrike(fixture, Array(6).fill(manualControl(fixture, { preparing })), { arrange: frames => foreseen.push(...frames.map(({ ball }) => ball.strike).filter(Boolean)) });
  const { time, strike, fromPos, height } = plain(simulation.events).find(({ type }) => type === 'aerialContact');
  assert.ok(foreseen.length, 'the picture is told of the swing');
  for (const { playerId, foot, beganAt, contactAt } of foreseen) {
    assert.deepEqual({ playerId, foot, beganAt }, { playerId: carrier.id, foot: strike.foot, beganAt: strike.beganAt });
    assert.ok(Math.abs(contactAt - time) < 0.02, `foreseen at ${contactAt}, met at ${time}`);
  }
  const ahead = (fromPos.x - carrier.position.x) * direction, boot = film.draw(time)[strike.foot], behind = film.pictures.filter(picture => picture.time < time).map(picture => (picture.ball.x - picture[strike.foot].x) * direction);
  assert.ok(ahead > 0.3 && ahead < 0.65, `${ahead.toFixed(2)} m in front of him`);
  assert.ok(bootDistance(film.draw(time), strike.foot, film.scene) < 0.25, 'the boot is at the ball');
  assert.ok(boot.y > height, 'as high as the ball is');
  assert.ok(Math.max(...behind) > 0.8, 'and comes from behind him');
});

test('while he waits with his shot let go he opens his body to the goal', () => {
  const fixture = bouncingBall({ heading: Math.PI / 2 }), { api, simulation, carrier } = fixture;
  Object.assign(simulation.ball, { position: { x: 41, y: 16 }, velocity: { x: 0, y: -8 }, height: 2, verticalVelocity: 1 });
  for (let step = 0; step < 4; step++) api.stepSimulation(simulation, undefined, manualControl(fixture, { preparing: { ...LET_GO, request: { ...LET_GO.request, x: 0, y: 0 } } }));
  assert.ok(Math.abs(carrier.heading) < 0.8, `he looks ${carrier.heading.toFixed(2)} off the goal`);
});
