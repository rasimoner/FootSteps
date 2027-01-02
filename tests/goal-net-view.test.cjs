const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');
const { ball: { radius }, pitch: { length, goalWidth, goalHeight } } = require('../src/data/match-sim.json');
const { net: { depthMetres } } = require('../src/data/ball-physics.json');
const { wave } = require('../src/data/goal-net-view.json');

/* The net gives as far as the ball's pace takes it and swallows the blow. Up to 0.50.2 it gave 55 cm for three goals in four, the ball stood
   still before it, the whole net swung at once and stopped in one picture. */
const { api: { catchInNet } } = loadGame({ skip: ['main.js'], quiet: true });
const LINE = length / 2, PICTURE_SECONDS = 1 / 60, WATCHED_SECONDS = 3.5;

const entering = ({ pace, aside = 0, rises = 0, y = 0.6, height = 0.9, end = 1 }) => ({ position: { x: end * LINE, y }, height, velocity: { x: end * pace, y: aside }, verticalVelocity: rises, spin: { x: 0, y: 4, up: 2 } });
const pictures = (caught, seconds = WATCHED_SECONDS) => Array.from({ length: Math.round(seconds / PICTURE_SECONDS) }, (_, index) => ({ time: index * PICTURE_SECONDS, ...caught.at(index * PICTURE_SECONDS) }));
const pushed = ({ push }) => Math.hypot(push.x, push.y, push.up), deepest = pace => Math.max(...pictures(catchInNet(entering({ pace }))).map(pushed));

test('a harder shot pushes the net out farther, and no goal is hard enough to reach a limit', () => {
  const metres = [8, 14, 20, 26, 32, 38].map(deepest);
  for (const [index, deep] of metres.slice(1).entries()) assert.ok(deep > metres[index] + 0.08, metres.map(value => value.toFixed(2)).join(' '));
  assert.ok(metres[0] < 0.25 && metres.at(-1) < 1.1, metres.map(value => value.toFixed(2)).join(' '));
});

const SHOTS = { 'a hard one': { pace: 32, height: 1.2 }, 'a placed one': { pace: 15, aside: 4, height: 0 }, 'into the side': { pace: 17, aside: 11, y: 2.9, height: 0.5 }, 'into the roof': { pace: 22, rises: 7, height: 1.9 }, 'a header': { pace: 11, rises: -2, height: 1.6 }, 'a soft one': { pace: 6, height: 0 }, 'at the other end': { pace: 26, aside: -3, end: -1 } };
for (const [name, shot] of Object.entries(SHOTS)) test(`${name}: the ball slows down with the net, drops in it and stays there`, () => {
  const caught = catchInNet(entering(shot)), end = shot.end ?? 1, seen = pictures(caught);
  assert.ok(caught.struck, 'it reaches the net');
  for (const { position, height, push } of seen) {
    const beyond = position.x * end - LINE - depthMetres, aside = Math.abs(position.y) - goalWidth / 2;
    assert.ok(beyond < Math.max(0, push.x * end) && aside < Math.max(0, Math.abs(push.y)), 'the net is behind it, not it behind the net');
    assert.ok(height > -1e-9 && height < goalHeight + radius);
  }
  const { velocity, position } = seen.at(-1);
  assert.ok(Math.hypot(velocity.x, velocity.y) < 0.05, 'it lies still');
  assert.ok(position.x * end - LINE > 1, 'inside the goal');
  const since = seen.filter(({ time }) => time > caught.struck.seconds + 0.05), paces = since.map(ball => Math.hypot(ball.velocity.x, ball.velocity.y));
  assert.ok(Math.max(...paces) < Math.hypot(shot.pace, shot.aside ?? 0), 'the net never throws it');
});

test('the net begins to brake the ball where the match has it run into the net', () => {
  const { struck } = catchInNet(entering({ pace: 28 })), met = struck.position.x + radius - LINE - depthMetres;
  assert.ok(met >= 0 && met < 0.15, `${met.toFixed(3)} m beyond the net as it hangs`);
});

