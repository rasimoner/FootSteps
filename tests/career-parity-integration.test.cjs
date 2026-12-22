const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function removeOptionalProfiles(sim) {
  const opponent = sim.teams.find(team => team.id === 'opponent');
  delete opponent.coachStyle;
  const players = sim.teams.flatMap(team => team.players);
  for (const player of players) {
    delete player.positionProfile;
    delete player.positionSuitability;
    delete player.attributes.careerTraits;
    delete player.workload.offBallRun;
  }
}

function assertMigratedPlayerProfiles(migrated) {
  for (const player of migrated.teams.flatMap(team => team.players)) {
    assert.equal(player.positionProfile, null);
    assert.equal(player.attributes.careerTraits, null);
    assert.equal(player.workload.offBallRun, null);
  }
}

for (const packed of [false, true]) test(`schema 13 ${packed ? 'packed' : 'unpacked'} active career migrates all optional V2 profiles together without changing the match`, () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();advanceExperimentalSeconds(15);pauseLive();save()');
  const state = JSON.parse(game.storage.get('msv4'));
  state.schemaVersion = 13;
  const active = game.api.unpackMatchSnapshot(state.activeMatchV71);
  const sim = active.simulationCheckpoint.state;
  removeOptionalProfiles(sim);
  const physicalState = checkpoint => JSON.stringify([checkpoint.ball, checkpoint.tick, checkpoint.rngState, checkpoint.match,
    checkpoint.teams.map(team => [team.tactics, team.players.map(player => [player.position, player.velocity, player.attributes.fitness, player.attributes.passing])])]);
  const before = physicalState(sim);
  state.activeMatchV71 = packed ? game.api.packExperimentalMatch(active) : active;
  game.api.migrateSave(state);
  const migrated = game.api.unpackMatchSnapshot(state.activeMatchV71).simulationCheckpoint.state;
  assert.equal(state.schemaVersion, game.api.SAVE_SCHEMA);
  assert.equal(physicalState(migrated), before);
  assert.equal(migrated.teams.find(team => team.id === 'opponent').coachStyle, null);
  assertMigratedPlayerProfiles(migrated);
  assert.equal(game.api.SAVE_MIGRATIONS.filter(step => step.from === 13).length, 1);
});

test('new career applies role suitability and dynamic traits together, while the opponent keeps its tactical identity', () => {
  const { api, run } = loadGame({ quiet: true });
  run('S=fresh();init();S.matchSalt=73;startMatch()');
  const sim = api.M.simulation;
  const own = sim.teams.find(team => team.id === 'user'), opponent = sim.teams.find(team => team.id === 'opponent');
  assert.ok(opponent.coachStyle);
  const player = own.players.find(p => p.slot === 'ST');
  assert.ok(player.positionProfile);
  assert.ok(player.attributes.careerTraits);
  const raw = player.positionProfile.skills.offBall;
  assert.ok(Number.isFinite(raw));
  player.slot = 'LCB';
  api.applyPositionSuitability(player);
  assert.ok(player.positionSuitability < 1);
  assert.ok(player.attributes.offBall < raw);
  assert.ok(Number.isFinite(api.careerOffBallSkill(player)));
  assert.ok(Number.isFinite(api.effectiveCareerSkill(player, 'tackling')));
  player.slot = 'ST';
  api.applyPositionSuitability(player);
  assert.equal(player.attributes.offBall, raw);
});
