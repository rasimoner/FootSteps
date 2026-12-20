const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function preparePass() {
  const game = loadGame({ quiet: true });
  game.run("S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView('3d')");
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

for (const kind of [undefined, 'through']) {
  test(`a tapped ${kind ?? 'normal'} ground pass slows and cannot run to the byline untouched`, () => {
    const { api, ball, pass } = launch(kind, .18);
    const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
    const stop = api.predictSimulationBall(ball, 30).position;
    const travel = Math.hypot(stop.x - pass.fromPos.x, stop.y - pass.fromPos.y);
    assert.ok(travel > pass.distance, 'the pass can reach its intended target');
    assert.ok(travel < pass.distance + 8, `tap can roll ${travel.toFixed(1)} m for a ${pass.distance.toFixed(1)} m pass`);
    for (const time of [.1, .4, 1]) {
      const next = api.predictSimulationBall(ball, time);
      assert.ok(Math.hypot(next.velocity.x, next.velocity.y) < speed);
    }
  });
}

test('charge still adds pace, and the high pass remains airborne', () => {
  const tap = launch('through', .18), charged = launch('through', 1), loft = launch('loft', .18);
  const speed = ({ball}) => Math.hypot(ball.velocity.x, ball.velocity.y);
  assert.ok(speed(charged) > speed(tap) * 1.12);
  assert.ok(loft.ball.verticalVelocity > 0);
});

test('an untouched manual loft settles on the first landing without a long skid', () => {
  const { api, ball, pass } = launch('loft', .18);
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
  const landing = api.simulationBallLandingSeconds(ball);
  const firstTouch = api.predictSimulationBall(ball, landing);
  const stop = api.predictSimulationBall(ball, landing + 30);
  const roll = Math.hypot(stop.position.x - firstTouch.position.x, stop.position.y - firstTouch.position.y);
  assert.equal(firstTouch.height, 0);
  assert.ok(Math.hypot(firstTouch.velocity.x, firstTouch.velocity.y) < speed * .58);
  assert.ok(roll < 18, `untouched loft skids ${roll.toFixed(1)} m after landing (${pass.distance.toFixed(1)} m delivery)`);
  assert.equal(Math.hypot(stop.velocity.x, stop.velocity.y), 0);
});

test('the career match step applies loft landing damping, not just the trajectory predictor', () => {
  const { api, sim, ball } = launch('loft', .18);
  const initialSpeed = Math.hypot(ball.velocity.x, ball.velocity.y);
  for (const player of sim.teams.flatMap(team => team.players)) player.position = { x: -28, y: 23 };
  api.captureSimulationPlayerPositions(sim);
  const step = api.MATCH_SIM_DATA.clock.stepSeconds;
  const steps = Math.ceil(api.simulationBallLandingSeconds(ball) / step);
  for (let index = 0; index < steps; index++) {
    sim.time += step;
    sim.tick++;
    api.advanceSimulationFreeBall(sim);
  }
  assert.equal(ball.height, 0);
  assert.equal(ball.ownerId, null);
  assert.ok(Math.hypot(ball.velocity.x, ball.velocity.y) < initialSpeed * .58);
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
      const landing = api.predictSimulationBall(ball,api.simulationBallLandingSeconds(ball));
      assert.ok(Math.hypot(landing.velocity.x,landing.velocity.y) < initial * .58,'AI loft loses the same energy at landing');
    } else {
      const stop = api.predictSimulationBall(ball,30);
      assert.ok(Math.hypot(stop.position.x-option.fromPos.x,stop.position.y-option.fromPos.y) <= option.distance + 12.01,'AI normal pass has a bounded runout');
    }
  }
});
