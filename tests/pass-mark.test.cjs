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
  const { mark, arrow, points, isShown } = drawnMark(view), draw = (meantPass, ball = simulation.ball, waiting = null) => mark.draw({ frame, camera }, { simulation: { ball }, meantPass, waiting });
  const feet = new Vector3(man.position.x, 0, man.position.y).project(camera), beside = new Vector3(man.position.x + radiusMetres, 0, man.position.y).project(camera);
  return { man, draw, arrow, points, isShown, feet, farthest: Math.hypot(beside.x - feet.x, beside.y - feet.y) };
}

function drawnMark(view) {
  let points = '';
  const bow = { dataset: {}, toggleAttribute(_, on) { bow.isHidden = on; }, querySelectorAll: () => [{ setAttribute(_, value) { points = value; } }] }, arrow = { dataset: {}, style: {}, toggleAttribute(_, on) { arrow.isHidden = on; } };
  const mark = view.createPassMark({ insertAdjacentHTML() {}, querySelector: name => name.includes('arrow') ? arrow : bow });
  return { mark, arrow, isShown: () => !bow.isHidden, points: () => points.split(' ').map(pair => pair.split(',').map(Number)).map(([x, y]) => ({ x, y: -y })) };
}

const middleOf = points => points[Math.floor(points.length / 2)];

for (const phone of Object.keys(PHONES)) test(`the bow lies before his feet, phone ${phone}`, async () => {
  const { man, draw, points, isShown, feet, farthest } = await pictureOf(phone);
  draw({ receiverId: man.id, outlook: 'open' });
  assert.ok(isShown());
  assert.ok(middleOf(points()).y < feet.y, 'nearer to the eye than he is');
  assert.ok(points().every(({ x, y }) => Math.hypot(x - feet.x, y - feet.y) < farthest * 2), 'and close to him');
});

// Where the arrow stands, seen from the middle of the picture (-1 to 1, up is positive), and which way it points.
const arrowOf = ({ style }) => ({ x: parseFloat(style.left) / 50 - 1, y: 1 - parseFloat(style.top) / 50, turned: parseFloat(style.rotate) });

for (const phone of Object.keys(PHONES)) for (const [where, scene, points] of [
  ['far to the left', { ballAt: { x: 0, y: 0 }, manAt: { x: -40, y: 12 } }, ({ x, turned }) => x < -screenEdge + 0.05 && Math.abs(turned) > 90],
  ['far to the right', { ballAt: { x: 0, y: 0 }, manAt: { x: 40, y: 12 } }, ({ x, turned }) => x > screenEdge - 0.05 && Math.abs(turned) < 90],
  ['behind the eye', { ballAt: { x: 0, y: -25 }, manAt: { x: 1, y: 25 } }, ({ y, turned }) => y < -screenEdge + 0.05 && turned > 45 && turned < 135],
]) test(`a man out of the picture, ${where}, has a small arrow at the edge instead of the bow, phone ${phone}`, async () => {
  const { man, draw, arrow, isShown } = await pictureOf(phone, scene);
  draw({ receiverId: man.id, outlook: 'tight' });
  assert.ok(!isShown() && !arrow.isHidden);
  assert.equal(arrow.dataset.outlook, 'tight', 'in the same colour');
  const at = arrowOf(arrow);
  assert.ok(Math.max(Math.abs(at.x), Math.abs(at.y)) <= screenEdge + 0.001 && points(at), JSON.stringify(at));
});

test('one whose head is still in the picture has his bow, and no arrow', async () => {
  const { man, draw, arrow, points, isShown } = await pictureOf('upright');
  draw({ receiverId: man.id, outlook: 'open' });
  assert.ok(isShown() && arrow.isHidden);
  assert.ok(Math.max(...points().map(({ x }) => x)) - Math.min(...points().map(({ x }) => x)) < 0.5);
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

test('the man he would throw to or cross the corner to is marked while the match waits for him, and nobody at any other dead ball', async () => {
  const { man, draw, isShown } = await pictureOf(Object.keys(PHONES)[0]), pass = { receiverId: man.id, outlook: 'open' };
  for (const waiting of ['throwIn', 'corner']) {
    draw(pass, undefined, waiting);
    assert.ok(isShown(), waiting);
  }
  draw(pass, undefined, 'goalKick');
  assert.ok(!isShown());
});
