const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture, plain } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

/* What the physics of the ball come to in a match: a placed shot goes round the keeper, a ball in the air of an older save still comes down
   where it was going to, and the drawn ball is where the match has it and turns as it does there. */
const STEP = 0.1, LOOSE_STEPS = 20, GOAL_LINE = 52.5, { api } = loadGame({ quiet: true });

function shootingFixture({ direction = 1, keeperAside = 0 } = {}) {
  const { input } = labFixture({ seed: 5 });
  Object.assign(input, { match: false, durationSeconds: 420 });
  input.teams.forEach((team, index) => { team.direction = index ? -direction : direction; });
  const simulation = api.createSimulation(input), [team, others] = simulation.teams, shooter = team.players.at(-1), keeper = others.players.find(({ slot }) => slot === 'GK');
  for (const player of simulation.teams.flatMap(({ players }) => players)) player.position = { x: -30 * direction, y: 28 };
  Object.assign(shooter, { position: { x: 38 * direction, y: 0 }, heading: direction > 0 ? 0 : Math.PI });
  Object.assign(shooter.attributes, { technique: 90, finishing: 90, composure: 90 });
  // Seen by the shooter, his right is where y grows if he attacks that way, and falls if he attacks the other.
  keeper.position = { x: 51 * direction, y: keeperAside * direction };
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: shooter.id, position: { x: 38.35 * direction, y: 0 } });
  return { simulation, shooter, target: { x: GOAL_LINE * direction, y: 0, height: 1 } };
}

for (const direction of [-1, 1]) test(`a placed shot is struck so that it bends round the side the keeper stands on, direction ${direction}`, () => {
  for (const [keeperAside, bends] of [[-1.5, 'left'], [1.5, 'right']]) {
    const { simulation, shooter, target } = shootingFixture({ direction, keeperAside });
    assert.equal(api.curlRoundKeeper(simulation, shooter, { style: 'placed', target }), bends);
    assert.equal(api.curlRoundKeeper(simulation, shooter, { style: 'drive', target }), null, 'no other shot is meant to bend');
  }
});

test('the inside of the boot takes a placed shot round and into the same spot, the better the man the farther round', () => {
  const asideAt = (technique, foot) => {
    const { simulation, shooter, target } = shootingFixture();
    shooter.attributes.technique = technique;
    const flight = api.flawlessShotFlight(simulation, shooter, { target, style: 'placed', power: 19, strike: { technique: 'inside', foot } });
    const seconds = api.simulationBallSecondsToLine(flight, GOAL_LINE), arrives = api.predictSimulationBall(flight, seconds).position;
    assert.ok(Math.abs(arrives.y - target.y) < 0.05, 'it comes in where he aims');
    return api.predictSimulationBall(flight, seconds / 2).position.y;
  };
  assert.ok(asideAt(90, 'Right') > 0.1, 'with the right foot it goes out to the right first');
  assert.ok(asideAt(90, 'Left') < -0.1);
  assert.ok(asideAt(90, 'Right') > asideAt(40, 'Right'));
});

test('a ball in the air of a match saved before balls spun comes down where and when it was going to', () => {
  const ball = { position: { x: -10, y: 3 }, velocity: { x: 15, y: -4 }, height: 2, verticalVelocity: 9 };
  const seconds = (9 + Math.sqrt(81 + 2 * 9.81 * 2)) / 9.81, moved = { ...plain(ball), shot: { curveAcceleration: 0 } };
  assert.equal(api.relaunchSavedBall(moved), true);
  assert.deepEqual(plain([moved.position, moved.height]), [ball.position, ball.height], 'it is where it was');
  assert.ok(Math.abs(api.simulationBallLandingSeconds(moved) - seconds) < 0.03);
  const { position } = api.predictSimulationBall(moved, seconds);
  assert.ok(Math.hypot(position.x - (-10 + 15 * seconds), position.y - (3 - 4 * seconds)) < 0.2);
  assert.equal('curveAcceleration' in moved.shot, false);
  assert.equal(api.relaunchSavedBall(moved), false, 'and once is enough');
});

test('a ball that rolls in an older save rolls on just the same', () => {
  const ball = { position: { x: 0, y: 0 }, velocity: { x: 6, y: 0 }, height: 0, verticalVelocity: 0 };
  api.relaunchSavedBall(ball);
  assert.deepEqual(plain(ball.velocity), { x: 6, y: 0 });
  assert.deepEqual(plain(ball.spin), plain(api.rollingSpin(ball.velocity)));
});

// A loose ball flying, bouncing and rolling, and what the phone draws of it.
async function drawnFlight() {
  const { simulation } = shootingFixture(), { actors, runtime, THREE, api: view } = await sceneFixture(), pictures = [];
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial()), shadow = mesh.clone(), drawnBall = view.createSimulationBallView(mesh, shadow, { runtime });
  Object.assign(simulation.ball, api.struck({ position: { x: -20, y: 0 }, height: 0.3 }, { velocity: { x: 11, y: 2 }, verticalVelocity: 3 }, { right: 0.015, above: 0.01 }), { ownerId: null, excludedId: null });
  let previousFrame = plain(api.captureSimulationFrame(simulation));
  for (let step = 0; step < LOOSE_STEPS; step++) {
    const before = plain(simulation.ball);
    simulation.tick++; simulation.time += STEP; simulation.physicsTime += STEP;
    api.advanceSimulationFreeBall(simulation);
    const frame = plain(api.captureSimulationFrame(simulation));
    for (let part = 1; part <= 6; part++) {
      drawnBall.apply(actors.apply(api.careerScenePicture(api.sampleSimulationScene({ frame, previousFrame, accumulatorSeconds: part / 6 * STEP }), null)));
      pictures.push({ place: mesh.position.clone(), turn: mesh.quaternion.clone(), engine: api.predictSimulationBall(before, part / 6 * STEP) });
    }
    previousFrame = frame;
  }
  return { THREE, pictures };
}

test('the drawn ball is where the match has it, never in the grass, and turns as it does there', async () => {
  const { THREE, pictures } = await drawnFlight(), { radius } = api.MATCH_SIM_DATA.ball;
  assert.ok(pictures.some(({ engine }) => engine.height > 0.6) && pictures.some(({ engine }) => engine.height === 0), 'it flies and it rolls');
  for (const { place, engine } of pictures) {
    assert.ok(Math.hypot(place.x - engine.position.x, place.y - engine.height - radius, place.z - engine.position.y) < 0.02, 'drawn and played at one place');
    assert.ok(place.y >= radius - 1e-6, 'its underside stays on the grass');
  }
  pictures.slice(1).forEach(({ turn, engine }, index) => {
    const turned = 2 * Math.acos(Math.min(1, Math.abs(turn.clone().multiply(pictures[index].turn.clone().invert()).w))), { x, y, up } = engine.spin;
    const asked = Math.hypot(x, y, up) * STEP / 6, shown = Math.abs(THREE.MathUtils.euclideanModulo(asked + Math.PI, 2 * Math.PI) - Math.PI);
    assert.ok(Math.abs(turned - shown) < 0.35, `turned by ${turned.toFixed(2)}, not ${shown.toFixed(2)}`);
  });
});
