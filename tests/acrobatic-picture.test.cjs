/* The picture of a header with a dive, a volley lying in the air and an overhead kick: he has the ball, comes down on his hands first and never on his head,
   and is on his feet again when the motor says so. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { chanceFor, begin, untilChance } = require('./support/acrobatic-chances.cjs');
const { atMoment, filmInTheAir, record } = require('./support/aerial-film.cjs');

const DOWN = .1;
const lowest = ({ places }, names) => Math.min(...names.map(name => places[name].y));

// The same chance with one match after another, until he hits it or misses it as asked for.
function strike(kind, { isHit = true, ...options } = {}) {
  for (let salt = 1; salt < 40; salt++) {
    const match = chanceFor(kind, { ...options, salt }), chance = untilChance(match, match.striker, [kind]);
    begin(match, chance);
    if (!!match.striker.duel.leap.isLost === isHit) continue;
    const { contactAt } = match.striker.duel.leap;
    return { ...match, contactAt, frames: record(match, { steps: 22 }) };
  }
  throw new Error(`no ${kind}`);
}

const film = (match, height) => filmInTheAir(match.frames, { playerId: match.striker.id, at: match.contactAt, height });

// What takes the fall after his hands, and how high its bone is above the grass by then.
const THEN = { divingHeader: ['Spine2', .2], scissorVolley: ['LeftForeArm RightForeArm', .13], bicycle: ['Hips', .2] };

for (const [kind, [then, height]] of Object.entries(THEN)) for (const side of [1, -1]) test(`a ${kind} comes down on a hand first and never on his head, side ${side}`, async () => {
  const pictures = await film(strike(kind, { side })), after = pictures.filter(({ time }) => time > 0);
  const hand = after.find(picture => lowest(picture, ['LeftHand', 'RightHand']) < DOWN), body = after.find(picture => lowest(picture, then.split(' ')) < height);
  assert.ok(hand && body && hand.time <= body.time, `hand ${hand?.time.toFixed(2)}, ${then} ${body?.time.toFixed(2)}`);
  assert.ok(Math.min(...pictures.map(({ places }) => places.Head.y)) > .2, 'his head stays off the grass');
  assert.ok(Math.min(...after.map(picture => lowest(picture, Object.keys(picture.places)))) > -.02, 'nothing of him is in the grass');
  assert.ok(pictures.at(-1).places.Hips.y > .8, 'he is on his feet again');
  assert.ok(pictures.every(({ knees }) => knees.every(bend => bend > -4 && bend < 151)));
});

for (const height of [172, 181, 193]) test(`the forehead of a man of ${height} cm is at the ball in a header with a dive`, async () => {
  const { fromForehead } = atMoment(await film(strike('divingHeader', { height }), height));
  assert.ok(Math.abs(fromForehead) < .05, `${(fromForehead * 100).toFixed(1)} cm`);
});

test('whoever misses it is seen to miss it', async () => {
  const { fromForehead } = atMoment(await film(strike('divingHeader', { isHit: false })));
  assert.ok(fromForehead > .1, `${(fromForehead * 100).toFixed(1)} cm`);
});
