const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { pitch } = require('../src/data/match-sim.json');
const { cornerCamera, penaltyCamera } = require('../src/data/match-sim-view.json');

/* Behind the player's own corner and penalty: what has to be seen, and how the camera gets back to the one he has chosen. */
const LINE = pitch.length / 2, TOUCHLINE = pitch.width / 2, UPRIGHT = { aspect: 390 / 844, clearOf: -.42 }, SIDEWAYS = { aspect: 844 / 390, clearOf: -.72 };
const loadCameras = () => Promise.all([bundleModules(['corner-camera.js', 'career-field-camera.js', 'scene-camera.js', 'career-screen-direction.js']), import('three')]);

function ownRestart(kind, { direction, side = 1 }) {
  const spot = kind === 'corner' ? { x: (LINE - .5) * direction, y: (TOUCHLINE - .5) * side } : { x: (LINE - 11) * direction, y: 0 };
  const taker = { id: 'p', teamId: 'user', direction, position: { x: spot.x, y: 0, z: spot.y } };
  return { phase: 'playing', players: [taker], contacts: [], ball: { ownerId: null, teamId: 'user', velocity: { x: 0, z: 0 }, position: { x: spot.x, y: .11, z: spot.y }, restart: { kind, teamId: 'user', takerId: 'p', position: spot } } };
}

function seenThrough(shot, aspect, { PerspectiveCamera, Vector3 }) {
  const camera = new PerspectiveCamera(shot.fov, aspect, .1, 400);
  camera.position.copy(shot.position);
  camera.lookAt(shot.look);
  camera.updateMatrixWorld();
  return (x, y, z) => new Vector3(x, y, z).project(camera);
}

const isInPicture = ({ x, y, z }) => Math.abs(x) < 1 && Math.abs(y) < 1 && z < 1;

for (const direction of [-1, 1]) for (const side of [-1, 1]) for (const [name, { aspect, clearOf }] of Object.entries({ UPRIGHT, SIDEWAYS })) {
  test(`own corner, attack ${direction}, side ${side}, ${name}: the ball is above the buttons and goal and area are seen`, async () => {
    const [cameras, three] = await loadCameras(), frame = ownRestart('corner', { direction, side }), { x, z } = frame.ball.position;
    const shot = cameras.manualCornerCameraShot(frame, { teamId: 'user', aspect, waiting: true }), see = seenThrough(shot, aspect, three), ball = see(x, .11, z);
    assert.ok(Math.abs(shot.position.z) > Math.abs(z), 'it stands behind the ball');
    assert.ok(ball.y > clearOf && Math.abs(ball.x) < .6, `the ball stands at ${ball.x.toFixed(2)}, ${ball.y.toFixed(2)}`);
    for (const point of [[LINE * direction, 2.44, -3.66], [LINE * direction, 2.44, 3.66], [(LINE - 11) * direction, 0, 0], [(LINE - 5.5) * direction, 1, 9 * side]]) assert.ok(isInPicture(see(...point)), `${point} is in the picture`);
    assert.equal(cameras.manualCornerCameraShot(frame, { teamId: 'away', aspect, waiting: true }), null, 'not at a corner of the other team');
  });
}

for (const aspect of [UPRIGHT.aspect, SIDEWAYS.aspect]) test(`a penalty keeps the ball above the buttons at ${aspect.toFixed(2)}`, async () => {
  const [cameras, three] = await loadCameras(), frame = ownRestart('penalty', { direction: 1 }), { x } = frame.ball.position;
  assert.ok(seenThrough(cameras.manualPenaltyCameraShot(frame, { teamId: 'user', aspect }), aspect, three)(x, .11, 0).y > -.55);
});

