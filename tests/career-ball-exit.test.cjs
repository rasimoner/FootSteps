const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function exitFrom(position, velocity) {
  const game = loadGame({ quiet: true });
  game.run("S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView('3d')");
  const { api } = game, simulation = api.M.simulation;
  api.placeSimulationBall(simulation, { position, velocity, teamId: 'user' });
  const previousFrame = api.captureSimulationFrame(simulation);
  const step = api.MATCH_SIM_DATA.clock.stepSeconds;
  simulation.tick++;
  simulation.time += step;
  simulation.physicsTime += step;
  api.advanceSimulationFreeBall(simulation);
  const frame = api.captureSimulationFrame(simulation);
  return { api, simulation, frame, previousFrame, exitTime: simulation.events.find(event => event.type === 'ballOut').time };
}

function sceneAt(match, elapsed) {
  const { api, frame, exitTime } = match;
  return api.sampleSimulationScene({ frame: { ...frame, physicsTime: exitTime + elapsed } }, { immediate: true });
}

test('a ball rolling out toward the far boards continues outside the line; the restart stays on the line', () => {
  const match = exitFrom({ x: 0, y: -33.93 }, { x: 0, y: -16 });
  const { api, simulation, frame } = match;
  assert.equal(simulation.ball.restart.kind, 'throwIn');
  assert.equal(simulation.ball.position.y, -34);
  const before = JSON.stringify(api.snapshotSimulation(simulation));
  assert.ok(sceneAt(match, .05).ball.position.z < -34.5, 'only the mesh rolls past the line');
  assert.ok(sceneAt(match, .14).ball.position.z < -35.8, 'motion reaches the visible advertising boards');
  assert.ok(sceneAt(match, .24).ball.position.z > sceneAt(match, .14).ball.position.z, 'the mesh rebounds toward the pitch');
  assert.equal(sceneAt(match, 1).ball.position.z, -34);
  assert.equal(sceneAt({ ...match, frame: { ...frame, ball: { ...frame.ball, heldBy: 3 } } }, .05).ball.position.z, -34,
    'a ready taker is never hidden behind the exit shot');
  assert.equal(JSON.stringify(api.snapshotSimulation(simulation)), before, 'presentation never mutates the match');
});

test('a goal kick cut follows the out trajectory but never changes the authoritative restart spot', () => {
  const match = exitFrom({ x: 52.44, y: 11 }, { x: 16, y: 0 });
  assert.equal(match.simulation.ball.restart.kind, 'goalKick');
  assert.ok(sceneAt(match, .12).ball.position.x > 53.5);
  assert.equal(sceneAt(match, 1).ball.position.x, match.simulation.ball.position.x);
});

test('a goal-line exit remains on its outgoing path on the last frame before the goal kick cut', () => {
  const { api, frame, previousFrame, exitTime } = exitFrom({ x: 52.44, y: 11 }, { x: 16, y: 0 });
  const time = exitTime / 2;
  const lastLive = api.sampleSimulationScene({ frame, previousFrame, accumulatorSeconds: time });
  assert.ok(lastLive.ball.position.x > previousFrame.ball.position.x, 'the ball does not jump inward before crossing');
  assert.ok(lastLive.ball.position.x < 52.5);
});
