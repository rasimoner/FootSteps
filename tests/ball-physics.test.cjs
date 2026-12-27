const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

/* The ball against a real one: how high it bounces, what the air does to it, how its spin bends its way and how it comes to roll. */
const { api } = loadGame({ quiet: true }), { radius, gravity, rollingDeceleration } = api.MATCH_SIM_DATA.ball;
const STILL = { x: 0, y: 0 }, MIDDLE = { right: 0, above: 0 }, SAMPLE_SECONDS = 1 / 240, KILOMETRES_AN_HOUR = 1 / 3.6;
const paceOf = ({ velocity, verticalVelocity }) => Math.hypot(velocity.x, velocity.y, verticalVelocity);
const between = (value, [least, most], what) => assert.ok(value >= least && value <= most, `${what}: ${value.toFixed(3)}, not ${least} to ${most}`);

const flying = ({ speed, degrees = 0, height = 0, contact = MIDDLE }) => {
  const angle = degrees * Math.PI / 180;
  return api.struck({ position: { x: 0, y: 0 }, height }, { velocity: { x: speed * Math.cos(angle), y: 0 }, verticalVelocity: speed * Math.sin(angle) }, contact);
};

// The motion right before and right after the ball is on the grass for the first time.
function aroundLanding(ball) {
  const seconds = api.simulationBallLandingSeconds(ball);
  return { seconds, before: api.predictSimulationBall(ball, seconds - 1e-6), after: api.predictSimulationBall(ball, seconds + 1e-6) };
}

function topsOf(ball, seconds) {
  const heights = Array.from({ length: Math.round(seconds / SAMPLE_SECONDS) }, (_, index) => api.predictSimulationBall(ball, index * SAMPLE_SECONDS).height);
  return heights.filter((height, index) => index > 0 && height > heights[index - 1] && height >= (heights[index + 1] ?? height));
}

test('a ball dropped from two metres comes back up as on real turf, lower each time, and lies still in the end', () => {
  const dropped = { position: { x: 0, y: 0 }, velocity: STILL, height: 2, verticalVelocity: 0 }, tops = topsOf(dropped, 6);
  between(tops[0], [0.6, 0.85], 'the first bounce');
  assert.ok(tops.length >= 3, `it bounces ${tops.length} times`);
  tops.forEach((top, index) => assert.ok(!index || top < tops[index - 1], 'every bounce is lower than the one before'));
  const rest = api.predictSimulationBall(dropped, 10);
  assert.equal(rest.height, 0);
  assert.equal(paceOf(rest), 0);
});

test('a fast flat ball skids on, and one that comes down steeply is held up', () => {
  const kept = degrees => {
    const speed = 50 * KILOMETRES_AN_HOUR, angle = -degrees * Math.PI / 180;
    const { before, after } = aroundLanding({ position: { x: 0, y: 0 }, velocity: { x: speed * Math.cos(angle), y: 0 }, height: 0.05, verticalVelocity: speed * Math.sin(angle), spin: api.noSpin() });
    return paceOf(after) / paceOf(before);
  };
  between(kept(15), [0.45, 0.85], 'what a ball at 50 km/h and 15 degrees keeps');
  assert.ok(kept(15) > kept(35) && kept(35) > kept(60), 'the steeper it comes, the less it keeps');
});

test('a ball that spins forward shoots on from the grass, one that spins back is stopped by it', () => {
  const onwards = above => aroundLanding(flying({ speed: 20, degrees: 30, contact: { right: 0, above } })).after.velocity.x;
  assert.ok(onwards(0.03) > onwards(0) && onwards(0) > onwards(-0.03));
});

test('the air slows a hard shot as it does a real one, and a slow ball far less', () => {
  const ball = flying({ speed: 30, height: 1.2, degrees: 6 }), arrived = api.predictSimulationBall(ball, api.simulationBallTravelSeconds(ball, 20));
  between(1 - paceOf(arrived) / paceOf(ball), [0.1, 0.2], 'what a shot at 108 km/h loses over 20 m');
  const lostIn = (speed, seconds) => speed - api.predictSimulationBall(flying({ speed, height: 1.2 }), seconds).velocity.x;
  assert.ok(lostIn(8, 0.3) < lostIn(30, 0.3) / 3);
});

test('a long ball comes down more steeply than it went up', () => {
  const ball = flying({ speed: 25, degrees: 35, contact: api.strikeContactOn('loft') }), { before } = aroundLanding(ball);
  const down = Math.atan2(-before.verticalVelocity, before.velocity.x) * 180 / Math.PI;
  between(down - 35, [5, 20], 'how much steeper it comes down');
});

