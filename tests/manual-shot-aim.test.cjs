const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { strikeFixture } = require('./support/strike.cjs');
const { pitch, shooting } = require('../src/data/match-sim.json');
const { derby, playerShot } = require('../src/data/santra.json');

/* The player's stick points at the goal from where the ball is: the ball goes to that part of the goal, from everywhere on the pitch, at
   both ends. The length of the press says how high and how surely. */
const { api } = loadGame({ quiet: true }), control = api;
const HALF_GOAL = pitch.goalWidth / 2, GOAL_LINE = pitch.length / 2, CORNER = 2.8, ENDS = [1, -1];
const PLACES = [[16, 0], [11, 0], [20, 12], [20, -12], [9, 10], [9, -10], [4, 14], [4, -14], [2, 9], [2, -9], [25, 5], [6, 3]];

const ballAt = (direction, [out, right]) => ({ x: direction * (GOAL_LINE - out), y: direction * right });
// `right` is to the shooter's right of the middle of the goal, whichever way he plays.
function stickAt(ball, { direction, right }) {
  const way = { x: direction * GOAL_LINE - ball.x, y: direction * right - ball.y }, length = Math.hypot(way.x, way.y);
  return { x: way.x / length, y: way.y / length };
}
const turned = ({ x, y }, degrees) => { const angle = Math.atan2(y, x) + degrees * Math.PI / 180; return { x: Math.cos(angle), y: Math.sin(angle) }; };
const aim = (ball, { direction, stick }) => direction * api.aimedLateral(ball, { stick, direction, corner: CORNER });

for (const direction of ENDS) {
  test(`the ball goes to the spot of the goal the stick points at, attacking ${direction > 0 ? 'right' : 'left'}`, () => {
    for (const place of PLACES) for (const right of [-2.5, -1, 0, 1, 2.5]) {
      const ball = ballAt(direction, place), spot = aim(ball, { direction, stick: stickAt(ball, { direction, right }) });
      assert.ok(Math.abs(spot - right) < 1e-9, `from ${place}: ${spot} for ${right}`);
    }
  });

  test(`beside the goal it means the nearer corner, attacking ${direction > 0 ? 'right' : 'left'}`, () => {
    for (const place of PLACES) for (const side of [-1, 1]) for (const degrees of [1, 15, 40, 80]) {
      const ball = ballAt(direction, place), stick = turned(stickAt(ball, { direction, right: side * HALF_GOAL }), side * degrees);
      assert.equal(aim(ball, { direction, stick }), side * CORNER, `from ${place}, ${degrees} degrees past the post`);
    }
  });
}

test('turning the stick round from one side to the other never sends the ball back the other way', () => {
  for (const place of PLACES) {
    const ball = ballAt(1, place), middle = stickAt(ball, { direction: 1, right: 0 });
    const spots = Array.from({ length: 81 }, (_, index) => aim(ball, { direction: 1, stick: turned(middle, index - 40) }));
    assert.ok(spots.every((spot, index) => index === 0 || spot >= spots[index - 1] - 1e-9), `from ${place}`);
  }
});

test('a stick held away from the goal chooses nothing', () => {
  for (const direction of ENDS) {
    const ball = ballAt(direction, [16, 0]);
    assert.equal(api.aimedLateral(ball, { stick: { x: -direction, y: 0.1 }, direction, corner: CORNER }), null);
  }
});

test('from too far out for a shot the ball goes the way he points, and no further than the corner flag', () => {
  for (const direction of ENDS) {
    const ball = ballAt(direction, [70, 0]), near = aim(ball, { direction, stick: turned({ x: direction, y: 0 }, 20) }), wide = aim(ball, { direction, stick: { x: 0, y: direction } });
    assert.equal(near, CORNER);
    assert.equal(wide, pitch.width / 2);
  }
});

function manualShot({ side = 0, place = [16, 6], ...request }) {
  const direction = side ? -1 : 1, position = ballAt(direction, place), fixture = strikeFixture({ side, position, heading: direction > 0 ? 0 : Math.PI });
  const { x = 0, y = 0, right, ...press } = request, stick = right == null ? { x, y } : stickAt(fixture.simulation.ball.position, { direction, right });
  return { ...fixture, direction, option: fixture.api.manualShotOption(fixture.simulation, fixture.carrier, { ...press, ...stick }) };
}

test('left, middle and right are three different shots from every place, for both teams', () => {
  for (const side of [0, 1]) for (const place of PLACES) {
    const [left, middle, right] = [-3, 0, 3].map(spot => { const { option, direction } = manualShot({ side, place, right: spot, power: 0.5 }); return direction * option.target.y; });
    assert.ok(left < -1.5 && Math.abs(middle) < 0.1 && right > 1.5, `from ${place}: ${[left, middle, right]}`);
    assert.ok([left, right].every(spot => Math.abs(spot) < HALF_GOAL));
  }
});

test('with the stick let go or held away from the goal he picks the corner himself, as his team would', () => {
  for (const stick of [{ x: 0, y: 0 }, { x: -1, y: 0 }]) {
    const { api: engine, simulation, carrier, option } = manualShot({ ...stick, power: 0.5 });
    assert.equal(option.target.y, engine.evaluateSimulationShot(simulation, carrier).target.y);
  }
});

const pressed = power => manualShot({ right: 2, power }).option;

