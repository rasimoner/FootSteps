const test = require('node:test');
const assert = require('node:assert/strict');
const { playerDuel, challenge } = require('./support/player-duel.cjs');

/* The player's own tackles: a foot that comes in time and from the front gets the ball and nothing else; one that comes late, from behind or from
   too far away finds the other man's legs or nothing at all. What the player sees before he presses is what he gets. */
const SEEDS = Array.from({ length: 12 }, (_, index) => index * 101 + 7), PERCENT = 100;
const FROM_THE_FRONT = [-35, -15, 0, 15, 35], FROM_BEHIND = [140, 165, 180, 195, 220];

function endsOf(degrees, action = 'tackle', change = {}) {
  const ends = degrees.flatMap(angle => SEEDS.map(seed => challenge(playerDuel({ degrees: angle, seed, ...change }), action)));
  const share = holds => ends.filter(holds).length / ends.length * PERCENT;
  return { ball: share(({ tackle, foul }) => tackle?.contact === 'ball' && !foul), foul: share(({ foul }) => !!foul) };
}

for (const speed of [0, 3]) test(`from the front, with the ball open, he takes it cleanly from one who goes at ${speed} m/s`, () => {
  for (const degrees of FROM_THE_FRONT) assert.equal(momentAt({ degrees, speed }), 'open');
  const { ball, foul } = endsOf(FROM_THE_FRONT, 'tackle', { speed });
  assert.ok(ball >= 90 && foul <= 3, `ball ${ball} %, foul ${foul} %`);
});

test('from behind he hardly ever gets it, and often the man', () => {
  for (const degrees of FROM_BEHIND) assert.equal(momentAt({ degrees }), 'behind');
  const { ball, foul } = endsOf(FROM_BEHIND, 'tackle', { metres: 1 });
  assert.ok(ball <= 25 && foul >= 30, `ball ${ball} %, foul ${foul} %`);
});

function momentAt(options) {
  const { api, simulation, man } = playerDuel(options);
  return api.tackleMoment(simulation, man);
}

test('he can tell that the legs are in the way, and that he is too far off', () => {
  assert.equal(momentAt({ degrees: 0, metres: 2.6 }), 'far');
  assert.equal(momentAt({ degrees: 0, metres: 6 }), null);
  assert.equal(momentAt({ degrees: 70, metres: 1, speed: 3 }), 'covered');
});

test('nobody tells him to tackle a man of his own, or a keeper with the ball in his hands', () => {
  const { api, simulation, team, man } = playerDuel();
  assert.equal(api.tackleMoment(simulation, team.players[6]), null);
  simulation.ball.heldBy = simulation.teams[1].players[0].id;
  assert.equal(api.tackleMoment(simulation, man), null);
});

test('after a tackle he may soon try again', () => {
  const duel = playerDuel({ degrees: 180, metres: 1.7 });
  challenge(duel, 'tackle');
  assert.ok((duel.man.duel.nextTackleTick - duel.simulation.tick) / 10 <= 1.3);
});

test('he slides into the way of a pass, and his leg is there when the ball comes', () => {
  let cut = 0;
  for (const seed of SEEDS) {
    const { duel, passed } = passBy({ seed });
    cut += Number(challenge(duel, 'slide').tackle?.contact === 'ball' && passed.success === false);
  }
  assert.ok(cut / SEEDS.length >= 0.9, `${cut} of ${SEEDS.length}`);
});

// The rival plays the ball across him, two metres before his feet.
function passBy({ seed }) {
  const duel = playerDuel({ degrees: 0, metres: 7, seed }), { api, simulation, rival, man } = duel, receiver = simulation.teams[1].players[7];
  receiver.position = { x: rival.position.x - 14, y: 0 };
  man.position = { x: rival.position.x - 7, y: 2 };
  for (const { position, target } of [man, receiver]) Object.assign(target, position);
  api.releaseSimulationPass(simulation, rival, { toId: receiver.id, target: { ...receiver.position }, lofted: false, autonomous: false });
  return { duel, passed: simulation.events.findLast(({ type }) => type === 'pass') };
}

test('he slides at a ball that has got away from the runner, but not at one far off', () => {
  const near = playerDuel({ metres: 3.4, speed: 5 }), far = playerDuel({ metres: 9, speed: 5 });
  for (const { api, simulation, rival } of [near, far]) api.placeSimulationBall(simulation, { teamId: 'away', ownerId: null, position: { x: rival.position.x - 1.6, y: 0 } });
  assert.equal(challenge(near, 'slide').tackle?.contact, 'ball');
  assert.equal(challenge(far, 'slide').tackle, undefined);
});
