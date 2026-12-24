/* Who plays for a league club when someone joins it, leaves it or changes position (core/league/rival-squad.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const { api } = loadGame({ quiet: true });
const ROLES = [...api.OPPONENT_ROLES];
const club = () => ROLES.map((position, index) => ({ id: `p${index}`, position, overall: index < 11 ? 70 : 64 }));
const man = (position, overall) => ({ id: 'new', position, overall });
const place = (squad, id) => squad.findIndex(player => player.id === id);
const sound = squad => ROLES.slice(0, 11).forEach((role, index) => assert.equal(squad[index].position, role, `place ${index}`));

test('a better man takes the place of the weakest starter in his position', () => {
  const squad = club();
  squad[2].overall = 73;
  api.joinSquad(squad, man('CB', 75));
  assert.equal(squad.length, 17);
  assert.equal(place(squad, 'new'), 3);
  assert.ok(place(squad, 'p3') >= 11, 'whose place he took sits on the bench');
  sound(squad);
});

test('a weaker man waits on the bench', () => {
  const squad = club();
  api.joinSquad(squad, man('ST', 60));
  assert.equal(place(squad, 'new'), 16);
  assert.equal(place(squad, 'p10'), 10);
});

test('a keeper who becomes a striker leaves the goal to the second one', () => {
  const squad = club();
  Object.assign(squad[0], { position: 'ST', overall: 80 });
  api.settleInSquad(squad, squad[0]);
  assert.equal(place(squad, 'p11'), 0, 'the second keeper');
  assert.equal(place(squad, 'p0'), 10, 'and he leads the attack');
  sound(squad);
});

test('a starter who lost his level makes way, one nobody can replace stays', () => {
  const squad = club();
  squad[4].overall = 50;
  api.settleInSquad(squad, squad[4]);
  assert.equal(place(squad, 'p4'), 4, 'there is no second right back');
  squad[5].overall = 50;
  api.settleInSquad(squad, squad[5]);
  assert.equal(place(squad, 'p13'), 5);
  sound(squad);
});

test('when a starter leaves the best man on the bench steps up', () => {
  const squad = club();
  api.joinSquad(squad, man('ST', 68));
  api.leaveSquad(squad, squad[10]);
  assert.equal(squad.length, 16);
  assert.equal(place(squad, 'p10'), -1);
  assert.equal(place(squad, 'new'), 10);
  sound(squad);
});
