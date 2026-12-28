const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, placeReceiver, manualControl } = require('./support/strike.cjs');
const { filmStrike } = require('./support/strike-film.cjs');

/* How far a boot may travel between two pictures, seen from the body it hangs on.
   - Swinging down: a professional's boot meets the ball at about 20 m/s in a full shot. A pass is drawn back about
     half a metre and has the 0.06 s between button and contact to come down: 8 m/s on average, twice that at the
     ball because the leg keeps gaining speed.
     On the run the leg is wherever the stride has it when he lets go: a third faster still brings it to the ball.
   - Before that: a running leg recovers at up to 8 m/s at this speed; drawing it back must look no faster.
   A boot that is further than this from where it was has not moved there, it has been put there. */
const PICTURE_SECONDS = 0.016, RADIANS = Math.PI / 180, STANDING = 0, RUNNING = 5;
const BOOT_SPEED = { shot: 20, pass: 16, passInStride: 21, drawing: 10 }, DOWNSWING_SECONDS = { shot: 0.12, pass: 0.08 }, FOLLOWED_SECONDS = 0.7;
// A tap leaves a tenth of a second for both ways, so the boot goes back by less than its own length; a pass out of the
// stride leaves less than that. One that goes back the way he came is played while he turns round: the ball lies ahead of
// him, and the boot is over it until it comes back down behind it. So is one he still stands on when he lets go: it has a metre to go.
const DRAWN = { full: 0.3, short: 0.18, inStride: 0.1, offTheGrass: 0.05, turningRound: 0.15 }, STRAIGHT_BACK = 180, STANDING_METRES = 0.01;

// A pass let go of on the run after a wait: the only strike that has to come out of whatever the legs are doing.
const isInStride = ({ type }, { held, speed }) => type === 'pass' && speed === RUNNING && held > 0;

const standsOnIt = (film, { strike }) => film.pictures.findLast(({ time }) => time < strike.beganAt)[strike.foot].y <= STANDING_METRES;

function drawnBackAtLeast(film, event, press) {
  if (press.speed === RUNNING && press.bearing === STRAIGHT_BACK) return DRAWN.turningRound;
  if (isInStride(event, press)) return standsOnIt(film, event) ? DRAWN.offTheGrass : DRAWN.inStride;
  return press.held > 1 ? DRAWN.full : DRAWN.short;
}

function manualRun(fixture, { action, bearing = 0, held = 0, speed, distance = 12 }) {
  const receiver = action === 'pass' ? placeReceiver(fixture, { bearing: bearing * RADIANS, distance }) : null, { direction } = fixture.team;
  const stick = speed ? { x: direction, y: 0, strength: 1 } : undefined, command = { action, receiver, request: { action, power: 0.5, x: direction, y: 0 } };
  const idle = manualControl(fixture, { stick }), hold = manualControl(fixture, { preparing: command, stick }), fire = manualControl(fixture, { ...command, stick });
  return [...Array(4).fill(idle), ...Array(held).fill(hold), fire, ...Array(9).fill(idle)];
}

const strikeOf = ({ simulation, carrier }) => simulation.events.findLast(event => event.strike && event.fromId === carrier.id);
const fromBody = (picture, bone) => picture[bone].clone().sub(picture.root.clone().setY(0)).applyAxisAngle(picture.root.clone().set(0, 1, 0), -picture.heading);

/* A body can spin about once in half a second; the boots are measured from the body, so this is what it may add to them. */
const BODY_TURN = 2 * Math.PI / 0.5 * PICTURE_SECONDS;

