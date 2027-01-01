/* Strikes with the whole body in the air: who tries one and when, what can go wrong with it, and that he is a while on the grass afterwards. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { KINDS, begin, chanceFor, outfield, untilChance } = require('./support/acrobatic-chances.cjs');
const { aerialCareer, playUntil, put, send } = require('./support/aerial-career.cjs');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

for (const direction of [1, -1]) for (const kind of KINDS) test(`the way he stands and the ball comes makes it a ${kind}, direction ${direction}`, () => {
  const match = chanceFor(kind, { direction }), chance = untilChance(match, match.striker);
  assert.equal(chance?.kind, kind);
  begin(match, chance);
  const { leap } = match.striker.duel;
  assert.equal(leap.kind, kind);
  assert.ok(leap.takeoffAt < leap.contactAt && leap.contactAt < leap.landsAt);
});

test('nobody without the technique for it throws himself into the air', () => {
  for (const kind of KINDS) {
    const match = chanceFor(kind, { skill: 60 });
    playUntil(match, () => null, { steps: 25 });
    assert.equal(match.simulation.events.some(({ type }) => type.endsWith('Preparation')), false);
  }
});

/* The same chance with one match after another, until it comes out as asked for. */
function tried(kind, wanted) {
  for (let salt = 1; salt < 40; salt++) {
    const match = chanceFor(kind, { salt }), chance = untilChance(match, match.striker, [kind]);
    begin(match, chance);
    if (wanted(match)) return match;
  }
  return null;
}

for (const kind of KINDS) test(`a ${kind} that he hits goes at goal, and he is down for a while`, () => {
  const match = tried(kind, ({ striker }) => !striker.duel.leap.isLost), { simulation, striker } = match;
  const hit = playUntil(match, ({ events }) => events.find(event => event.type === 'aerialContact' && event.kind === kind), { steps: 12 });
  assert.equal(hit?.fromId, striker.id);
  const shot = simulation.events.find(({ type }) => type === 'shot');
  assert.equal(shot.fromId, striker.id);
  assert.ok(shot.power > 8, `${shot.power.toFixed(1)} m/s`);
  assert.equal(striker.duel.state, 'grounded');
  const down = playUntil(match, () => striker.duel.state !== 'grounded' && simulation.time, { steps: 40 }) - hit.time;
  assert.ok(down > .9 && down < 1.8, `${down.toFixed(1)} s on the grass`);
});

test('one that he misses leaves the ball alone, and he falls all the same', () => {
  const match = tried('bicycle', ({ striker }) => striker.duel.leap.isLost), { simulation, striker } = match;
  const miss = playUntil(match, ({ events }) => events.find(({ type }) => type === 'aerialMiss'), { steps: 12 });
  assert.equal(miss?.fromId, striker.id);
  assert.equal(simulation.events.some(({ type, fromId }) => type === 'shot' && fromId === striker.id), false);
  assert.equal(striker.duel.state, 'grounded');
});

test('his boot next to the head of a rival is dangerous play', () => {
  const highBoot = ({ simulation }) => simulation.events.find(({ type, kind }) => type === 'foul' && kind === 'highBoot');
  let fouls = 0, strikes = 0;
  for (let salt = 1; salt <= 12; salt++) {
    const match = chanceFor('bicycle', { salt }), chance = untilChance(match, match.striker, ['bicycle']), rival = outfield(match.opponent)[0];
    begin(match, chance);
    const { leap } = match.striker.duel;
    leap.isLost = false;
    playUntil(match, ({ time }) => time > leap.takeoffAt);
    put(rival, { x: chance.place.x, y: chance.place.y - .8 });
    playUntil(match, ({ time }) => time > leap.contactAt);
    if (highBoot(match)) { fouls++; assert.equal(highBoot(match).fromId, match.striker.id); assert.equal(highBoot(match).inTheAir, true); }
    else strikes++;
  }
  assert.ok(fouls >= 3, `${fouls} of 12`);
  assert.ok(strikes >= 1);
});

// The clock is a sum of tenths: the last of them may be a hair's breadth before or after the moment he meets the ball.
for (const kind of KINDS) test(`a ${kind} that nothing goes wrong with meets the ball, whenever in the match it is`, () => {
  for (let tenth = 0; tenth < 40; tenth++) {
    const match = chanceFor(kind), { simulation, striker } = match, chance = untilChance(match, striker, [kind]);
    simulation.time += tenth * .1;
    simulation.tick += tenth;
    begin(match, chance);
    striker.duel.leap.isLost = false;
    const met = playUntil(match, ({ events }) => events.find(({ type }) => type === 'aerialContact' || type === 'aerialMiss'));
    assert.equal(met?.type, 'aerialContact', `at ${simulation.time.toFixed(1)} s`);
  }
});

test('a match saved while he lies in the air goes on just as it would have', () => {
  const match = tried('scissorVolley', () => true), { api, simulation } = match;
  api.stepSimulation(simulation);
  const restored = api.restoreSimulation(plain(api.snapshotSimulation(simulation)));
  for (let step = 0; step < 40; step++) { api.stepSimulation(simulation); api.stepSimulation(restored); }
  assert.deepEqual(plain(api.snapshotSimulation(restored)), plain(api.snapshotSimulation(simulation)));
});

test('the match tells of it in words', () => {
  const { api } = loadGame({ quiet: true }), names = { 9: 'Deniz' };
  assert.match(api.careerSimulationCommentary({ type: 'aerialContact', kind: 'divingHeader', result: 'shot', fromId: 9, time: 60 }, names), /Deniz uçarak kafayla şut çekti/);
  assert.match(api.careerSimulationCommentary({ type: 'aerialMiss', kind: 'bicycle', fromId: 9, time: 60 }, names), /röveşata denedi, topa değemedi/);
  assert.match(api.careerSimulationCommentary({ type: 'foul', kind: 'push', inTheAir: true, fromId: 9, time: 60 }, names), /havada rakibini iterek faul/);
});

/* He tries one only where a man would: with his back to the goal, or so far out that a header is of no use, and never at a sprint. */
// `ahead` is how far he is beyond the place where the ball comes down, towards the goal.
const MOMENTS = {
  'his back to the goal': { ahead: .4, tries: 'bicycle' },
  'his face to it from close by': { ahead: -.6, heading: 0 },
  'on a sprint': { ahead: 10.1, run: -6.5 },
};

for (const [name, { ahead, heading = Math.PI, run = 0, tries }] of Object.entries(MOMENTS)) for (const direction of [1, -1]) {
  test(`${name}, attacking ${direction}: ${tries ?? 'nothing of the kind'}`, () => {
    const match = aerialCareer({ direction }), { user } = match, [passer, striker] = outfield(user).slice(-2), at = { x: 42 * direction, y: 2 }, from = { x: 42 * direction, y: 28 };
    put(striker, { x: at.x + ahead * direction, y: at.y }, { heading: direction > 0 ? heading : Math.PI - heading, velocity: { x: run * direction, y: 0 }, skill: 88 });
    put(passer, from);
    send(match, { by: passer, from, to: at, height: 2.1, seconds: 1.5 });
    let kind;
    playUntil(match, () => { kind ??= striker.duel.leap?.kind; return kind; }, { steps: 16 });
    assert.equal(kind, tries);
  });
}
