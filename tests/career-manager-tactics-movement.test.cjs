const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function sample({ manual, approach, fixture }) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};S.plan.approach=${JSON.stringify(approach)};startMatch()`);
  const { M, careerControl, placeSimulationBall, forceSimulationDribble, stepDerby } = game.api;
  const simulation = M.simulation, control = careerControl(M), user = control.team;
  const owner = user.players.find(player => player.slot === 'ST');
  const wing = user.players.find(player => player.slot === 'RW');
  const direction = user.direction;
  for (const team of simulation.teams) for (const [index, player] of team.players.entries()) {
    player.position = { x: (team.id === user.id ? -20 : 20) * direction, y: (index - 5) * 3 };
    player.nextDecisionTick = 0;
  }
  owner.position = { x: -8 * direction, y: 0 };
  wing.position = { x: -10 * direction, y: 18 };
  placeSimulationBall(simulation, { position: { ...owner.position }, teamId: user.id, ownerId: owner.id });
  forceSimulationDribble(simulation, owner.id);
  Object.assign(control, { manual, selectedId: owner.id });
  for (let step = 0; step < 8; step++) stepDerby(control, manual ? { x: direction, y: 0, run: true } : {});
  return { wingTarget: wing.target.y, wingPosition: wing.position.y, ownerPosition: owner.position, selected: control.selectedId, ownerId: owner.id };
}

for (const fixture of [0, 1]) for (const manual of [false, true]) {
  test(`attacking approach moves the actual winger in fixture ${fixture}, ${manual ? 'player' : 'manager'} mode`, () => {
    const wide = sample({ manual, fixture, approach: 'Kanatlar' });
    const central = sample({ manual, fixture, approach: 'Merkez' });
    assert.ok(wide.wingTarget > central.wingTarget + 2, 'wider tactical target');
    assert.ok(wide.wingPosition > central.wingPosition + .1, 'the player actually moved wider');
    if (manual) {
      assert.deepEqual(wide.ownerPosition, central.ownerPosition, 'manual carrier remains under joystick control');
      assert.equal(wide.selected, wide.ownerId);
      assert.equal(central.selected, central.ownerId);
    }
  });
}
