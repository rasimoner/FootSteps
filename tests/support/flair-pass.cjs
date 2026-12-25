const assert = require('node:assert/strict');
const { labFixture } = require('./lab.cjs');

function passFixture(kind, direction = 1) {
  const { api, input } = labFixture({ seed: 73 });
  input.match = false; input.durationSeconds = 420;
  input.teams.forEach((team, index) => { team.direction = index ? -direction : direction; });
  const simulation = api.createSimulation(input), owner = simulation.teams[0].players.at(-1), receiver = simulation.teams[0].players.find(player => player.slot === 'CAM');
  for (const team of simulation.teams) for (const player of team.players) { player.position = { x: -40 * direction, y: 25 }; player.target = { ...player.position }; }
  owner.position = { x: 20 * direction, y: 0 }; owner.heading = (direction < 0 ? Math.PI : 0) + (kind === 'backheel' ? Math.PI : 0);
  receiver.position = { x: (kind === 'backheel' ? 31 : 40) * direction, y: 3 };
  Object.assign(owner.attributes, { passing: 95, technique: 95, firstTouch: 95, vision: 95 });
  api.placeSimulationBall(simulation, { teamId: owner.teamId, ownerId: owner.id, position: { x: owner.position.x + Math.cos(owner.heading) * .35, y: owner.position.y + Math.sin(owner.heading) * .35 } });
  api.requestSimulationPass(simulation, { toId: receiver.id, lofted: kind === 'rabona', target: { ...receiver.position } });
  return { api, simulation, owner, receiver, kind };
}

function untilPass(fixture) {
  const { api, simulation } = fixture;
  for (let tick = 0; tick < 90 && !simulation.events.some(event => event.type === 'pass'); tick++) api.stepSimulation(simulation);
  const pass = simulation.events.find(event => event.type === 'pass');
  assert.ok(pass, 'a special pass must release through the live owner path');
  return pass;
}

module.exports = { passFixture, untilPass };
