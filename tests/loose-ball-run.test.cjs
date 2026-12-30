/* The player steers his man at a ball that nobody has. A thumb shows where the ball is now, and not quite: he runs to where he meets it and takes it. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab } = require('./support/lab.cjs');
const { strikeFixture } = require('./support/strike.cjs');

const RADIANS = Math.PI / 180, STEPS = 45, STEPS_BETWEEN_CORRECTIONS = 4, AT_IT_METRES = 1.1, PAST_IT_METRES = 0.3;
const metres = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);
const loaded = loadLab().api;

// One of the opponents has last touched it; the player's man stands in the middle of the pitch and runs `speed` along it already.
function looseBall({ position, velocity, speed = 0 }) {
  const { api, simulation, team, carrier: man } = strikeFixture({ api: loaded, speed }), rivals = simulation.teams.find(({ id }) => id !== team.id);
  api.placeSimulationBall(simulation, { teamId: rivals.id, position, velocity });
  return { api, simulation, man, rivals };
}

const controlOf = ({ man }, stick, more = {}) => ({ playerId: man.id, stick: { strength: 1, ...stick }, run: false, derby: true, career: true, defend: true, touchSteering: true, runner: null, ...more });

function towards({ simulation: { ball }, man }, offDegrees = 0) {
  const way = Math.atan2(ball.position.y - man.position.y, ball.position.x - man.position.x) + offDegrees * RADIANS;
  return { x: Math.cos(way), y: Math.sin(way) };
}

function chase(scene, { offDegrees, run }) {
  const { api, simulation, man } = scene, { ball } = simulation;
  let stick, nearest = Infinity;
  for (let step = 0; step < STEPS && ball.ownerId == null && !ball.restart; step++) {
    const corrections = step / STEPS_BETWEEN_CORRECTIONS;
    if (Number.isInteger(corrections)) stick = towards(scene, corrections % 2 ? -offDegrees : offDegrees);
    api.stepSimulation(simulation, undefined, controlOf(scene, stick, { run }));
    const away = metres(man.position, ball.position);
    nearest = Math.min(nearest, away);
    if (ball.ownerId == null && nearest <= AT_IT_METRES && away > nearest + PAST_IT_METRES) return 'runs past it';
  }
  return ball.ownerId === man.id ? 'has it' : 'does not get it';
}

const WAYS = [0, 45, 90, 135, 180, -90].map(degrees => degrees * RADIANS);
for (const run of [false, true]) test(`he ${run ? 'sprints' : 'runs'} at a ball that rolls by and takes it, by a thumb that is up to 15 degrees off`, () => {
  for (const speed of [1, 3, 4, 5]) for (const way of WAYS) for (const offDegrees of [0, 8, 15]) {
    const scene = looseBall({ position: { x: 6, y: 3 }, velocity: { x: Math.cos(way) * speed, y: Math.sin(way) * speed }, speed: 4 });
    assert.equal(chase(scene, { offDegrees, run }), 'has it', `a ball of ${speed} m/s at ${Math.round(way / RADIANS)} degrees, the thumb ${offDegrees} off`);
  }
});

test('a stick that shows somewhere else is left alone', () => {
  for (const degrees of [60, -60, 120, 180]) {
    const scene = looseBall({ position: { x: 6, y: 0 }, velocity: { x: 0, y: 0 } }), { api, simulation, man } = scene, way = degrees * RADIANS;
    for (let step = 0; step < 10; step++) api.stepSimulation(simulation, undefined, controlOf(scene, { x: Math.cos(way), y: Math.sin(way) }));
    const went = Math.atan2(man.position.y, man.position.x);
    assert.ok(Math.cos(went - way) > 0.99, `${degrees} degrees: he goes ${Math.round(went / RADIANS)}`);
  }
});

test('an opponent who is there first has it all the same', () => {
  const scene = looseBall({ position: { x: 8, y: 0 }, velocity: { x: 0, y: 0 } }), [, , , rival] = scene.rivals.players;
  Object.assign(rival, { position: { x: 9.5, y: 0 }, target: { x: 9.5, y: 0 } });
  chase(scene, { offDegrees: 0, run: true });
  assert.equal(scene.simulation.ball.ownerId, rival.id);
});

test("on the way to a team-mate's pass he goes as he is steered", () => {
  const scene = looseBall({ position: { x: 10, y: 6 }, velocity: { x: 0, y: -8 } }), { api, simulation, man } = scene, [, , , , , mate] = simulation.teams[0].players;
  simulation.ball.flight = { teamId: man.teamId, fromId: mate.id, toId: mate.id, target: { x: 10, y: -10 }, launchTick: simulation.tick, eventIndex: 0 };
  api.steerManualPlayer(simulation, controlOf(scene, towards(scene), { defend: false }));
  assert.ok(Math.abs(Math.atan2(man.target.y - man.position.y, man.target.x - man.position.x) - Math.atan2(6, 10)) < 1e-6);
});
