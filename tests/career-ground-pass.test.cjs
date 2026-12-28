const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function preparePass() {
  const game = loadGame({ quiet: true });
  game.run("S=fresh();init();startMatch();setMatchView('3d')");
  const { api } = game, sim = api.M.simulation, session = api.careerControl(api.M);
  const passer = session.team.players.at(-1), receiver = session.team.players.at(-2);
  for (const player of sim.teams.flatMap(team => team.players)) {
    Object.assign(player, { position: { x: -28, y: 23 }, velocity: { x: 0, y: 0 } });
  }
  const direction = session.team.direction;
  Object.assign(passer, { position: { x: 0, y: 0 }, heading: direction === 1 ? 0 : Math.PI });
  receiver.position = { x: 14 * direction, y: 0 };
  api.placeSimulationBall(sim, { ownerId: passer.id, teamId: session.team.id, position: { x: 0, y: 0 } });
  Object.assign(session, { manual: true, selectedId: passer.id });
  return { api, sim, session, direction };
}

function launch(kind, power) {
  const { api, sim, session, direction } = preparePass();
  api.stepDerby(session, { action: 'pass', x: direction, y: 0, kind, power });
  const pass = sim.events.find(e => e.type === 'pass');
  assert.ok(pass, 'a real career pass is launched');
  return { api, sim, ball: sim.ball, pass };
}

const TO_THE_BYLINE = 52.5;

// A ball to his feet comes firmly, one into the room ahead of him is there when he is.
for (const [kind, [slowest, fastest]] of [[undefined, [6, 9]], ['through', [3, 7.5]]]) {
  test(`a tapped ${kind ?? 'normal'} ground pass comes at the right pace, slows and cannot run to the byline untouched`, () => {
    const { api, ball, pass } = launch(kind, .18);
    const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
    const stop = api.predictSimulationBall(ball, 30).position;
    const travel = Math.hypot(stop.x - pass.fromPos.x, stop.y - pass.fromPos.y);
    assert.ok(travel > pass.distance, 'the pass can reach its intended target');
    assert.ok(travel < TO_THE_BYLINE, `tap can roll ${travel.toFixed(1)} m for a ${pass.distance.toFixed(1)} m pass`);
    const atHim = api.predictSimulationBall(ball, api.simulationBallTravelSeconds(ball, pass.distance)), arrives = Math.hypot(atHim.velocity.x, atHim.velocity.y);
    assert.ok(arrives > slowest && arrives < fastest, `it comes to him with ${arrives.toFixed(1)} m/s`);
    for (const time of [.1, .4, 1]) {
      const next = api.predictSimulationBall(ball, time);
      assert.ok(Math.hypot(next.velocity.x, next.velocity.y) < speed);
    }
  });
}

test('charge still adds pace, and the high pass remains airborne', () => {
  const tap = launch('through', .18), charged = launch('through', 1), loft = launch('loft', .18);
  const speed = ({ball}) => Math.hypot(ball.velocity.x, ball.velocity.y);
  assert.ok(speed(launch(undefined, 1)) > speed(launch(undefined, .18)) * 1.12, 'to his feet it is the harder ball');
  assert.ok(speed(charged) > speed(tap) && charged.pass.distance > tap.pass.distance + 3, 'into the room it is the longer one');
  assert.ok(loft.ball.verticalVelocity > 0);
});

// What the turf takes from a ball that comes down on it, and what the air takes on the way there.
const LEFT_AFTER_LANDING = .58;

test('an untouched manual loft bounces lower each time, loses pace with each bounce and rolls to a stop', () => {
  const { api, ball, pass } = launch('loft', .18);
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
  const landing = api.simulationBallLandingSeconds(ball);
  const firstTouch = api.predictSimulationBall(ball, landing);
  const stop = api.predictSimulationBall(ball, landing + 30);
  const roll = Math.hypot(stop.position.x - firstTouch.position.x, stop.position.y - firstTouch.position.y);
  assert.ok(firstTouch.height < .01);
  const bounced = api.predictSimulationBall(ball, landing + .01);
  assert.ok(bounced.verticalVelocity > 1, 'it comes up again');
  assert.ok(Math.hypot(bounced.velocity.x, bounced.velocity.y) < speed * LEFT_AFTER_LANDING);
  const tops = bounceTops(api, ball, landing);
  assert.ok(tops.length >= 2 && tops.every((top, index) => index === 0 || top < tops[index - 1]), `each lower than the last: ${tops.map(top => top.toFixed(2))}`);
  assert.ok(roll < 18, `untouched loft skids ${roll.toFixed(1)} m after landing (${pass.distance.toFixed(1)} m delivery)`);
  assert.equal(Math.hypot(stop.velocity.x, stop.velocity.y), 0);
});

// How high it comes up after each time it has been on the grass.
function bounceTops(api, ball, landing) {
  const heights = Array.from({ length: 400 }, (_, index) => api.predictSimulationBall(ball, landing + index * .01).height);
  return heights.filter((height, index) => index > 0 && index < heights.length - 1 && height > heights[index - 1] && height >= heights[index + 1] && height > .02);
}

test('the career match step bounces a loft as the trajectory predictor says', () => {
  const { api, sim, ball } = launch('loft', .18);
  const initialSpeed = Math.hypot(ball.velocity.x, ball.velocity.y);
  for (const player of sim.teams.flatMap(team => team.players)) player.position = { x: -28, y: 23 };
  api.captureSimulationPlayerPositions(sim);
  const step = api.MATCH_SIM_DATA.clock.stepSeconds;
  const steps = Math.ceil(api.simulationBallLandingSeconds(ball) / step), foreseen = api.predictSimulationBall(ball, steps * step);
  for (let index = 0; index < steps; index++) {
    sim.time += step;
    sim.tick++;
    api.advanceSimulationFreeBall(sim);
  }
  assert.ok(Math.abs(ball.height - foreseen.height) < .01 && Math.hypot(ball.position.x - foreseen.position.x, ball.position.y - foreseen.position.y) < .05);
  assert.equal(ball.ownerId, null);
  assert.ok(ball.verticalVelocity > 0);
  assert.ok(Math.hypot(ball.velocity.x, ball.velocity.y) < initialSpeed * LEFT_AFTER_LANDING);
  assert.equal(sim.events.some(event => event.type === 'firstTouch'), false);
});

test('autonomous and manual passes share the same landing and capped rolling physics', () => {
  const { api, sim, session } = preparePass();
  const owner = session.team.players.at(-1), receiver = session.team.players.at(-2);
  for (const lofted of [false, true]) {
    api.placeSimulationBall(sim, { ownerId:owner.id, teamId:owner.teamId, position: { ...owner.position } });
    const option = api.evaluateSimulationPass(sim, { toId:receiver.id, target:{ ...receiver.position }, lofted });
    api.releaseSimulationPass(sim, owner, option);
    const ball = sim.ball, initial = Math.hypot(ball.velocity.x,ball.velocity.y);
    if (lofted) {
      const landing = api.predictSimulationBall(ball,api.simulationBallLandingSeconds(ball)+.01);
      assert.ok(Math.hypot(landing.velocity.x,landing.velocity.y) < initial * LEFT_AFTER_LANDING,'AI loft loses the same energy at landing');
    } else {
      const stop = api.predictSimulationBall(ball,30);
      assert.ok(Math.hypot(stop.position.x-option.fromPos.x,stop.position.y-option.fromPos.y) <= option.distance + 12.01,'AI normal pass has a bounded runout');
    }
  }
});
