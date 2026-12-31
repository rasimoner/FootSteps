/* The picture of a header: his forehead is at the ball, he crouches, goes up, comes down and gives in his knees, and each kind of header looks its own way. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialCareer, put, send } = require('./support/aerial-career.cjs');
const { atMoment, filmInTheAir, record } = require('./support/aerial-film.cjs');
const { loadGame } = require('./support/game.cjs');

const outfield = team => team.players.filter(({ slot }) => slot !== 'GK');
const headerOf = ({ events }) => events.find(({ type, kind }) => type === 'aerialContact' && kind === 'header');

/* A ball from the wing to a striker before the goal, with a defender next to him or not. */
function headed({ salt = 73, height = 181, from = { x: 42, y: 28 }, at = { x: 43, y: 2 }, run = 0, rival = true } = {}) {
  const match = aerialCareer({ salt }), { user, opponent, simulation } = match, [passer, striker] = outfield(user).slice(-2), defender = outfield(opponent)[0];
  put(striker, { x: at.x - (run ? 5 : .6), y: at.y }, { velocity: { x: run, y: 0 }, height, skill: 88 });
  put(passer, from);
  if (rival) put(defender, { x: at.x + 1.5, y: at.y - 1.5 }, { heading: Math.PI, skill: 50 });
  send(match, { by: passer, from, to: at, height: 2.1, seconds: 1.5 });
  const frames = record(match, { steps: 40, isOver: ({ time }) => time > (headerOf(simulation)?.time ?? Infinity) + 1.1 });
  return { ...match, frames, striker, defender, hit: headerOf(simulation) };
}

const film = (match, options = {}) => filmInTheAir(match.frames, { playerId: match.hit.fromId, at: match.hit.time, until: match.hit.time + 1, height: options.height });

for (const [name, options] of Object.entries({ 'from where he stands': {}, 'with a run': { run: 5 }, 'a tall man': { height: 194 }, 'a small man': { height: 170 }, 'with nobody near': { rival: false }, 'from the other side': { from: { x: 42, y: -28 } } })) {
  test(`his forehead is at the ball as he heads it: ${name}`, async () => {
    const match = headed(options);
    assert.ok(match.hit, 'nobody has headed it');
    const { fromForehead } = atMoment(await film(match, options));
    assert.ok(Math.abs(fromForehead) < .05, `${(fromForehead * 100).toFixed(1)} cm`);
  });
}

test('he crouches, stretches, is off the ground at the ball and gives in his knees as he lands', async () => {
  const pictures = await film(headed()), before = pictures.filter(({ time }) => time < 0), takeoff = pictures.find(({ isInAir }) => isInAir), landing = pictures.find(({ time, isInAir }) => time > 0 && !isInAir);
  const lowestToe = ({ places }) => Math.min(places.LeftToeBase.y, places.RightToeBase.y), hips = ({ places }) => places.Hips.y;
  const crouch = Math.min(...before.filter(({ time }) => time < takeoff.time).map(hips));
  assert.ok(crouch < .9, `${crouch.toFixed(2)} m`);
  assert.ok(lowestToe(atMoment(pictures)) > .35, 'he is well off the ground');
  assert.ok(landing, 'he comes down again');
  const absorbed = Math.max(...pictures.filter(({ time }) => time >= landing.time && time < landing.time + .3).flatMap(({ knees }) => knees));
  assert.ok(absorbed > 45, `${absorbed.toFixed(0)} degrees`);
  assert.ok(lowestToe(landing) < .06, 'on the grass and not above it');
});

test('his hips go up and come down without a jerk, and no joint goes farther than a man\'s', async () => {
  for (const options of [{}, { run: 5 }, { from: { x: 42, y: -28 }, salt: 5 }]) {
    const pictures = await film(headed(options), options), hips = pictures.map(({ places }) => places.Hips.y);
    const jerk = Math.max(...hips.slice(2).map((high, index) => Math.abs(high - 2 * hips[index + 1] + hips[index])));
    assert.ok(jerk < .12, `${jerk.toFixed(3)} m from one picture to the next`);
    for (const { knees, neck } of pictures) {
      assert.ok(knees.every(bend => bend > -4 && bend < 150), `knees ${knees.map(Math.round)}`);
      assert.ok(neck < 85, `neck ${neck.toFixed(0)}`);
    }
  }
});

test('the one who loses it has his head somewhere else and still comes down on his feet', async () => {
  const match = headed({ salt: 9 }), won = match.hit.fromId, loser = [match.striker, match.defender].find(({ id }) => id !== won);
  assert.ok(match.simulation.events.some(({ type }) => type === 'aerialDuel'), 'two of them were up for it');
  const pictures = await filmInTheAir(match.frames, { playerId: loser.id, at: match.hit.time, until: match.hit.time + .9 }), { places } = atMoment(await film(match));
  const lost = atMoment(pictures).places;
  assert.ok(lost.Head.distanceTo(places.Head) > .2, 'two heads are not in one place');
  assert.ok(Math.min(pictures.at(-1).places.LeftToeBase.y, pictures.at(-1).places.RightToeBase.y) < .1);
});

test('each kind of header has a look of its own', async () => {
  const { api } = loadGame({ quiet: true }), names = ['headerStanding', 'headerRunning', 'headerGrounded', 'headerClear', 'headerGlance', 'headerDown', 'headerBeaten'];
  const scene = await require('./support/simulation-scene.cjs').loadScene();
  assert.ok(api);
  const strikes = names.map(name => JSON.stringify(scene.ACTIONS[name].keys.find(({ t }) => t === scene.ACTIONS[name].contact).p));
  assert.equal(new Set(strikes).size, names.length);
});
