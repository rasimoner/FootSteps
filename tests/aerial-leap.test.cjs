/* A leap for a ball in the air: how high a man gets, when and where he meets the ball, and that his body really is there. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const AERIAL = require('../src/data/aerial-play.json');
const { gravity } = require('../src/data/match-sim.json').ball;

const { api } = loadGame({ quiet: true });
const man = (changes = {}) => ({ height: 181, slot: 'ST', position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, heading: 0, duel: {},
  attributes: { strength: 70, positioning: 70, pace: 70, finishing: 70, tackling: 40, technique: 70 }, limits: { maxSpeed: 8, acceleration: 5, reactionSeconds: .3, turnRate: 6 }, ...changes });
const ballTo = (place, height, seconds) => api.launchToArriveIn({ position: { x: -20, y: 5 }, height: 0 }, { position: place, height }, { seconds, contact: { right: 0, above: 0 } });

test('a tall man, a strong man and one who comes with a run get their heads higher', () => {
  const standing = api.highestHead(man(), 0);
  assert.ok(api.highestHead(man({ height: 193 }), 0) > standing + .1);
  assert.ok(api.highestHead(man({ attributes: { ...man().attributes, strength: 95 } }), 0) > standing + .03);
  assert.ok(api.highestHead(man(), 5) > standing + .1);
  assert.ok(standing > 2 && api.highestHead(man({ height: 193 }), 6) < 2.75, 'nobody jumps like a superhero');
});

test('a match saved before heights came into it has men of the usual height', () => {
  assert.equal(api.foreheadHeight({}), api.foreheadHeight({ height: AERIAL.body.usualCentimetres }));
});

test('he meets a ball that comes down on him as high as he gets, not once it is at his chest', () => {
  const player = man(), meeting = api.headMeeting(player, ballTo({ x: 1, y: 0 }, 1.5, 1.8));
  assert.ok(meeting, 'he is there in time');
  assert.ok(meeting.height > api.foreheadHeight(player), `${meeting.height} m`);
  assert.ok(meeting.height <= api.highestHead(player, 5));
  assert.equal(api.headMeeting(man({ position: { x: 25, y: 20 } }), ballTo({ x: 1, y: 0 }, 1.5, 1.8)), null, 'who is too far away does not');
});

test('a ball along the ground, or one that is only knee-high, is nothing for a head', () => {
  const low = { position: { x: -5, y: 0 }, velocity: { x: 8, y: 0 }, height: .4, verticalVelocity: 0, spin: { x: 0, y: 0, up: 0 } };
  assert.equal(api.headMeeting(man(), low, api.secondsToHead(low)), null);
});

test('his head goes up and comes down as a thrown stone does, highest at the ball', () => {
  const player = man(), contactAt = 10;
  api.beginLeap(player, { contactAt, place: { x: .2, y: 0 }, height: 2.1, face: { x: 5, y: 0 } });
  const { leap } = player.duel;
  assert.ok(Math.abs(api.headHeightAt(player, contactAt) - 2.1) < 1e-9);
  assert.equal(api.liftAt(leap, leap.takeoffAt - .01), 0);
  assert.equal(api.liftAt(leap, leap.landsAt + .01), 0);
  assert.ok(Math.abs(leap.landsAt - leap.takeoffAt - 2 * Math.sqrt(2 * leap.lift / gravity)) < 1e-9);
});

test('he corrects his steps until he leaves the ground, and nothing carries him another way after that', () => {
  const player = man({ velocity: { x: 4, y: 0 } });
  api.beginLeap(player, { contactAt: 1, place: { x: 2.2, y: .3 }, height: 2.2, face: { x: 10, y: 0 }, runs: true });
  const velocities = [];
  for (let time = 0; time < player.duel.leap.landsAt; time += .1) {
    api.followLeap(player, time);
    if (time >= player.duel.leap.takeoffAt) velocities.push({ ...player.velocity });
    player.position = { x: player.position.x + player.velocity.x * .1, y: player.position.y + player.velocity.y * .1 };
  }
  assert.ok(velocities.length >= 2);
  for (const velocity of velocities) assert.deepEqual(velocity, velocities[0]);
});

test('the leap is over once he has caught himself', () => {
  const player = man();
  api.beginLeap(player, { contactAt: 1, place: { x: .2, y: 0 }, height: 2.2, face: { x: 10, y: 0 } });
  assert.equal(api.followLeap(player, 1), true);
  assert.equal(api.followLeap(player, 2), false);
  assert.equal(api.isLeaping(player), false);
});

test('a header of a ball springs off the forehead: back the hard way, on with a touch', () => {
  const player = man(), contact = { place: { x: 0, y: 0 }, velocity: { x: 12, y: 0 } };
  const speedTo = (target, quality) => api.headerSpeed(player, contact, { target, quality }), on = { x: 10, y: 1 }, back = { x: -10, y: 0 };
  assert.ok(speedTo(back, 1) > speedTo(back, .2) + 2, 'who meets it well hits it harder');
  assert.ok(speedTo(on, 1) - speedTo(on, .2) < (speedTo(back, 1) - speedTo(back, .2)) * .7, 'one that he only helps on has most of its pace already');
  const face = api.foreheadFace(contact, { x: 0, y: 10 });
  assert.ok(face.x < 0 && face.y > 0, 'he looks half-way between where it comes from and where it goes');
  assert.ok(Math.abs(api.deflectionOf(contact, { x: -10, y: 0 }) - Math.PI) < 1e-9);
});