for (const [kind, side, { returnSeconds }] of [['corner', 1, cornerCamera], ['penalty', 1, penaltyCamera]]) for (const { aspect } of [UPRIGHT, SIDEWAYS]) {
  test(`from behind the ${kind} (${side}, ${aspect.toFixed(2)}) the camera follows the ball and is at the chosen view after ${returnSeconds} s`, async () => {
    const [cameras, three] = await loadCameras(), flight = returningFlight(cameras, three, { frame: ownRestart(kind, { direction: -1, side }), aspect });
    assert.ok(returnSeconds >= 1 && returnSeconds <= 1.5);
    const steps = flight.play(returnSeconds);
    for (const { ball, turned, moved } of steps) {
      assert.ok(isInPicture(ball), `the ball stays in the picture: ${ball.x.toFixed(2)}, ${ball.y.toFixed(2)}`);
      assert.ok(turned < 5 && moved < 2.5, `without a jerk: ${turned.toFixed(1)}° and ${moved.toFixed(1)} m in one picture`);
    }
    assert.ok(steps.at(-1).metresToChosen < .01, 'and it ends where the chosen camera stands');
  });
}

// The ball flies to the middle of the area at the pace of a cross while the camera is on its way back to the broadcast view.
function returningFlight(cameras, { PerspectiveCamera, Vector3, MathUtils }, { frame, aspect }) {
  const field = cameras.createCareerFieldCamera(), [camera, chosen] = [1, 2].map(() => new PerspectiveCamera(40, aspect, .1, 400)), seconds = 1 / 60;
  const view = (eye, lens) => ({ camera: eye, aspect, lens, broadcast: { cut() {} }, seconds, tvLook: new Vector3(), mode: 'tv', freeKickAim: 0 }), lens = { x: 0, z: 0, time: Infinity, full: true }, plain = { ...lens };
  const other = cameras.createCareerFieldCamera(), control = { manual: true, team: { id: 'user' }, waiting: frame.ball.restart.kind };
  const way = new Vector3((LINE - 8) * Math.sign(frame.ball.position.x), 1.5, 0).sub(new Vector3().copy(frame.ball.position)).normalize().multiplyScalar(20);
  field.update(frame, control, view(camera, lens));
  function step(time) {
    const from = camera.position.clone(), looked = camera.getWorldDirection(new Vector3()), position = new Vector3().copy(frame.ball.position).addScaledVector(way, Math.min(time, 1));
    const now = { ...frame, physicsTime: time, ball: { ...frame.ball, position, velocity: way, restart: null } };
    field.update(now, { ...control, waiting: null }, view(camera, lens));
    other.update(now, { ...control, waiting: null }, view(chosen, plain));
    return { ball: position.clone().project(camera), turned: MathUtils.radToDeg(looked.angleTo(camera.getWorldDirection(new Vector3()))), moved: camera.position.distanceTo(from), metresToChosen: camera.position.distanceTo(chosen.position) };
  }
  return { play: length => Array.from({ length: Math.ceil(length / seconds) + 1 }, (_, index) => step((index + 1) * seconds)) };
}

test('behind a corner the thumb means the picture: up is the far post, towards the goal the near one', async () => {
  const [{ manualCornerCameraShot, directionAcrossThePitch, sideLookedFrom }, three] = await loadCameras();
  for (const direction of [-1, 1]) for (const side of [-1, 1]) {
    const frame = ownRestart('corner', { direction, side }), shot = manualCornerCameraShot(frame, { teamId: 'user', aspect: 2, waiting: true }), camera = new three.PerspectiveCamera(shot.fov, 2);
    camera.position.copy(shot.position);
    camera.lookAt(shot.look);
    camera.updateMatrixWorld();
    const goalIsRight = new three.Vector3(LINE * direction, 0, 0).project(camera).x > new three.Vector3((LINE - 11) * direction, 0, 0).project(camera).x;
    const from = sideLookedFrom(camera), up = directionAcrossThePitch({ x: 0, y: -1 }, from), toGoal = directionAcrossThePitch({ x: goalIsRight ? 1 : -1, y: 0 }, from);
    assert.equal(Math.sign(up.y), -side, 'up is away from him, over the pitch');
    assert.equal(Math.sign(toGoal.x), direction, 'aside is along the touchline to the goal line');
  }
});
