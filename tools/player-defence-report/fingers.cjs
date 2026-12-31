const { clock } = require('../../src/data/match-sim.json');
const { takeHand, stickTo } = require('../dribble-report/hand.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');
const { endOf, selectedOf, towardsBall } = require('./habits.cjs');
const { watchRing } = require('./ring-watch.cjs');

const POKE = { action: 'tackle', footOnly: true }, stepsIn = seconds => Math.round(seconds / clock.stepSeconds), WATCHED_STEPS = stepsIn(8);
// How long a finger takes from what the eye sees, 0.35 s on average, and by how much a thumb misses the way it means.
const REACTIONS = [0.3, 0.4].map(stepsIn), OFF_DEGREES = 10, SECOND_TAP = stepsIn(0.2);

/* Eight seconds in which people press the button for the foot by what they see: the ring round the ball. Whoever is right on time shows what there is to win; the one who is
   late and a little off, what a person gets of it; the others, that pressing at random does not pay. */
const FINGERS = {
  'presses in the very moment': (hand, { isOpen }) => press(towardsBall(hand), isOpen),
  'presses 0.35 s after the ring, the stick a little off': (hand, seen) => press(trembling(hand), hasReacted(hand, seen)),
  'the same, and taps twice': (hand, seen) => press(trembling(hand), hasReacted(hand, seen) || hand.count === hand.pressedAt + SECOND_TAP),
  'hammers the button every 0.2 s': every(0.2),
  'hammers the button every 0.3 s': every(0.3),
  'hammers the button every 0.5 s': every(0.5),
  'taps the button every 0.7 s': every(0.7),
  'only steers at the ball': towardsBall,
  'does nothing': () => ({}),
};

const press = (stick, isPressed) => (isPressed ? { ...stick, ...POKE } : stick);

function every(seconds) {
  return hand => press(towardsBall(hand), hand.count % stepsIn(seconds) === 0);
}

function trembling(hand) {
  const { x, y } = towardsBall(hand);
  return stickTo(Math.atan2(y, x) + (hand.random() * 2 - 1) * OFF_DEGREES * Math.PI / 180);
}

function hasReacted(hand, { lightsUp }) {
  if (hand.pressesAt == null && lightsUp) hand.pressesAt = hand.count + REACTIONS[Math.floor(hand.random() * REACTIONS.length)];
  if (hand.count !== hand.pressesAt) return false;
  hand.pressesAt = null;
  hand.pressedAt = hand.count;
  return true;
}

function fingersFrom(game, { time, checkpoint }) {
  return Object.entries(FINGERS).map(([finger, plays]) => ({ finger, ...playOut(game, { checkpoint, plays, seed: Math.round(time / clock.stepSeconds) }) }));
}

function playOut({ api }, { checkpoint, plays, seed }) {
  const hand = { ...takeHand({ api }, checkpoint), random: seededRandom(seed), count: 0 }, { simulation } = hand, since = simulation.events.length, ring = watchRing(api);
  let end = null;
  for (; !end && hand.count < WATCHED_STEPS; hand.count++) {
    const man = selectedOf(hand);
    hand.step(plays(hand, ring.look(simulation, man)));
    end = endOf(simulation, since, man);
  }
  return { end: end ?? 'they keep it', openings: ring.openings, rings: ring.rings };
}

module.exports = { fingersFrom, trembling, hasReacted };
