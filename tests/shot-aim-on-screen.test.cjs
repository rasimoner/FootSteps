const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture } = require('./support/strike.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { pitch } = require('../src/data/match-sim.json');
const { playerShot } = require('../src/data/santra.json');

/* On a phone the player points at the goal he sees, and the camera leans that goal over. The ball goes to the part of it his thumb
   points at, and while the shot button is down a ring on the goal shows him which. */
const GOAL_LINE = pitch.length / 2, PHONES = { upright: 390 / 844, sideways: 844 / 390 }, ENDS = { right: 1, left: -1 };
const PLACES = [[12, 0], [9, 10], [9, -10], [4, 13], [4, -13], [16, 12], [16, -12], [18, 3]], SPOTS = [-2.4, 0, 2.4], WITHIN_METRES = 0.05;
const loadView = () => bundleModules(['shot-aim.js', 'shot-aim-ring.js', 'tv-camera.js', 'scene-frame.js', 'playback-frames.js']);

/* The user's man with the ball `out` metres from the goal line and `right` of its middle, and the camera that follows him. */
async function sceneOf({ phone = 'sideways', end = 'right', place: [out, right] }) {
  const view = await loadView(), { PerspectiveCamera, Vector3 } = await import('three');
  const direction = ENDS[end], position = { x: direction * (GOAL_LINE - out), y: direction * right }, fixture = strikeFixture({ position, heading: direction > 0 ? 0 : Math.PI });
  fixture.team.direction = direction;
  const { simulation, team, carrier } = fixture, frame = view.sampleSimulationScene({ frame: view.captureSimulationFrame(simulation), accumulatorSeconds: 0 }, { immediate: true });
  const camera = new PerspectiveCamera(46, PHONES[phone], 0.1, 400), selected = frame.players.find(({ id }) => id === carrier.id);
  view.followBall(camera, { x: 0, z: 0, time: Infinity, full: true }, frame);
  const onScreen = (point, height = 0) => new Vector3(point.x, height, point.y).project(camera);
  return { ...fixture, view, frame, selected, camera, direction, onScreen, session: { simulation, team, selectedId: carrier.id, defending: false, waiting: null } };
}

// The way from the ball to that spot of the goal, as an eye that looks at the screen has it.
function thumbOn({ onScreen, camera, direction, simulation }, right) {
  const ball = onScreen(simulation.ball.position), spot = onScreen({ x: direction * GOAL_LINE, y: direction * right }), way = { x: (spot.x - ball.x) * camera.aspect, y: ball.y - spot.y }, length = Math.hypot(way.x, way.y);
  return { x: way.x / length, y: way.y / length };
}

function ringOf(view) {
  const attributes = { hidden: true }, line = () => ({ points: '', setAttribute(_, points) { this.points = points; } }), outline = line(), way = line();
  const svg = { dataset: {}, querySelectorAll: () => [outline], querySelector: () => way, toggleAttribute(name, on) { attributes[name] = on; } };
  const aim = view.createShotAim({ insertAdjacentHTML() {}, querySelector: () => svg });
  const pointsOf = ({ points }) => points.split(' ').filter(Boolean).map(pair => pair.split(',').map(Number));
  return { aim, svg, isShown: () => !attributes.hidden, corners: () => pointsOf(outline), way: () => pointsOf(way) };
}

const controls = (preparing, pad = { x: 0, y: 0 }) => ({ held: () => preparing, pad: { touchSteering: true, ...pad } });

for (const phone of Object.keys(PHONES)) for (const end of Object.keys(ENDS)) test(`the thumb points at the goal on the screen, phone ${phone}, attacking ${end}`, async () => {
  for (const place of PLACES) {
    const scene = await sceneOf({ phone, end, place }), { aim } = ringOf(scene.view), { api, simulation, carrier, direction } = scene;
    aim.draw(scene, scene.session, controls(null));
    for (const spot of SPOTS) {
      const thumb = thumbOn(scene, spot), input = aim.onScreen({ action: 'shot', power: 0.5, ...thumb });
      const { target } = api.manualShotOption(simulation, carrier, { ...input, ...input.aim });
      assert.ok(Math.abs(target.y * direction - spot) < WITHIN_METRES, `from ${place}: ${(target.y * direction).toFixed(2)} m for ${spot} m`);
      assert.deepEqual([input.x, input.y], [thumb.x, thumb.y], 'he runs on as the stick says');
    }
  }
});

test('the picture matters: read as a map, the same thumb would miss the part of the goal it points at', async () => {
  const scene = await sceneOf({ place: [9, -10] }), stick = thumbOn(scene, 2.4), read = scene.api.manualShotOption(scene.simulation, scene.carrier, { power: 0.5, ...stick });
  assert.ok(read.target.y < 0, 'the other corner');
});

const drawn = (scene, press, pad) => { const ring = ringOf(scene.view); ring.aim.draw(scene, scene.session, controls(press && { action: 'shot', power: 0.4, ...press, ...pad }, pad)); return ring; };
const middleOf = corners => [0, 1].map(axis => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length);
const widthOf = corners => Math.max(...corners.map(([x]) => x)) - Math.min(...corners.map(([x]) => x));

test('the ring is on the goal where the ball is going, and only while the shot button is down', async () => {
  const scene = await sceneOf({ place: [10, 4] });
  assert.equal(drawn(scene, null).isShown(), false);
  for (const spot of SPOTS) {
    const ring = drawn(scene, { power: 0.6 }, thumbOn(scene, spot)), [x, y] = middleOf(ring.corners());
    const goal = scene.onScreen({ x: GOAL_LINE, y: spot }, 1);
    assert.ok(ring.isShown());
    assert.ok(Math.abs(x - goal.x) < 0.03 && Math.abs(-y - goal.y) < 0.12, `${x}, ${-y} for ${goal.x}, ${goal.y}`);
  }
});

test('a placed shot shows the bent way it takes from the ball into the ring, an ordinary one only the ring', async () => {
  const scene = await sceneOf({ place: [12, 9] }), thumb = thumbOn(scene, -2.4), placed = drawn(scene, { power: 0.5, kind: 'placed' }, thumb);
  const way = placed.way(), [first, last] = [way[0], way.at(-1)], ball = scene.onScreen(scene.simulation.ball.position), [x, y] = middleOf(placed.corners());
  assert.ok(Math.hypot(first[0] - ball.x, first[1] + ball.y) < 0.03, 'from the ball');
  assert.ok(Math.hypot(last[0] - x, last[1] - y) < 0.03, 'into the ring');
  const length = Math.hypot(last[0] - first[0], last[1] - first[1]), beside = ([a, b]) => Math.abs((a - first[0]) * (last[1] - first[1]) - (b - first[1]) * (last[0] - first[0])) / length;
  assert.ok(Math.max(...way.map(beside)) > 0.002, 'and not straight there');
  assert.deepEqual(drawn(scene, { power: 0.5 }, thumb).way(), []);
});

test('the ring is larger for a harder shot and turns red when the ball may go over', async () => {
  const scene = await sceneOf({ place: [14, 0] }), thumb = thumbOn(scene, 0), [tap, full] = [0.2, 1].map(power => drawn(scene, { power }, thumb));
  assert.ok(widthOf(full.corners()) > widthOf(tap.corners()));
  assert.deepEqual([tap, full].map(({ svg }) => svg.dataset.over), ['false', 'true']);
});

test('the ring stays on the spot he let go at until the boot meets the ball', async () => {
  const scene = await sceneOf({ place: [14, 0] }), { simulation, carrier } = scene;
  simulation.ball.strike = { playerId: carrier.id, action: 'shot', committedAt: simulation.time, contactAt: simulation.time + 0.2, request: { power: 0.4, x: 1, y: 0 }, target: { x: GOAL_LINE, y: 2 } };
  const [x] = middleOf(drawn(scene, null).corners());
  assert.ok(Math.abs(x - scene.onScreen({ x: GOAL_LINE, y: 2 }, 0.4).x) < 0.03);
});

test('there is no ring for a feint, for a pass, for a ball that is not his yet, or once the pad is cleared', async () => {
  const scene = await sceneOf({ place: [14, 0] });
  assert.equal(drawn(scene, { kind: 'fake' }).isShown(), false);
  assert.equal(drawn(scene, { action: 'pass' }).isShown(), false);
  const ring = drawn(scene, {});
  assert.ok(ring.isShown());
  ring.aim.clear();
  assert.equal(ring.isShown(), false);
  scene.simulation.ball.ownerId = null;
  scene.frame.ball.ownerId = null;
  assert.equal(drawn(scene, {}).isShown(), false);
});

test('a goal beyond the picture has its ring at the edge', async () => {
  const scene = await sceneOf({ phone: 'upright', place: [20, 0] }), [x] = middleOf(drawn(scene, {}, thumbOn(scene, 0)).corners());
  assert.ok(scene.onScreen({ x: GOAL_LINE, y: 0 }).x > 1, 'the goal cannot be seen');
  assert.ok(Math.abs(x - playerShot.ring.screenEdge) < 0.02);
});
