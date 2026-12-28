const test = require('node:test');
const assert = require('node:assert/strict');
const { captureFrame, filmPlayer, bootDistance } = require('./support/strike-film.cjs');
const { runningAt, metresInTime, MOVES } = require('./support/one-on-one.cjs');
const { stretchesOf, SIDES } = require('./support/pressed-run.cjs');
const { readLegs } = require('./support/support-foot.cjs');

/* A move on the run as it is drawn: the ball goes another way only from a boot, a boot on the grass stays where it is, and each move
   can be told by what he does. */
const STEPS = 18, BALL_RADIUS = 0.11, AT_THE_BALL = 0.25, SENT_SPEED = 1.5, SLIDE_METRES = 0.03;

async function film(kind) {
  const game = runningAt({ metres: metresInTime(kind) }), frames = [captureFrame(game.simulation, game.api)], began = game.simulation.time;
  game.swipe(kind);
  for (let step = 0; step < STEPS; step++) { game.step(); frames.push(captureFrame(game.simulation, game.api)); }
  const { pictures, scene } = await filmPlayer(frames, { playerId: game.carrier.id, ...await readLegs() });
  return { began, scene, pictures, side: Math.sign(frames[1].ball.carry.skill.side), during: (from, to) => pictures.filter(({ time }) => time - began >= from && time - began <= to) };
}

const films = Object.fromEntries(MOVES.map(kind => [kind, film(kind)]));

// The ball's way from one picture to the next, in the plane of the pitch.
const waysOf = pictures => pictures.slice(1).map((picture, index) => { const before = pictures[index], seconds = picture.time - before.time; return { picture, before, x: (picture.ball.x - before.ball.x) / seconds, z: (picture.ball.z - before.ball.z) / seconds }; });

test('a boot is at the ball whenever it is sent another way', async () => {
  for (const kind of MOVES) {
    const { pictures, scene } = await films[kind], ways = waysOf(pictures);
    const sent = ways.slice(1).filter((way, index) => Math.hypot(way.x - ways[index].x, way.z - ways[index].z) > SENT_SPEED);
    for (const { picture, before } of sent) {
      const nearest = Math.min(...[picture, before].flatMap(at => SIDES.map(side => bootDistance(at, side, scene))));
      assert.ok(nearest < AT_THE_BALL, `${kind}: at ${picture.time.toFixed(2)} s the ball turns ${nearest.toFixed(2)} m from the nearest boot`);
    }
  }
});

test('a boot that is on the grass stays where it came down', async () => {
  for (const kind of MOVES) {
    const { pictures } = await films[kind], slides = SIDES.flatMap(side => stretchesOf(pictures, side)).filter(({ down }) => down).map(({ slide }) => slide);
    assert.ok(Math.max(...slides) < SLIDE_METRES, `${kind}: a boot slides ${Math.max(...slides).toFixed(3)} m`);
  }
});

test('in a stepover his boot goes over the ball and round it, and does not touch it', async () => {
  const { during, scene, side } = await films.stepover, boot = side > 0 ? 'Left' : 'Right', round = during(0.05, 0.36);
  assert.ok(round.some(picture => picture[boot].y > 2 * BALL_RADIUS && Math.hypot(picture[boot].x - picture.ball.x, picture[boot].z - picture.ball.z) < 0.2), 'over it');
  assert.ok(Math.min(...round.map(picture => bootDistance(picture, boot, scene))) > BALL_RADIUS, 'and not on it');
  const ways = waysOf(round);
  assert.ok(ways.every(({ x, z }) => Math.hypot(x - ways[0].x, z - ways[0].z) < SENT_SPEED), 'the ball rolls on as it did');
});

test('in a roulette he turns once all the way round', async () => {
  const { pictures } = await films.roulette;
  const turned = pictures.slice(1).reduce((sum, { heading }, index) => sum + Math.atan2(Math.sin(heading - pictures[index].heading), Math.cos(heading - pictures[index].heading)), 0);
  assert.ok(Math.abs(Math.abs(turned) - 2 * Math.PI) < 0.7, `${turned.toFixed(1)} rad`);
});

test('in a rainbow his heel brings the ball up from behind him', async () => {
  const { during, scene } = await films.rainbow, rising = during(0.3, 0.45).filter(({ ball }) => ball.y > BALL_RADIUS + 0.05 && ball.y < 0.6);
  assert.ok(rising.length > 2);
  assert.ok(Math.min(...rising.map(picture => Math.min(...SIDES.map(side => bootDistance(picture, side, scene))))) < AT_THE_BALL + 0.05);
});

test('before he cuts it back he draws his leg back as for a shot', async () => {
  const { during, side } = await films.cruyff, boot = side > 0 ? 'Left' : 'Right';
  assert.ok(Math.max(...during(0.15, 0.4).map(picture => picture[boot].y)) > 0.35);
});