function assertTurnsSmoothly(film, { strike }) {
  for (const [index, picture] of film.pictures.entries()) if (index && picture.time >= strike.beganAt) {
    const turn = Math.abs(((picture.heading - film.pictures[index - 1].heading + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
    assert.ok(turn <= BODY_TURN, `the body turns ${turn.toFixed(2)} rad in one picture, ${(picture.time - strike.beganAt).toFixed(3)} s into the strike (limit ${BODY_TURN.toFixed(2)})`);
  }
}

function assertNoSnap(film, { time, type, strike }, { inStride = false } = {}) {
  assertTurnsSmoothly(film, { strike });
  const since = Math.max(1, film.pictures.findIndex(picture => picture.time >= strike.beganAt));
  for (let index = since; index < film.pictures.length && film.pictures[index].time < time + FOLLOWED_SECONDS; index++) for (const side of ['Left', 'Right']) {
    const picture = film.pictures[index], swinging = picture.time > time - DOWNSWING_SECONDS[type];
    const limit = (swinging ? BOOT_SPEED[inStride ? 'passInStride' : type] : BOOT_SPEED.drawing) * PICTURE_SECONDS;
    const moved = fromBody(picture, side).distanceTo(fromBody(film.pictures[index - 1], side));
    assert.ok(moved <= limit, `the ${side} boot goes ${moved.toFixed(3)} m in one picture, ${(time - picture.time).toFixed(3)} s before the contact (limit ${limit.toFixed(2)})`);
  }
}

// Along the ball's path; positive while the boot is still behind the ball. In the picture of the contact it is the spot the ball has left.
function assertDrawnBack(film, event, metres) {
  const x = event.toPos.x - event.fromPos.x, z = event.toPos.y - event.fromPos.y, side = event.strike.foot;
  const spot = ({ time, ball }) => time < event.time ? ball : { x: event.fromPos.x, z: event.fromPos.y }, contact = film.pictures.findIndex(({ time }) => time >= event.time);
  const behind = film.pictures.slice(0, contact + 1).filter(({ time }) => time >= event.strike.beganAt)
    .map(picture => ((spot(picture).x - picture[side].x) * x + (spot(picture).z - picture[side].z) * z) / Math.hypot(x, z));
  assert.ok(Math.max(...behind) >= metres, `the boot is never more than ${Math.max(...behind).toFixed(2)} m behind the ball`);
}

function assertBelowHip(film, { time, strike }) {
  for (const picture of film.pictures) if (picture.time < time) for (const bone of [strike.foot, `${strike.foot}Heel`])
    assert.ok(picture[bone].y < picture.hip.y, `the boot is drawn up to ${picture[bone].y.toFixed(2)} m, the hip is at ${picture.hip.y.toFixed(2)} m`);
}

const STRIKES = { 'a pass ahead': { action: 'pass' }, 'a pass with the left foot': { action: 'pass', bearing: 60, foot: 'Left' },
  'a pass to the right': { action: 'pass', bearing: -60 }, 'a back-heel': { action: 'pass', bearing: STRAIGHT_BACK, standingTechnique: 'heel' },
  'a pass behind him': { action: 'pass', bearing: 110 }, 'a shot': { action: 'shot' } };
const PRESSES = { tapped: 0, 'held briefly': 1, 'held to the full wind-up': 3, 'held long': 6 };

for (const [name, strike] of Object.entries(STRIKES)) for (const [press, held] of Object.entries(PRESSES)) for (const speed of [STANDING, RUNNING]) {
  test(`${name}, ${press}, ${speed ? 'running' : 'standing'}: the boots never snap`, async () => {
    const fixture = strikeFixture({ speed, position: { x: strike.action === 'shot' ? 30 : 0, y: 0 } });
    const film = await filmStrike(fixture, manualRun(fixture, { ...strike, held, speed }), { pictureSeconds: PICTURE_SECONDS });
    const event = strikeOf(fixture);
    if (strike.foot) assert.equal(event.strike.foot, strike.foot);
    if (strike.standingTechnique && !speed) assert.equal(event.strike.technique, strike.standingTechnique);
    assertNoSnap(film, event, { inStride: isInStride(event, { held, speed }) });
    assertDrawnBack(film, event, drawnBackAtLeast(film, event, { held, speed, bearing: strike.bearing }));
    if (event.type === 'shot') assertBelowHip(film, event);
  });
}

for (const side of [0, 1]) for (const y of [-9, 9]) test(`team ${side}: a shot the team plans from ${y} m is one smooth swing below the hip`, async () => {
  const direction = side ? -1 : 1, fixture = strikeFixture({ side, position: { x: 36 * direction, y }, heading: side ? Math.PI : 0 });
  fixture.simulation.ownerDecision.selected = 'shot';
  fixture.simulation.passing.nextEvaluationTick = Infinity;
  const film = await filmStrike(fixture, Array(12).fill(undefined), { pictureSeconds: PICTURE_SECONDS });
  const event = strikeOf(fixture);
  assertNoSnap(film, event);
  assertBelowHip(film, event);
});

for (const [name, strike] of Object.entries(STRIKES)) for (const speed of [STANDING, RUNNING]) for (const early of [0, 1]) {
  test(`${name} broken off ${early ? 'as he lets go' : 'just before the contact'}, ${speed ? 'running' : 'standing'}: both boots are let down, not dropped`, async () => {
    const fixture = strikeFixture({ speed, position: { x: strike.action === 'shot' ? 30 : 0, y: 0 } });
    const film = await filmStrike(fixture, manualRun(fixture, { ...strike, held: 3, speed }), { pictureSeconds: PICTURE_SECONDS, arrange: frames => loseBall(frames, early) });
    assertNoSnap(film, strikeOf(fixture));
  });
}

// `early`: how many steps before the one in which the boot would have met the ball.
function loseBall(frames, early) {
  for (const frame of frames.slice(frames.findIndex(({ contacts }) => contacts.some(contact => contact.strike)) - early)) {
    frame.ball.strike = null;
    frame.contacts = frame.contacts.filter(contact => !contact.strike);
  }
}

test('a strike whose first picture still shows the ball elsewhere, as after a cut, keeps its whole swing', async () => {
  const fixture = strikeFixture({ position: { x: 34, y: 0 } }), { simulation } = fixture;
  simulation.ownerDecision.selected = 'shot';
  simulation.passing.nextEvaluationTick = Infinity;
  const film = await filmStrike(fixture, Array(12).fill(undefined), { pictureSeconds: PICTURE_SECONDS, arrange: ([first]) => { first.ball.position.x += 8; } });
  const event = strikeOf(fixture);
  assert.ok(Math.max(...film.pictures.filter(picture => picture.time < event.time).map(picture => picture[event.strike.foot].y)) > 0.4, 'the leg is drawn up behind him');
});

for (const action of ['pass', 'shot']) test(`a ${action} straight after a slide: he gets up into the swing`, async () => {
  const fixture = strikeFixture({ position: { x: 25, y: 0 } }), { simulation, carrier } = fixture, controls = manualRun(fixture, { action, held: 2 });
  simulation.events.push({ type: 'tackle', kind: 'sliding', contact: 'ball', fromId: carrier.id, time: simulation.time, fromPos: { ...carrier.position }, toPos: { ...carrier.position } });
  const film = await filmStrike(fixture, controls, { pictureSeconds: PICTURE_SECONDS });
  assertNoSnap(film, strikeOf(fixture));
});

for (const action of ['pass', 'shot']) for (const beside of [-1, 1]) test(`a ${action} by a player just brought down from ${beside > 0 ? 'the left' : 'the right'}: he gets up into the swing`, async () => {
  const fixture = strikeFixture({ position: { x: 25, y: 0 } }), { simulation, carrier } = fixture, controls = manualRun(fixture, { action, held: 2 });
  carrier.duel.unsteady = { kind: 'fall', x: 0, y: -3 * beside, sinceTick: simulation.tick - 12, untilTick: simulation.tick + 1 };
  const film = await filmStrike(fixture, controls, { pictureSeconds: PICTURE_SECONDS });
  assert.ok(film.pictures.some(picture => picture.act?.name.startsWith('slideFall')), 'he has just fallen');
  assertNoSnap(film, strikeOf(fixture));
});

for (const [from, to] of [[70, -70], [-70, 70], [100, -20], [20, 170]]) for (const speed of [STANDING, RUNNING]) for (const settling of [3, 0]) {
  test(`the aim moves from ${from} to ${to} degrees ${settling ? 'under the button' : 'as he lets go'}, ${speed ? 'running' : 'standing'}: the leg follows, it does not jump`, async () => {
    const fixture = strikeFixture({ speed }), stick = speed ? { x: fixture.team.direction, y: 0, strength: 1 } : undefined;
    const [first, second] = [from, to].map((bearing, index) => ({ action: 'pass', receiver: placeReceiver(fixture, { bearing: bearing * RADIANS, distance: 12, index: 5 + index }), request: { action: 'pass', power: 0.5, x: fixture.team.direction, y: 0 } }));
    const controls = [...Array(4).fill({}), ...Array(4).fill({ preparing: first }), ...Array(settling).fill({ preparing: second }), second, ...Array(9).fill({})];
    const film = await filmStrike(fixture, controls.map(control => manualControl(fixture, { ...control, stick })), { pictureSeconds: PICTURE_SECONDS });
    const event = strikeOf(fixture);
    assert.equal(event.toId, second.receiver.id);
    assertNoSnap(film, event, { inStride: speed === RUNNING });
  });
}

test('a carrier who strikes while his run dies out turns into the strike, he is not turned', async () => {
  for (const heading of [2.6, -2.6, 1.6]) {
    const fixture = strikeFixture({ position: { x: 25, y: 0 } });
    Object.assign(fixture.carrier, { velocity: { x: 1.9 * Math.cos(heading), y: 1.9 * Math.sin(heading) } });
    const film = await filmStrike(fixture, manualRun(fixture, { action: 'shot', held: 1 }).slice(3), { pictureSeconds: PICTURE_SECONDS });
    assertTurnsSmoothly(film, strikeOf(fixture));
  }
});

test('time that starts over, as in a new match, leaves nothing of the last strike in the legs', async () => {
  const fixture = strikeFixture({ speed: RUNNING }), film = await filmStrike(fixture, manualRun(fixture, { action: 'pass', bearing: -60, held: 3, speed: RUNNING }), { pictureSeconds: PICTURE_SECONDS });
  const event = strikeOf(fixture), again = { pictures: film.pictures.filter(picture => picture.time < event.time + FOLLOWED_SECONDS / 2).map(picture => film.draw(picture.time)) };
  assertNoSnap(again, event, { inStride: true });
});

test('a running keeper moves his legs in every picture, also in the pass he plays on the run', async () => {
  const fixture = strikeFixture({ speed: RUNNING }), { carrier } = fixture;
  const film = await filmStrike(fixture, manualRun(fixture, { action: 'pass', held: 2, speed: RUNNING }), { pictureSeconds: PICTURE_SECONDS, arrange: frames => {
    for (const { players } of frames) Object.assign(players.find(player => player.id === carrier.id), { slot: 'GK', keeper: { mode: 'rush' } });
  } });
  // His own running stride is recorded for a keeper who comes out at full speed: his legs recover as fast as a shot.
  for (let index = 2; index < film.pictures.length; index++) for (const side of ['Left', 'Right']) {
    const moved = fromBody(film.pictures[index], side).distanceTo(fromBody(film.pictures[index - 1], side));
    assert.ok(moved > 0.001 && moved <= BOOT_SPEED.shot * PICTURE_SECONDS, `the ${side} boot goes ${moved.toFixed(3)} m in the picture at ${film.pictures[index].time.toFixed(3)} s`);
  }
});
