const test = require('node:test');
const assert = require('node:assert/strict');
const { standingDuel, playOut, turnBetween } = require('./support/standing-duel.cjs');

const STEP_SECONDS = 0.1, FASTEST_TURN = 3.7;

test('the man on the ball puts his body in between while an opponent comes at him', () => {
  const { track } = playOut(standingDuel(), 2.2), { mode, pressers: [rival], ballMetres } = track.at(-1);
  assert.equal(mode, 'shield');
  assert.ok(Math.abs(rival.fromBall) > 2.2, `the ball is ${Math.abs(rival.fromBall).toFixed(2)} radians round him from the opponent`);
  assert.ok(ballMetres > 0.3 && ballMetres < 0.55, `it lies ${ballMetres.toFixed(2)} m from him`);
});

test('he stands side-on, with the ball at the foot farther from the opponent', () => {
  const { track } = playOut(standingDuel(), 2.6), { heading, ballBearing, pressers: [rival] } = track.at(-1);
  const ballSide = turnBetween(heading, ballBearing), rivalSide = turnBetween(heading, ballBearing + rival.fromBall);
  assert.ok(Math.abs(ballSide) > 0.5 && Math.abs(ballSide) < 1.4);
  assert.ok(Math.abs(rivalSide) > Math.PI / 2 - 0.2, 'the opponent is beside or behind him');
  assert.ok(ballSide * rivalSide < 0, 'on the other side than the ball');
});

test('he turns with them in small steps: neither the ball nor he jumps', () => {
  const { track } = playOut(standingDuel({ rivals: [{ x: 4, y: 0 }, { x: 5, y: -3 }] }), 20);
  for (let index = 1; index < track.length; index++) for (const part of ['ballBearing', 'heading']) {
    const turned = Math.abs(turnBetween(track[index - 1][part], track[index][part]));
    assert.ok(turned <= FASTEST_TURN * STEP_SECONDS + 1e-6, `${part} turns ${(turned / STEP_SECONDS).toFixed(1)} radians a second`);
  }
});

test('with nobody near he stands as he has stopped', () => {
  const { track } = playOut(standingDuel({ rivals: [{ x: 30, y: 0 }] }), 1.5);
  assert.ok(track.every(({ heading, ballBearing, mode }) => heading === 0 && Math.abs(ballBearing) < 0.01 && mode === 'dribble'));
});

test('the stick leads him out of it in any direction no later than a man nobody is at', () => {
  const secondsToSetOff = (rival, bearing) => {
    const duel = standingDuel({ rivals: [rival] }), { api, simulation, carrier, control } = duel, stick = { x: Math.cos(bearing), y: Math.sin(bearing), strength: 1 };
    playOut(duel, 2.2);
    const start = simulation.time, facing = carrier.heading;
    while (carrier.velocity.x * stick.x + carrier.velocity.y * stick.y < 0.8 && simulation.time < start + 3) api.stepSimulation(simulation, undefined, { ...control, stick });
    return { seconds: simulation.time - start, turns: Math.abs(turnBetween(facing, bearing)) };
  };
  for (let eighth = 0; eighth < 8; eighth++) {
    const shielding = secondsToSetOff({ x: 4, y: 0 }, eighth * Math.PI / 4), alone = secondsToSetOff({ x: 30, y: 0 }, shielding.turns);
    assert.ok(shielding.seconds <= alone.seconds + 0.11, `${shielding.seconds.toFixed(1)} s instead of ${alone.seconds.toFixed(1)} s to turn ${shielding.turns.toFixed(1)} radians`);
  }
});

test('he stands with the team-mate he looks for before him, not behind his back', () => {
  const duel = standingDuel(), { api, simulation, carrier } = duel;
  playOut(duel, 2.6);
  const ballBearing = Math.atan2(simulation.ball.position.y - carrier.position.y, simulation.ball.position.x - carrier.position.x);
  for (const side of [1, -1]) {
    const seen = ballBearing + side * 1.2, outlet = { x: carrier.position.x + 12 * Math.cos(seen), y: carrier.position.y + 12 * Math.sin(seen) };
    for (let step = 0; step < 12; step++) api.turnToShield(simulation, carrier, outlet);
    assert.ok(Math.abs(turnBetween(carrier.heading, seen)) < 1.4, `${side}: ${turnBetween(carrier.heading, seen).toFixed(1)} radians off his chest`);
  }
});
