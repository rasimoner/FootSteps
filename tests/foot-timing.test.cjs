const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel, challenge } = require('./support/player-duel.cjs');
const { timing, tackle: { cooldownSeconds } } = require('../src/data/player-defence.json');

/* What becomes of a press that comes a little before or after the moment, as the presses of people do. The rival stands with the ball at his feet, and the man in the
   player's hand is put where the ball lies free before him, or where it does not. */
const PRESS = { action: 'tackle', footOnly: true }, STEPS_A_SECOND = 10, PLACES = { open: { degrees: 0 }, behind: { degrees: 180 }, far: { metres: 2.6 }, reachable: { metres: 1.95 }, nowhere: { metres: 9 } };

function handOn(place, options = {}) {
  const duel = playerDuel({ ...PLACES[place], ...options }), { api, simulation, man } = duel, places = Object.fromEntries(Object.entries(PLACES).map(([name, at]) => [name, playerDuel({ ...at, ...options }).man.position]));
  const goTo = name => Object.assign(man, { position: { ...places[name] }, velocity: { x: 0, y: 0 } });
  const nextStep = name => { api.watchOpening(simulation, man.id); simulation.tick++; if (name) goTo(name); };
  const wait = (steps, name) => { for (let step = 0; step < steps; step++) nextStep(name); };
  const press = () => api.timeFoot(simulation, man, PRESS), letBe = () => api.timeFoot(simulation, man, { action: null });
  return { ...duel, goTo, nextStep, wait, press, letBe, shows: () => { api.watchOpening(simulation, man.id); return api.showsOpening(simulation, man.id); } };
}

const isAFootInTime = ({ action, isInTime }) => action === 'tackle' && isInTime === true;

test('a press in the moment puts the foot in at once', () => {
  const hand = handOn('open');
  hand.nextStep();
  assert.ok(isAFootInTime(hand.press()));
});

test('what the player saw when he pressed is what counts, even if it is over with the very next step', () => {
  const hand = handOn('open');
  hand.nextStep('behind');
  assert.ok(isAFootInTime(hand.press()));
});

test('too early, with the ball about to lie free, he waits with his foot and puts it in when it does', () => {
  const hand = handOn('reachable'), { man, rival, api, simulation } = hand;
  man.velocity = { x: Math.sign(rival.position.x - man.position.x) * 3, y: 0 };
  assert.equal(api.tackleMoment(simulation, man), 'far');
  assert.equal(hand.press().action, null, 'not yet');
  hand.nextStep('open');
  assert.ok(isAFootInTime(hand.letBe()));
  hand.nextStep();
  assert.equal(hand.letBe().action, null, 'one press, one foot');
});

test('he waits no longer than so', () => {
  const hand = handOn('reachable'), { man, rival, simulation } = hand;
  man.velocity = { x: Math.sign(rival.position.x - man.position.x) * 3, y: 0 };
  hand.press();
  hand.wait(timing.earlySeconds * STEPS_A_SECOND, 'far');
  assert.equal(hand.letBe().action, null);
  assert.ok(man.duel.nextTackleTick > simulation.tick, 'and it was his go');
  hand.nextStep('open');
  assert.equal(hand.letBe().action, null, 'the foot does not wait for ever');
});

test('at a wrong moment that nothing comes of he swings as he always did', () => {
  const hand = handOn('behind');
  hand.nextStep();
  assert.deepEqual(hand.press(), PRESS);
});

test('too late, with the ball still to be had, it counts as a clean foot; after that it does not', () => {
  for (const [seconds, isClean] of [[0.1, true], [timing.lateSeconds, true], [timing.lateSeconds + 0.2, false]]) {
    const hand = handOn('open');
    hand.nextStep('reachable');
    hand.wait(Math.round(seconds * STEPS_A_SECOND));
    Object.assign(hand.man, { position: playerDuel({ metres: 1.86 }).man.position });
    assert.notEqual(hand.api.tackleMoment(hand.simulation, hand.man), 'open');
    assert.equal(isAFootInTime(hand.press()), isClean, `${seconds} s late`);
  }
});

test('nor does it if the rival has the ball behind his leg by then: he does not kick at the leg, but it was his go', () => {
  const hand = handOn('open'), { man, simulation } = hand;
  hand.wait(2, 'behind');
  assert.equal(hand.press().action, null);
  hand.wait(timing.earlySeconds * STEPS_A_SECOND, 'behind');
  assert.equal(hand.letBe().action, null);
  assert.equal(man.duel.nextTackleTick - simulation.tick, cooldownSeconds * STEPS_A_SECOND);
});

