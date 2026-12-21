const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const opponent = 'M.simulation.teams.find(t=>t.id==="opponent")';
const user = 'M.simulation.teams.find(t=>t.id==="user")';

function career(fixture = 0) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch()`);
  return game;
}

for (const [fixture, expected] of [[0,{press:'Düşük',line:'Geride'}],[2,{press:'Yüksek',line:'Önde'}],
  [5,{tempo:'Yüksek'}],[11,{mentality:'Cesur'}],[13,{passingStyle:'Direkt'}],[15,{passingStyle:'Kısa'}]]) {
  test(`career fixture ${fixture} begins with its real opponent identity`, () => {
    const game = career(fixture);
    const tactics = game.json(opponent+'.tactics');
    for (const [key,value] of Object.entries(expected)) assert.equal(tactics[key],value);
    assert.equal(game.run(user+'.tactics.press'),'Normal');
  });
}

function atMinute(game, minute, [ownGoals, opponentGoals]) {
  game.run(`M.simulation.tick=Math.ceil(M.simulation.clock.totalTicks*${minute}/90)-1;
    M.simulation.clock.stoppedTicks=0;M.simulation.workload.enabled=false;M.simulation.paused=false;M.simulation.match.half=2;M.simulation.match.phase="playing";
    M.simulation.match.score.user=${ownGoals};M.simulation.match.score.opponent=${opponentGoals};
    (careerDriver(M)??(()=>stepSimulation(M.simulation)))()`);
}

for (const fixture of [0,7,2,19]) for (const manual of [false,true]) {
  test(`opponent adapts to score and restores its style, fixture ${fixture}, manual ${manual}`, () => {
    const game = career(fixture);
    game.run(`setCareerControl(M,${manual},()=>({x:0,y:0}))`);
    const original = game.json(opponent+'.tactics');
    const own = game.json(user+'.tactics');
    atMinute(game,54,[1,0]);
    assert.deepEqual(game.json(opponent+'.tactics'),original);
    atMinute(game,55,[1,0]);
    assert.equal(game.run(opponent+'.tactics.press'),'Yüksek');
    atMinute(game,70,[1,0]);
    assert.equal(game.run(opponent+'.tactics.mentality'),'Cesur');
    atMinute(game,72,[0,1]);
    assert.equal(game.run(opponent+'.tactics.press'),'Düşük');
    assert.equal(game.run(opponent+'.tactics.mentality'),'Temkinli');
    atMinute(game,75,[1,1]);
    assert.deepEqual(game.json(opponent+'.tactics'),original);
    assert.deepEqual(game.json(user+'.tactics'),own);
    assert.equal(game.run('careerControl(M).manual'),manual);
    const count = game.run('M.simulation.events.filter(e=>e.type==="tactics"&&e.teamId==="opponent").length');
    game.run('stepSimulation(M.simulation)');
    assert.equal(game.run('M.simulation.events.filter(e=>e.type==="tactics"&&e.teamId==="opponent").length'),count);
  });
}

test('opponent coach state survives a checkpoint without changing the match on restore', () => {
  const game = career(0);
  atMinute(game,76,[1,0]);
  game.run('const restored = restoreSimulation(snapshotSimulation(M.simulation))');
  assert.deepEqual(game.json('restored.teams.find(t=>t.id==="opponent").tactics'),game.json(opponent+'.tactics'));
  assert.equal(game.run('restored.rngState'),game.run('M.simulation.rngState'));
  game.run('restored.match.score.opponent=1;stepSimulation(restored)');
  assert.equal(game.run('restored.teams.find(t=>t.id==="opponent").tactics.press'),'Düşük');
});

test('format 13 active career retains its original tactics and state on migration', () => {
  const game = career(0);
  game.run('pauseLive();save()');
  const state = JSON.parse(game.storage.get('msv4'));
  state.schemaVersion = 13;
  const active = game.api.unpackMatchSnapshot(state.activeMatchV71);
  const previous = active.simulationCheckpoint.state;
  const team = previous.teams.find(t=>t.id==='opponent');
  delete team.coachStyle;
  const before = JSON.stringify([previous.ball, previous.tick, previous.rngState, team.tactics]);
  state.activeMatchV71 = game.api.packExperimentalMatch(active);
  game.api.migrateSave(state);
  const migrated = game.api.unpackMatchSnapshot(state.activeMatchV71).simulationCheckpoint.state;
  const migratedTeam = migrated.teams.find(t=>t.id==='opponent');
  assert.equal(migratedTeam.coachStyle, null);
  assert.equal(JSON.stringify([migrated.ball,migrated.tick,migrated.rngState,migratedTeam.tactics]),before);
});