test('a ball that spins forward dips, and one that spins back stays up', () => {
  const heightAt = above => api.predictSimulationBall(flying({ speed: 27, degrees: 14, contact: { right: 0, above } }), 0.7).height;
  assert.ok(heightAt(0.02) < heightAt(0) - 0.25, 'the one dips');
  assert.ok(heightAt(-0.02) > heightAt(0) + 0.25, 'the other stays up');
});

test('the inside of the right foot bends the ball to the left, the outside and the left foot to the right, as far as a real one', () => {
  const aside = contact => api.predictSimulationBall(flying({ speed: 25, degrees: 12, contact }), 0.9).position.y, inside = api.strikeContactOn('freeKick', { technique: 'inside', foot: 'Right' });
  assert.ok(aside(api.strikeContactOn('placed', { technique: 'inside', foot: 'Right' })) < -0.5, 'to the left, which is where y falls');
  assert.ok(aside(api.strikeContactOn('placed', { technique: 'inside', foot: 'Left' })) > 0.5);
  assert.ok(aside(api.strikeContactOn('placed', { technique: 'outside', foot: 'Right' })) > 0.3);
  between(-aside({ ...inside, right: 0.032 }), [1.2, 4], 'a free kick bent as far as it goes, over 20 m');
});

test('a struck ground ball slides first and rolls after that, always slower and never the other way', () => {
  const ball = flying({ speed: 12 }), slips = ({ velocity, spin }) => Math.abs(velocity.x - spin.y * radius);
  const paces = Array.from({ length: 80 }, (_, index) => api.predictSimulationBall(ball, index * 0.1));
  assert.ok(slips(paces[0]) > 5, 'it leaves the boot without turning');
  const rolls = paces.findIndex(motion => slips(motion) < 1e-6);
  between(rolls * 0.1, [0.2, 1.2], 'when it rolls');
  paces.forEach(({ velocity }, index) => assert.ok(!index || velocity.x <= paces[index - 1].velocity.x + 1e-9));
  const [first, second] = [paces[rolls + 1], paces[rolls + 2]];
  assert.ok(Math.abs(first.velocity.x - second.velocity.x - rollingDeceleration * 0.1) < 1e-6, 'a rolling ball slows down as it always did');
});

test('a launch comes by where it is meant to, whatever its spin', () => {
  const start = { position: { x: -10, y: 4 }, height: 0 }, target = { position: { x: 24, y: -9 }, height: 1.3 };
  for (const contact of [MIDDLE, api.strikeContactOn('cross'), api.strikeContactOn('placed'), { right: -0.03, above: 0.01 }]) {
    const { position, height } = api.predictSimulationBall(api.launchToArriveIn(start, target, { seconds: 1.7, contact }), 1.7);
    assert.ok(Math.hypot(position.x - target.position.x, position.y - target.position.y, height - target.height) < 0.05);
  }
});

test('a post, a body and the net each throw it back with a part of its pace, and never through themselves', () => {
  const { frame, body, net } = api.BALL_DATA, comes = { velocity: { x: 20, y: 0, up: 0 }, spin: api.noSpin() }, normal = { x: -1, y: 0, up: 0 };
  const back = surface => -api.bounceOff(comes, { normal, ...surface }).velocity.x;
  assert.ok(back(frame) > back(body) && back(body) > back(net) && back(net) > 0);
  between(back(frame) / 20, [0.6, 0.85], 'what a post gives back');
  assert.equal(api.bounceOff({ ...comes, velocity: { x: -20, y: 0, up: 0 } }, { normal, ...frame }), null, 'a ball on its way off is left alone');
});

test('asked about the same way in one go or in pieces, the answer is the same', () => {
  const ball = flying({ speed: 22, degrees: 38, contact: api.strikeContactOn('cross') });
  let inPieces = ball;
  for (let step = 0; step < 40; step++) inPieces = { ...api.predictSimulationBall(inPieces, 0.1) };
  const inOne = api.predictSimulationBall(ball, 4);
  assert.ok(Math.hypot(inPieces.position.x - inOne.position.x, inPieces.position.y - inOne.position.y, inPieces.height - inOne.height) < 0.05);
});

test('without air and grass it would fall as any body does', () => {
  const { height } = api.predictSimulationBall({ position: { x: 0, y: 0 }, velocity: STILL, height: 3, verticalVelocity: 0 }, 0.5);
  between(height, [3 - gravity * 0.125, 3 - gravity * 0.125 + 0.03], 'after half a second');
});
