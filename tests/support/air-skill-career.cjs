const assert = require('node:assert/strict');
const { loadGame } = require('./game.cjs');
const { plain } = require('./lab.cjs');

function airSkillCareer({ kind, direction = 1, manual = false, distance = 2.8 }) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const { api } = game, simulation = api.M.simulation, control = api.careerControl(api.M);
  const team = control.team, rival = simulation.teams.find(candidate => candidate !== team);
  mirrorTeams(simulation.teams, direction);
  const owner = team.players.find(player => player.slot === 'ST'), defender = rival.players.find(player => player.slot === 'RCB');
  arrangeDuel({ owner, defender, rival }, { kind, direction, distance });
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: owner.id, position: { x: 22.35 * direction, y: 0 } });
  api.forceSimulationDribble(simulation, owner.id);
  Object.assign(simulation.ownerDecision, { selected: 'dribble', dribble: { target: { x: 32 * direction, y: 0 }, score: 100 } });
  Object.assign(control, { manual, selectedId: owner.id });
  assert.equal(simulation.workload.enabled, true);
  assert.equal(defender.duel.nextTackleTick, 0);
  return { game, api, simulation, control, owner, defender, kind, direction, manual };
}

function mirrorTeams(teams, direction) {
  for (const team of teams) {
    team.direction *= direction;
    for (const player of team.players) {
      player.heading = team.direction < 0 ? Math.PI : 0;
      player.position.x *= direction;
      player.target.x *= direction;
    }
  }
}

function arrangeDuel({ owner, defender, rival }, { kind, direction, distance }) {
  Object.assign(owner.attributes, { technique: 95, dribbling: 95, firstTouch: 95, vision: 95 });
  place(owner, 22 * direction, 0);
  place(defender, (22 + distance) * direction, kind === 'rainbow' ? .02 : 1.15);
  // A normal 1v1 in space: other centre-back and fullbacks are in their channels.
  const other = rival.players.find(player => player.slot === 'LCB');
  place(other, other.position.x, -15);
}

function place(player, x, y) {
  player.position = { x, y };
  player.target = { x, y };
}

function stepAirSkillCareer(fixture, tick) {
  const { api, control, kind, direction, manual } = fixture;
  const request = manual && tick === 0 ? { action: 'skill', kind } : manual ? { stick: { x: direction, y: 0, strength: 1 }, run: true } : {};
  api.stepDerby(control, request);
}

function airSkillCareerRecording(fixture) {
  const { api, simulation, owner, kind } = fixture;
  api.resumeLive();
  const frames = [plain(api.captureSimulationFrame(simulation))];
  for (let tick = 0; tick < 40; tick++) {
    stepAirSkillCareer(fixture, tick);
    frames.push(plain(api.captureSimulationFrame(simulation)));
  }
  return { label: kind, keeperId: owner.id, frames, reviewSide: true };
}

function saveAirSkillCareer(fixture) {
  fixture.api.pauseLive();
  fixture.game.run('save()');
  return fixture.game.storage.get('msv4');
}

module.exports = { airSkillCareer, stepAirSkillCareer, airSkillCareerRecording, saveAirSkillCareer };
