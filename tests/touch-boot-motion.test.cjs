const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, placeReceiver, manualControl } = require('./support/strike.cjs');
const { filmStrike, bootDistance } = require('./support/strike-film.cjs');

/* From the middle of the ball to the bones of the boot: its radius, and the 10 cm the toes reach beyond their joint.
   A touch lasts one picture, but the boot has to get there. It reaches at most a metre in a tenth of a
   second: 10 m/s on average, on top of what the running leg does itself. */
const PICTURE_SECONDS = 0.016, KICKED_METRES_PER_SECOND = 0.4, FEWEST_TOUCHES = 3, BOOT_SPEED = 16, TOUCH_DISTANCE = 0.25, RECEIVING_DISTANCE = 0.4, REACHED_SECONDS = 0.15;
// Whoever sprints knocks the ball on and touches it less often.
const DRIBBLE_STEPS = 30, RUN_STEPS = 55, RUN_FROM_METRES = -32;
const fromBody = (picture, bone) => picture[bone].clone().sub(picture.root.clone().setY(0));

function assertNoSnap(pictures) {
  for (let index = 2; index < pictures.length; index++) for (const side of ['Left', 'Right']) {
    const moved = fromBody(pictures[index], side).distanceTo(fromBody(pictures[index - 1], side));
    assert.ok(moved <= BOOT_SPEED * PICTURE_SECONDS, `the ${side} boot goes ${moved.toFixed(2)} m in one picture at ${pictures[index].time.toFixed(3)} s`);
  }
}

// Between two pictures a rolling ball loses next to nothing: whatever else it does, a boot has made it do.
function touchesOf(pictures) {
  const velocities = pictures.slice(1).map(({ ball }, index) => ball.clone().sub(pictures[index].ball).setY(0).divideScalar(PICTURE_SECONDS));
  return pictures.slice(1, -1).filter((_, index) => velocities[index + 1].distanceTo(velocities[index]) > KICKED_METRES_PER_SECOND);
}

function assertBootAtBall(touches, scene) {
  assert.ok(touches.length >= FEWEST_TOUCHES, `the ball is touched ${touches.length} times`);
  for (const picture of touches) {
    const gap = Math.min(...['Left', 'Right'].map(side => bootDistance(picture, side, scene)));
    assert.ok(gap <= TOUCH_DISTANCE, `the ball is touched at ${picture.time.toFixed(2)} s with the nearest boot ${gap.toFixed(2)} m away`);
  }
}

for (const speed of [2, 5, 8]) for (const turn of [0, 0.04, -0.04]) test(`dribbling at ${speed} m/s, turning ${turn} a step: the boot goes to the ball for every touch`, async () => {
  const fixture = strikeFixture({ position: { x: RUN_FROM_METRES, y: 0 }, speed }), run = speed > 5;
  const controls = Array.from({ length: run ? RUN_STEPS : DRIBBLE_STEPS }, (_, step) => manualControl(fixture, { run, stick: { x: Math.cos(turn * step), y: Math.sin(turn * step), strength: speed / 8 } }));
  const { pictures, scene } = await filmStrike(fixture, controls, { pictureSeconds: PICTURE_SECONDS });
  assertNoSnap(pictures);
  assertBootAtBall(touchesOf(pictures), scene);
});

for (const bearing of [0, 1.2, -2]) test(`a ball played to him from ${bearing} rad: the boot goes out to it`, async () => {
  const fixture = strikeFixture(), { simulation, carrier } = fixture, passer = placeReceiver(fixture, { bearing, distance: 9 });
  fixture.api.placeSimulationBall(simulation, { teamId: fixture.team.id, ownerId: passer.id, position: { x: passer.position.x, y: passer.position.y } });
  const pass = manualControl({ carrier: passer }, { action: 'pass', receiver: carrier, request: { action: 'pass', power: 0.5, x: 1, y: 0 } });
  const film = await filmStrike(fixture, [pass, ...Array(25).fill(undefined)], { pictureSeconds: PICTURE_SECONDS });
  const touches = simulation.events.filter(event => event.type === 'firstTouch' && event.toId === carrier.id).map(event => event.time);
  assertNoSnap(film.pictures.filter(picture => picture.time < touches[0] + 0.3));
  // He takes the ball a metre in front of him, further than a leg reaches: the boot is out there, not under him, and the ball rolls on to it.
  const reached = film.pictures.filter(picture => picture.time >= touches[0] && picture.time < touches[0] + REACHED_SECONDS);
  const gap = Math.min(...reached.flatMap(picture => ['Left', 'Right'].map(side => bootDistance(picture, side, film.scene))));
  assert.ok(gap <= RECEIVING_DISTANCE, `the nearest boot stays ${gap.toFixed(2)} m from the ball`);
});
