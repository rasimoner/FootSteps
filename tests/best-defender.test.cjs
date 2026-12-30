const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');

const outfield = ({ players }) => players.filter(({ slot }) => slot !== 'GK');

// Everybody of the defending side far away from where it happens.
function emptyPitch(options) {
  const scene = defendingSide({ side: 0, ...options });
  for (const player of outfield(scene.team)) scene.place(player, scene.at(75, 28));
  return scene;
}

test('the button gives the player the man who is in front of a runner, not the nearer one he has run past', () => {
  const scene = emptyPitch({ ball: [35, 0] }), { api, simulation, team, at, by, carrier } = scene, facing = scene.place(by('RCB'), at(26, 1));
  scene.place(by('LCM'), at(37.5, 0));
  carrier.velocity = { x: -7 * team.direction, y: 0 };
  assert.equal(api.bestDefender(simulation, team, { candidates: outfield(team) }).slot, facing.slot);
});

test('at a ball nobody has it gives him the one who is there first', () => {
  const scene = emptyPitch({ ball: [35, 0] }), { api, simulation, team, at, by } = scene, first = scene.place(by('LCM'), at(41, 0));
  scene.place(by('RCB'), at(26, 0));
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: null, position: at(38, 0) });
  assert.equal(api.bestDefender(simulation, team, { candidates: outfield(team) }).slot, first.slot);
});

test('the one he steers already is not offered again', () => {
  const scene = emptyPitch({ ball: [35, 0] }), { api, simulation, team, at, by } = scene, steered = scene.place(by('RCB'), at(33, 0)), next = scene.place(by('LCB'), at(28, -3));
  assert.equal(api.bestDefender(simulation, team, { candidates: outfield(team).filter(player => player !== steered) }).slot, next.slot);
});
