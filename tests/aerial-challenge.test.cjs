/* Balls in the air in a career match: somebody goes up for every one of them, two rivals go up together, and one of them has it. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialCareer, put, playUntil, send } = require('./support/aerial-career.cjs');
const { plain } = require('./support/lab.cjs');

const header = ({ events }) => events.find(({ type, kind }) => type === 'aerialContact' && kind === 'header');
const outfield = team => team.players.filter(({ slot }) => slot !== 'GK');
const between = (from, to) => Math.hypot(from.x - to.x, from.y - to.y);

// One of each team, two metres to either side of where the ball comes down.
function duel(options = {}) {
  const match = aerialCareer(options), { user, opponent, direction } = match, place = { x: (options.x ?? 20) * direction, y: 4 };
  const [passer, attacker] = outfield(user).slice(-2), defender = outfield(opponent)[0], goalwards = direction > 0 ? 0 : Math.PI;
  put(attacker, { x: place.x - 2 * direction, y: place.y - 1 }, { heading: goalwards, ...options.attacker });
  put(defender, { x: place.x + 2 * direction, y: place.y + 1 }, { heading: goalwards + Math.PI, ...options.defender });
  put(passer, { x: place.x - 28 * direction, y: 20 }, {});
  return { ...match, place, passer, attacker, defender };
}

for (const direction of [1, -1]) for (const sent of ['cross', 'longPass', 'clearance', 'punt', 'throwIn']) {
  test(`a ${sent} between two rivals is headed, direction ${direction}`, () => {
    const match = duel({ direction });
    send(match, { by: match.passer, sent, from: match.passer.position, to: match.place });
    const met = playUntil(match, header);
    assert.ok(met, 'nobody has had his head to it');
    assert.ok(met.height > 1.6 && met.height < 2.8, `${met.height} m`);
    assert.ok([match.attacker.id, match.defender.id].includes(met.fromId));
  });
}

test('both go up for it, shoulder to shoulder and never through each other, and the loser gets nothing of it', () => {
  const match = duel();
  send(match, { by: match.passer, from: match.passer.position, to: match.place });
  let up = 0, closest = Infinity;
  const each = () => {
    if (match.attacker.duel.leap && match.defender.duel.leap) up++;
    closest = Math.min(closest, between(match.attacker.position, match.defender.position));
  };
  assert.ok(playUntil(match, header, { each }));
  assert.ok(up >= 2, 'they are in the air together');
  assert.ok(closest > .45, `${closest.toFixed(2)} m between their middles`);
  const won = match.simulation.events.find(({ type }) => type === 'aerialDuel');
  assert.deepEqual([won.fromId, won.toId].sort(), [match.attacker.id, match.defender.id].sort());
  assert.equal(header(match.simulation).fromId, won.fromId);
});

test('height, timing and a head for it decide: a giant who is good in the air beats a small man who is not, nearly always', () => {
  let won = 0;
  const salts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  for (const salt of salts) {
    const match = duel({ salt, attacker: { height: 194, skill: 92 }, defender: { height: 170, skill: 45 } });
    send(match, { by: match.passer, from: match.passer.position, to: match.place });
    if (playUntil(match, header)?.fromId === match.attacker.id) won++;
  }
  assert.ok(won >= 9, `${won} of ${salts.length}`);
});

test('who will have it is settled a moment before the ball is there, and nobody else has it then', () => {
  let settled = 0;
  for (const salt of [1, 2, 3, 4, 5, 6]) {
    const match = duel({ salt });
    send(match, { by: match.passer, from: match.passer.position, to: match.place });
    let foreseen = null;
    const each = () => { foreseen ??= [match.attacker, match.defender].find(({ duel: { leap } }) => leap?.beats) && { by: [match.attacker, match.defender].find(({ duel: { leap } }) => leap?.beats).id, time: match.simulation.time }; };
    const met = playUntil(match, header, { each });
    if (!foreseen || !match.simulation.events.some(({ type }) => type === 'aerialDuel')) continue;
    settled++;
    assert.equal(met.fromId, foreseen.by);
    assert.ok(met.time - foreseen.time < .2, `${(met.time - foreseen.time).toFixed(2)} s before`);
  }
  assert.ok(settled >= 4, `${settled} of 6`);
});

test('a shoulder in the air costs him his balance and not his head: he still has the ball', () => {
  const match = duel({ defender: { height: 150, skill: 30 } }), { attacker, simulation } = match;
  send(match, { by: match.passer, from: match.passer.position, to: match.place });
  const each = () => { if (attacker.duel.leap) attacker.duel.unsteady = { kind: 'outmuscled', x: 0, y: 0, sinceTick: simulation.tick, untilTick: simulation.tick + 3 }; };
  assert.equal(playUntil(match, header, { each })?.fromId, attacker.id);
});

test('nobody leaps for a long pass that comes to him alone: he lets it come down and takes it', () => {
  const match = duel();
  put(match.defender, { x: -45, y: -30 });
  send(match, { by: match.passer, sent: 'longPass', from: match.passer.position, to: match.attacker.position, height: 0 });
  const touched = playUntil(match, ({ events }) => events.find(({ type }) => type === 'firstTouch'));
  assert.ok(touched, 'he takes it down');
  assert.equal(header(match.simulation), undefined);
});

test('a match saved in the middle of a leap goes on just as it would have', () => {
  const match = duel();
  send(match, { by: match.passer, from: match.passer.position, to: match.place });
  assert.ok(playUntil(match, () => match.attacker.duel.leap));
  const { api, simulation } = match, restored = api.restoreSimulation(plain(api.snapshotSimulation(simulation)));
  for (let step = 0; step < 60; step++) { api.stepSimulation(simulation); api.stepSimulation(restored); }
  assert.deepEqual(plain(api.snapshotSimulation(restored)), plain(api.snapshotSimulation(simulation)));
});

test('it is the same leap and the same header whether the user leads a man far away or only watches', () => {
  const played = [false, true].map(manual => {
    const match = duel({ manual }), far = outfield(match.user)[0];
    match.controller.selectedId = far.id;
    send(match, { by: match.passer, from: match.passer.position, to: match.place });
    for (let step = 0; step < 30 && !header(match.simulation); step++) match.api.stepDerby(match.controller, {});
    return header(match.simulation);
  });
  assert.ok(played[0] && played[1]);
  assert.ok(Math.abs(played[0].height - played[1].height) < .25);
});
