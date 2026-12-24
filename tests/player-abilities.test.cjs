/* A player's abilities as someone sets them (core/players/player-abilities.js): his overall follows the attributes his
   position is judged by, all of them go with his overall, and what was set is what his record holds afterwards. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { FAST } = require('./support/career-sim.cjs');

function harness() {
  const g = loadGame({ quiet: true });
  g.run(FAST);
  g.run('S=fresh();S.matchSalt=424242;init()');
  return g;
}
const copy = value => JSON.parse(JSON.stringify(value));
const striker = (g, extra = {}) => g.api.assignPlayerProfile({ id: 'x1', name: 'Bir', age: 25, pos: 'ST', overall: 70, potential: 80, ...extra }, { seed: 11, type: 'finisher' });

test('an untouched player is written back exactly as he was', () => {
  const g = harness();
  g.run('S.players[9].focus="dribbling";for(let i=0;i<9;i++)trainFocusWeek(S.players[9])');
  for (const p of [...g.api.S.players, ...g.api.S.v6.transferPool, ...Object.values(g.api.S.opponentSquads).flat()]) {
    const before = copy(p);
    g.api.writeAbilities(p, g.api.abilitiesOf(p));
    assert.deepEqual({ ...copy(p), profile: null }, { ...before, profile: null }, p.name);
  }
});

test('the overall follows the attributes his position is judged by, and only those', () => {
  const g = harness(), { api } = g, start = api.abilitiesOf(striker(g));
  const sharper = api.withAttribute(start, { pos: 'ST', name: 'finishing', value: start.attributes.finishing + 10 });
  assert.equal(sharper.overall, 72, 'one of the five a striker is judged by');
  assert.equal(api.withAttribute(start, { pos: 'ST', name: 'tackling', value: 90 }).overall, 70, 'nobody judges a striker by his tackling');
  let small = start;
  for (let step = 1; step <= 5; step++) small = api.withAttribute(small, { pos: 'ST', name: 'pace', value: start.attributes.pace + step });
  assert.equal(small.overall, 71, 'five small steps count as much as one of five');
});

test('moving the overall takes every attribute with it, there and back again', () => {
  const g = harness(), { api } = g, start = api.abilitiesOf(striker(g));
  const better = api.withOverall(start, 80);
  for (const [name, value] of Object.entries(better.attributes)) assert.equal(value, Math.min(99, start.attributes[name] + 10), name);
  assert.deepEqual(copy(api.withOverall(api.withOverall(start, 99), 70).attributes), copy(start.attributes), 'a stop at 99 is not forgotten on the way back');
  assert.equal(api.withOverall(start, 90).potential, 90, 'his potential is never below what he already is');
  assert.equal(api.withPotential(start, 60).potential, 70);
});

test('what was set is what he has, and he goes on growing from there', () => {
  const g = harness(), { api } = g, p = striker(g, { profile: undefined });
  p.profile.trained = { finishing: 2.4 };
  api.refreshPlayerProfile(p);
  const wanted = api.withAttribute(api.withOverall(api.abilitiesOf(p), 76), { pos: 'ST', name: 'dribbling', value: 91 });
  api.writeAbilities(p, wanted);
  assert.equal(p.overall, 76);
  for (const [name, value] of Object.entries(wanted.attributes)) assert.equal(p[name], value, name);
  p.overall++;
  api.refreshPlayerProfile(p);
  assert.equal(p.dribbling, 92);
});

test('a new position or playing type shapes him anew at the same overall', () => {
  const g = harness(), { api } = g, p = striker(g), start = api.abilitiesOf(p);
  const back = api.reshaped(start, { ...p, pos: 'CB' });
  assert.equal(back.overall, 70);
  assert.ok(g.json('POSITION_TYPES.CB.map(([type])=>type)').includes(back.type), 'a striker’s type does not suit a defender');
  assert.ok(back.attributes.tackling > start.attributes.tackling + 15);
  const target = api.reshaped({ ...start, type: 'target' }, p);
  assert.equal(target.type, 'target');
  assert.ok(target.attributes.strength > start.attributes.strength);
});

test('a keeper is judged by his gloves', () => {
  const g = harness(), { api } = g;
  const p = api.assignPlayerProfile({ id: 'k1', name: 'Kaleci', age: 25, pos: 'GK', overall: 70, potential: 80 }, { seed: 5, type: 'keeper' });
  const start = api.abilitiesOf(p), quick = api.withAttribute(start, { pos: 'GK', name: 'reflexes', value: start.attributes.reflexes + 9 });
  assert.equal(quick.overall, 73);
  api.writeAbilities(p, quick);
  assert.equal(p.gk.reflexes, start.attributes.reflexes + 9);
  assert.equal(p.gk.handling, start.attributes.handling);
  assert.equal('reflexes' in api.abilitiesOf(striker(g)).attributes, false, 'nobody else has gloves');
});
