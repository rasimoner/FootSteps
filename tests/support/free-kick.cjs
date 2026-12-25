const assert = require('node:assert/strict');
const { labFixture } = require('./lab.cjs');

const freeKick = (position, direction = 1, skill = 90) => deadBall({ kind: 'freeKick', position, direction, skill });

function deadBall({ kind, position, direction = 1, skill = 90 }) {
  const { api, input } = labFixture({ seed: 73 }); input.match = false;
  input.teams.forEach((team, index) => { team.direction = index ? -direction : direction; });
  const simulation = api.createSimulation(input), owner = simulation.teams[0].players.at(-1);
  owner.position = { ...position }; owner.attributes.technique = owner.attributes.finishing = owner.attributes.composure = skill;
  api.beginSimulationRestart(simulation, { kind, teamId: 'home', position, taker: owner });
  return { api, simulation, owner };
}

function untilRelease(fixture) {
  let runup = false;
  for (let tick = 0; tick < 1500 && fixture.simulation.ball.restart; tick++) {
    fixture.api.stepSimulation(fixture.simulation);
    runup ||= fixture.simulation.ball.restart?.stage === 'runup';
  }
  assert.equal(fixture.simulation.ball.restart, null);
  return runup;
}

module.exports = { freeKick, deadBall, untilRelease };