async function hungNet(shot) {
  const { hangGoalNet } = await loadScene(), caught = catchInNet(entering(shot)), { net, give } = hangGoalNet(1, '#fff');
  const world = ({ x, y, up }) => ({ x, y: up, z: y }), struck = caught.struck;
  const strike = { t: 0, x: struck.position.x, y: struck.height + radius, z: struck.position.y, v: struck.pace,
    pocketAt: time => { const ball = caught.at(struck.seconds + time); return { centre: { x: ball.position.x, y: ball.height + radius, z: ball.position.y }, push: world(ball.push) }; } };
  const points = () => Float32Array.from(net.geometry.attributes.position.array), rest = points();
  return { net, strike, rest, caught, at: time => { give(strike, time); return points(); } };
}

const moved = (from, to, index) => Math.hypot(...[0, 1, 2].map(axis => from[index * 3 + axis] - to[index * 3 + axis]));
const indexes = points => Array.from({ length: points.length / 3 }, (_, index) => index);

test('the frame stands still and the ball is in the net, which lies round it', async () => {
  const { at, rest, strike } = await hungNet({ pace: 30, height: 1 });
  for (const time of [0.02, 0.05, 0.1, 0.2, 0.4]) {
    const points = at(time), { centre } = strike.pocketAt(time);
    for (const index of indexes(rest)) if (Math.abs(rest[index * 3]) < LINE + 0.1) assert.equal(moved(points, rest, index), 0, 'the net is laced to the frame');
    const nearest = indexes(rest).toSorted((left, right) => Math.hypot(rest[left * 3 + 1] - centre.y, rest[left * 3 + 2] - centre.z) - Math.hypot(rest[right * 3 + 1] - centre.y, rest[right * 3 + 2] - centre.z)).find(index => rest[index * 3] > LINE + depthMetres - 0.01);
    assert.ok(points[nearest * 3] > centre.x, `after ${time} s the ball is ${(centre.x - points[nearest * 3]).toFixed(2)} m behind the net`);
  }
});

test('a net that is not in the picture is not drawn, and one that is pushed out as far as it goes still counts as in it', async () => {
  const { net, at } = await hungNet({ pace: 45, height: 1 }), { boundingSphere: reach } = net.geometry;
  assert.ok(net.frustumCulled && reach, 'it says how far it reaches');
  for (const time of [0, 0.04, 0.08, 0.15, 0.3]) {
    const points = at(time), farthest = Math.max(...indexes(points).map(index => Math.hypot(points[index * 3] - reach.center.x, points[index * 3 + 1] - reach.center.y, points[index * 3 + 2] - reach.center.z)));
    assert.ok(farthest <= reach.radius, `after ${time} s it is ${farthest.toFixed(2)} m wide, and says ${reach.radius.toFixed(2)}`);
  }
});

test('the wave starts where the ball is and runs through the net from there', async () => {
  const { at, rest, strike } = await hungNet({ pace: 30, height: 1 }), STIRS = 0.004, back = indexes(rest).filter(index => rest[index * 3] > LINE + depthMetres - 0.01 && rest[index * 3 + 1] > 0.8 && rest[index * 3 + 1] < 1.5);
  const aside = metres => back.filter(index => Math.abs(Math.abs(rest[index * 3 + 2] - strike.z) - metres) < 0.15), pocketless = index => time => { const points = at(time); return Math.abs(points[index * 3] - rest[index * 3]); };
  const starts = metres => Math.min(...aside(metres).map(index => { const swings = pocketless(index), base = swings(0.001); for (let time = 0.01; time < 1; time += 0.01) if (Math.abs(swings(time) - base) > STIRS * 4) return time; return Infinity; }));
  const [near, middle, far] = [0.6, 1.8, 3].map(starts);
  assert.ok(near < middle && middle < far, [near, middle, far].map(time => time.toFixed(2)).join(' '));
});

test('it dies down gently and ends as it hung', async () => {
  const { at, rest } = await hungNet({ pace: 34, height: 1 });
  let last = at(0.3);
  for (let time = 0.3 + PICTURE_SECONDS; time < wave.seconds + 0.1; time += PICTURE_SECONDS) {
    const now = at(time), most = Math.max(...indexes(rest).map(index => moved(now, last, index)));
    assert.ok(most < (time > wave.seconds - 0.3 ? 0.004 : 0.16), `it moves ${(most * 100).toFixed(1)} cm in one picture after ${time.toFixed(2)} s`);
    last = now;
  }
  assert.deepEqual(at(wave.seconds + 1), rest);
});
