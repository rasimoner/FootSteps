const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');
const { strikeFixture } = require('./support/strike.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { mark: { radiusMetres, screenEdge } } = require('../src/data/player-passes.json');

/* While the pass button is down a bow lies on the grass before the man the ball will go to, and its colour says what will become of it. */
const PHONES = { upright: 390 / 844, sideways: 844 / 390 };

// The passer has one man 14 m ahead of him; everybody else is far away. `opponent` stands where the scene puts him.
function pairOf({ opponent = null, line = 40 } = {}) {
  const career = careerGame('touch'), { simulation, session } = career, [home, away] = simulation.teams, { direction } = home, passer = giveBall(career, { x: 0 });
  const mates = home.players.filter(player => player !== passer), man = mates.at(-1);
  for (const [index, mate] of mates.entries()) Object.assign(mate, { position: { x: -45 * direction, y: -28 + index * 5 }, velocity: { x: 0, y: 0 } });
  for (const [index, rival] of away.players.entries()) Object.assign(rival, { position: { x: line * direction, y: -28 + index * 5 }, velocity: { x: 0, y: 0 } });
  Object.assign(man, { position: { x: 14 * direction, y: 2 }, velocity: { x: 0, y: 0 } });
  if (opponent) away.players.at(-1).position = { x: opponent.x * direction, y: opponent.y };
  return { ...career, session, man, passer };
}

const heldPass = scene => { scene.press('pass'); scene.step(2); return scene.session.meantPass; };

test('nothing is marked before the button is down, and the man he passes to as long as it is', () => {
  const scene = pairOf();
  scene.step();
  assert.equal(scene.session.meantPass, null);
  assert.equal(heldPass(scene).receiverId, scene.man.id);
});

for (const [outlook, others] of [['open', {}], ['closed', { opponent: { x: 7, y: 2 } }], ['offside', { line: 5 }]]) test(`the outlook of a pass is ${outlook}`, () => {
  assert.equal(heldPass(pairOf(others)).outlook, outlook);
});

/* One picture of the match with the mark drawn into it, as the phone shows it. */
async function pictureOf(phone, { manAt = { x: 6, y: 3 }, ballAt = { x: 0, y: 0 } } = {}) {
  const view = await bundleModules(['pass-mark.js', 'tv-camera.js', 'scene-frame.js', 'playback-frames.js']), { PerspectiveCamera, Vector3 } = await import('three');
  const { simulation, team, carrier } = strikeFixture({ position: ballAt }), man = team.players.find(({ id }) => id !== carrier.id);
  man.position = manAt;
  const frame = view.sampleSimulationScene({ frame: { ...view.captureSimulationFrame(simulation), phase: 'playing' }, accumulatorSeconds: 0 }, { immediate: true }), camera = new PerspectiveCamera(46, PHONES[phone], 0.1, 400);
  view.followBall(camera, { x: ballAt.x, z: ballAt.y, time: Infinity, full: true }, frame);
  const { mark, points, isShown } = drawnMark(view), draw = (meantPass, ball = simulation.ball) => mark.draw({ frame, camera }, { simulation: { ball }, meantPass, waiting: null });
  const feet = new Vector3(man.position.x, 0, man.position.y).project(camera), beside = new Vector3(man.position.x + radiusMetres, 0, man.position.y).project(camera);
  return { man, draw, points, isShown, feet, farthest: Math.hypot(beside.x - feet.x, beside.y - feet.y) };
}

function drawnMark(view) {
  let isHidden = true, points = '';
  const svg = { dataset: {}, toggleAttribute(_, on) { isHidden = on; }, querySelectorAll: () => [{ setAttribute(_, value) { points = value; } }] };
  const mark = view.createPassMark({ insertAdjacentHTML() {}, querySelector: () => svg });
  return { mark, isShown: () => !isHidden, points: () => points.split(' ').map(pair => pair.split(',').map(Number)).map(([x, y]) => ({ x, y: -y })) };
}

const middleOf = points => points[Math.floor(points.length / 2)];

for (const phone of Object.keys(PHONES)) test(`the bow lies before his feet, phone ${phone}`, async () => {
  const { man, draw, points, isShown, feet, farthest } = await pictureOf(phone);
  draw({ receiverId: man.id, outlook: 'open' });
  assert.ok(isShown());
  assert.ok(middleOf(points()).y < feet.y, 'nearer to the eye than he is');
  assert.ok(points().every(({ x, y }) => Math.hypot(x - feet.x, y - feet.y) < farthest * 2), 'and close to him');
});

test('a man out of the picture has his bow at the edge', async () => {
  const { man, draw, points } = await pictureOf('upright', { manAt: { x: -50, y: 30 } });
  draw({ receiverId: man.id, outlook: 'tight' });
  const { x, y } = middleOf(points());
  assert.ok(Math.abs(x) < 1.1 && Math.abs(y) < 1.1 && Math.max(Math.abs(x), Math.abs(y)) > screenEdge - 0.1, `at ${x.toFixed(2)}, ${y.toFixed(2)}`);
});

for (const phone of Object.keys(PHONES)) test(`a man behind the eye has a bow of the usual size at the lower edge, phone ${phone}`, async () => {
  const { man, draw, points } = await pictureOf(phone, { ballAt: { x: 0, y: -25 }, manAt: { x: 1, y: 25 } });
  draw({ receiverId: man.id, outlook: 'open' });
  const { y } = middleOf(points()), xs = points().map(({ x }) => x);
  assert.ok(y < -screenEdge + 0.05 && y > -1.1, `at ${y.toFixed(2)}`);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 0.5, 'not right across the picture');
});

test('the bow stays while the ball is on its way to him, and goes when he has it', async () => {
  const { man, draw, isShown } = await pictureOf('sideways'), onItsWay = { flight: { toId: man.id } };
  draw(null, onItsWay);
  assert.ok(!isShown(), 'a pass that nobody has asked for has none');
  draw({ receiverId: man.id, outlook: 'open' });
  draw(null, onItsWay);
  assert.ok(isShown());
  draw(null, { ownerId: man.id });
  assert.ok(!isShown());
});