test('the player is told a little beforehand, and only of a moment that is near', () => {
  const near = handOn('reachable'), standing = handOn('reachable'), { man, rival } = near;
  man.velocity = { x: Math.sign(rival.position.x - man.position.x) * 4, y: 0 };
  assert.deepEqual([near.shows(), standing.shows(), handOn('open').shows(), handOn('behind').shows(), handOn('nowhere').shows()], [true, false, true, false, false]);
});

for (const [when, change] of [['a tackle of his goes on', man => { man.duel.tackle = {}; }], ['he cannot put it in again yet', (man, { tick }) => { man.duel.nextTackleTick = tick + 5; }], ['he is off balance', (man, { tick }) => { man.duel.unsteady = { kind: 'lunge', untilTick: tick + 5 }; }], ['he leans on the man', ({ id }, { defending }) => { defending.shoulderRun = { defenderId: id }; }]]) {
  test(`he is told nothing while ${when}`, () => {
    const hand = handOn('open');
    change(hand.man, hand.simulation);
    assert.equal(hand.shows(), false);
  });
}

test('a second press right after the first neither helps nor harms', () => {
  const hand = handOn('far');
  hand.press();
  hand.wait(2, 'open');
  assert.equal(hand.press().action, null, 'one finger that bounces');
  assert.equal(hand.man.duel.unsteady, undefined);
  hand.wait(timing.hammersWithinSeconds * STEPS_A_SECOND);
  assert.ok(isAFootInTime(hand.press()), 'but he may well try again');
});

test('half a second is still the same go: two presses so close together are no second try', () => {
  const hand = handOn('far');
  hand.press();
  hand.wait(5, 'open');
  assert.equal(hand.press().action, null);
});

test('whoever hammers the button gets no foot in, sees no ring, and has his man stumble', () => {
  const hand = handOn('nowhere');
  for (let press = 0; press < timing.hammersFrom; press++) { hand.press(); hand.nextStep(); hand.nextStep(); }
  hand.goTo('open');
  assert.equal(hand.shows(), false);
  assert.equal(hand.press().action, null);
  assert.equal(hand.man.duel.unsteady.kind, 'lunge');
});

for (const steps of [2, 4, 6]) test(`a press every ${steps / STEPS_A_SECOND} s is hammering too, and he stumbles for as long as it goes on`, () => {
  const hand = handOn('nowhere'), { man, simulation } = hand;
  for (let press = 0; press < timing.hammersFrom; press++) { hand.press(); hand.wait(steps); }
  hand.goTo('open');
  hand.press();
  const { untilTick } = man.duel.unsteady;
  hand.wait(steps);
  hand.press();
  assert.equal(man.duel.unsteady.untilTick, untilTick + steps, 'it begins anew with every press');
  assert.ok(man.duel.nextTackleTick > simulation.tick);
});

test('until he has let it be for a while', () => {
  const hand = handOn('nowhere');
  for (let press = 0; press < timing.hammersFrom; press++) { hand.press(); hand.nextStep(); hand.nextStep(); }
  hand.wait(timing.letsBeSeconds * STEPS_A_SECOND);
  hand.goTo('open');
  assert.equal(hand.shows(), true);
  assert.ok(isAFootInTime(hand.press()));
});

test('another man in his hand starts afresh, but a finger that hammers goes on hammering', () => {
  const hand = handOn('nowhere'), { api, simulation, team } = hand, mate = team.players[6];
  for (let press = 0; press < timing.hammersFrom; press++) { hand.press(); hand.nextStep(); }
  Object.assign(mate, { position: { ...playerDuel().man.position }, velocity: { x: 0, y: 0 } });
  assert.equal(api.timeFoot(simulation, mate, PRESS).action, null);
  assert.equal(simulation.defending.finger.playerId, mate.id);
});

test('in a match a foot that comes a moment late still gets the ball and nothing else', () => {
  const duel = playerDuel(), { api, simulation, man } = duel;
  api.watchOpening(simulation, man.id);
  const { tackle, foul } = challenge(duel, 'tackle');
  assert.equal(tackle.contact, 'ball');
  assert.equal(foul, undefined);
});

test('nothing of it is kept for matches the computer plays', () => {
  const { api, simulation } = playerDuel();
  for (let step = 0; step < 20; step++) api.stepSimulation(simulation);
  assert.equal(simulation.defending.finger, undefined);
});