test('a tap keeps the ball on the ground, a longer press lifts it and a full one may go over', () => {
  const powers = [derby.minimumCharge, 0.3, 0.5, 0.7, 0.9, 1], heights = powers.map(power => pressed(power).target.height);
  assert.ok(heights.every((height, index) => index === 0 || height > heights[index - 1]));
  assert.equal(heights[0], playerShot.press.lowestMetres);
  assert.ok(pressed(0.3).target.height < 0.4, 'a short press stays low');
  const highest = pressed(1), spread = api.shotSpread(manualShot({}).carrier, highest).heightShare * shooting.heightError;
  assert.ok(highest.target.height < pitch.goalHeight && highest.target.height + spread > pitch.goalHeight, 'aimed under the bar, but not surely under it');
});

test('the harder he hits it, the faster it goes and the further it may stray', () => {
  const { carrier } = manualShot({}), [tap, full] = [derby.minimumCharge, 1].map(pressed), [sure, wild] = [tap, full].map(option => api.shotSpread(carrier, option));
  assert.ok(full.power > tap.power);
  assert.ok(wild.angle > sure.angle && wild.heightShare > sure.heightShare);
  assert.ok(sure.angle < api.shotSpread(carrier, { ...tap, errorShares: undefined }).angle, 'a tap is surer than the same shot of the team');
});

test('pressure, a turned body and a weaker foot make the same shot stray further', () => {
  const { carrier, option } = manualShot({ right: 2, power: 0.5 }), angle = (changes, man = carrier) => api.shotSpread(man, { ...option, ...changes }).angle;
  const usual = angle({ pressure: 0.2, body: { turn: 0.1, running: 0.2 } });
  assert.ok(angle({ pressure: 0.9, body: { turn: 0.1, running: 0.2 } }) > usual);
  assert.ok(angle({ pressure: 0.2, body: { turn: 0.6, running: 0.2 } }) > usual);
  assert.ok(angle({ pressure: 0.2, body: { turn: 0.1, running: 0.2 } }, { ...carrier, attributes: { ...carrier.attributes, finishing: 20, technique: 20, composure: 20 } }) > usual);
});

test('a chip is still lifted by the press', () => assert.ok(manualShot({ right: 0, power: 0.4, kind: 'chip' }).option.target.height > manualShot({ right: 0, power: 0.4 }).option.target.height));

/* The user's man at `place`, played with the thumb: `inputs` gives what the pad says at every step until the ball is struck. */
function playedShot({ place, speed = 0, course = 0, inputs }) {
  const position = ballAt(1, place), fixture = strikeFixture({ position, heading: course, speed }), { simulation, carrier } = fixture;
  const session = Object.assign(control.controlDerby(simulation, fixture.team), { separateTackles: true }), from = simulation.events.length, shot = () => simulation.events.slice(from).find(({ type }) => type === 'shot');
  Object.assign(session, { manual: true, selectedId: carrier.id, defending: false });
  for (let step = 0; step < 20 && !shot(); step++) control.stepDerby(session, inputs(step, simulation) ?? {});
  return { ...fixture, shot: shot() };
}

test('running along the goal he hits the spot he pointed at when he let go, not the one his run has carried it to', () => {
  const pointed = { x: 0, y: 0 }, { shot } = playedShot({ place: [9, -6], speed: 6, course: Math.PI / 2, inputs: (step, { ball }) => {
    if (step === 0) Object.assign(pointed, stickAt(ball.position, { direction: 1, right: 0 }));
    return { ...pointed, ...(step === 0 ? { action: 'shot', power: 0.5 } : {}) };
  } });
  assert.ok(Math.abs(shot.target.y) < 0.8, `${shot.target.y.toFixed(2)} m from the middle`);
});

test('the thumb may point somewhere else on the screen than it does on the pitch: he runs by the one and shoots by the other', () => {
  const inputs = step => ({ x: 1, y: 0, aim: { x: 0.8, y: 0.6 }, ...(step === 0 ? { action: 'shot', power: 0.4 } : {}) }), { shot, carrier } = playedShot({ place: [14, 0], inputs });
  assert.ok(shot.target.y > 2, 'to the corner the aim points at');
  assert.ok(Math.abs(carrier.position.y) < 0.6, 'while he runs straight on');
  assert.equal(shot.aim, undefined);
});

test('the shot itself: every spot of the goal is reached from everywhere, but for what his foot adds', () => {
  for (const place of PLACES) for (const right of [-2.5, 0, 2.5]) {
    const { shot } = playedShot({ place, inputs: (step, { ball }) => ({ ...stickAt(ball.position, { direction: 1, right }), ...(step === 0 ? { action: 'shot', power: 0.3 } : {}) }) });
    assert.ok(Math.abs(shot.target.y - right) < 0.5, `from ${place}: ${shot.target.y.toFixed(2)} for ${right}`);
  }
});

test('a keeper who has come out does not take the power out of his shot; only a chip he asks for is a slow one', () => {
  const speedWith = (keeperOut, kind = 'normal') => {
    const { simulation, carrier } = strikeFixture({ position: ballAt(1, [14, 0]) }), keeper = simulation.teams[1].players.find(({ slot }) => slot === 'GK');
    carrier.attributes.technique = 90;
    keeper.position = { x: GOAL_LINE - keeperOut, y: 0 };
    return api.manualShotOption(simulation, carrier, { kind, power: 0.5, x: 1, y: 0 }).power;
  };
  assert.equal(speedWith(shooting.chipDepth + 1), speedWith(1));
  assert.ok(speedWith(shooting.chipDepth + 1, 'chip') < speedWith(1) / 2);
});
