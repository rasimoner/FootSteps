const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function career() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73');
  return game;
}

test('pre-match tactics and custom lineup positions reach the actual V2 team', () => {
  const game = career();
  game.run('setCareerTactic("press","Yüksek");setCareerTactic("line","Geride");setCareerTactic("tempo","Yüksek");setCareerTactic("passingStyle","Direkt");setCareerTactic("mentality","Cesur");setCareerTactic("width","Geniş");toggleTeamOrder("compact","career");S.positions[S.xi[8]]=[24,30];startMatch()');
  const actual = game.json('M.simulation.teams.find(team=>team.id==="user").tactics');
  assert.deepEqual(actual, { press: 'Yüksek', line: 'Geride', tempo: 'Yüksek', passingStyle: 'Direkt', mentality: 'Cesur', width: 'Dar', approach: 'Dengeli' });
  assert.deepEqual(game.json('M.matchPositions[S.xi[8]]'), [24,30]);
  const anchor = game.json('M.simulation.teams.find(team=>team.id==="user").players.find(player=>player.id===S.xi[8]).anchor');
  const reference = career();
  reference.run('startMatch()');
  assert.notDeepEqual(anchor, reference.json('M.simulation.teams.find(team=>team.id==="user").players.find(player=>player.id===S.xi[8]).anchor'));
});

test('quick manager decisions change the V2 team without changing the opponent or stepping the clock', () => {
  const game = career();
  game.run('startMatch();pauseLive()');
  const opponent = game.json('M.simulation.teams.find(team=>team.id==="opponent").tactics');
  const tick = game.run('M.simulation.tick');
  for (const [decision, key, value] of [['attack','mentality','Cesur'],['safe','mentality','Temkinli'],['press','press','Yüksek']]) {
    game.run('pauseLive();resume('+JSON.stringify(decision)+')');
    assert.equal(game.run('M.simulation.teams.find(team=>team.id==="user").tactics.'+key), value);
    assert.deepEqual(game.json('M.simulation.teams.find(team=>team.id==="opponent").tactics'), opponent);
    assert.equal(game.run('M.simulation.tick'), tick);
  }
});

test('pre-match attacking approach and live changes alter actual V2 spacing without advancing time', () => {
  const game = career();
  game.run('setCareerTactic("approach","Kanatlar");startMatch();pauseLive()');
  const team = 'M.simulation.teams.find(team=>team.id==="user")';
  assert.equal(game.run(team+'.tactics.approach'), 'Kanatlar');
  game.run('M.simulation.ball.teamId="user"');
  const wide = game.run('simTeamShape(M.simulation,'+team+').width');
  const tick = game.run('M.simulation.tick');
  game.run('setMatchTactic("approach","Merkez")');
  assert.equal(game.run(team+'.tactics.approach'), 'Merkez');
  const central = game.run('simTeamShape(M.simulation,'+team+').width');
  assert.ok(wide > central);
  assert.equal(game.run('M.simulation.tick'), tick);
});

for (const fixture of [0, 1]) for (const manual of [false, true]) {
  test(`tactical changes preserve the match and control in fixture ${fixture}, ${manual ? 'player' : 'manager'} mode`, () => {
    const game = career();
    game.run(`S.fixture=${fixture};startMatch();pauseLive();setCareerControl(M,${manual},()=>({}))`);
    const before = game.json('[M.simulation.tick,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.flatMap(team=>team.players.map(player=>player.position))]');
    const selection = game.run('careerControl(M).selectedId');
    const opponent = game.json('M.simulation.teams.find(team=>team.id==="opponent").tactics');
    game.run('switchMatchTab("tactics");setMatchTactic("press","Yüksek");setMatchTactic("approach","Kanatlar");toggleTeamOrder("compact","match");switchMatchTab("pitch");resumeLive()');
    assert.deepEqual(game.json('[M.simulation.tick,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.flatMap(team=>team.players.map(player=>player.position))]'), before);
    assert.equal(game.run('careerControl(M).manual'), manual);
    assert.equal(game.run('careerControl(M).selectedId'), selection);
    assert.equal(game.run('careerControl(M).team.tactics.press'), 'Yüksek');
    assert.equal(game.run('careerControl(M).team.tactics.approach'), 'Kanatlar');
    assert.equal(game.run('careerControl(M).team.tactics.width'), 'Dar');
    assert.deepEqual(game.json('M.simulation.teams.find(team=>team.id==="opponent").tactics'), opponent);
  });
}

test('all pre-match legacy instruction labels reach the corresponding V2 command', () => {
  const game = career();
  game.run('const striker=S.xi.find(id=>S.players.find(p=>p.id===id).pos.includes("ST"));const midfielder=S.xi.find(id=>S.players.find(p=>p.id===id).pos.includes("CM"));const defender=S.xi.find(id=>S.players.find(p=>p.id===id).pos.includes("CB"));setInstruction(striker,"Ceza sahasında kal");setInstruction(midfielder,"Merkeze yaklaş ve oyunu kur");setInstruction(defender,"Pozisyonunu kor");startMatch()');
  for (const [name,key] of [['striker','box'],['midfielder','creator'],['defender','stay']]) {
    assert.equal(game.run('M.simulation.teams.find(team=>team.id==="user").players.find(p=>p.id==='+name+').instruction'), key);
  }
});

for (const manual of [false, true]) test(`sideline encouragement changes AI reaction without overriding ${manual ? 'manual' : 'manager'} control`, () => {
  const game = career();
  game.run(`startMatch();pauseLive();setCareerControl(M,${manual},()=>({}))`);
  const player = game.run('careerControl(M).team.players.find(p=>p.slot==="RW").id');
  game.run('S.players.find(p=>p.id==='+player+').form=70;shoutLive("fight",'+player+')');
  assert.equal(game.run('M.simulation.events.filter(e=>e.type==="motivation").at(-1).effective'), true);
  assert.ok(game.run('motivatedReactionTicks(M.simulation,careerControl(M).team.players.find(p=>p.id==='+player+')) < careerControl(M).team.players.find(p=>p.id==='+player+').limits.reactionTicks'));
  assert.equal(game.run('careerControl(M).manual'), manual);
  assert.equal(game.run('M.simulation.events.filter(e=>e.type==="motivation").at(-1).teamId'), 'user');
});

test('older V2 active saves restore the chosen approach without changing physics, clock or RNG', () => {
  const game = career();
  game.run('startMatch();pauseLive();M.approach="Kanatlar";save()');
  const raw = JSON.parse(game.storage.get('msv4'));
  raw.schemaVersion = 10;
  const active = game.api.unpackMatchSnapshot(raw.activeMatchV71);
  const team = active.simulationCheckpoint.state.teams.find(team=>team.id==='user');
  delete team.tactics.approach;
  const before = JSON.stringify([active.simulationCheckpoint.state.ball, active.simulationCheckpoint.state.tick, active.simulationCheckpoint.state.rngState]);
  raw.activeMatchV71 = game.api.packExperimentalMatch(active);
  game.api.migrateSave(raw);
  const restored = game.api.unpackMatchSnapshot(raw.activeMatchV71).simulationCheckpoint.state;
  assert.equal(restored.teams.find(team=>team.id==='user').tactics.approach,'Kanatlar');
  assert.equal(JSON.stringify([restored.ball,restored.tick,restored.rngState]),before);
});

test('coach response survives a checkpoint and ends after ten match minutes', () => {
  const game = career();
  game.run('startMatch();pauseLive();teamTalk("belief")');
  assert.equal(game.run('M.simulation.events.filter(e=>e.type==="motivation").at(-1).effective'), true);
  const response = game.json('M.simulation.teams.find(t=>t.id==="user").players.find(p=>p.coachResponse).coachResponse');
  game.run('save()');
  const reopened = loadGame({ storage: game.storage, quiet: true });
  assert.deepEqual(reopened.json('M.simulation.teams.find(t=>t.id==="user").players.find(p=>p.coachResponse).coachResponse'), response);
  reopened.run('M.simulation.matchTime='+response.untilMatchSecond);
  assert.equal(reopened.run('(()=>{const p=M.simulation.teams.find(t=>t.id==="user").players.find(p=>p.coachResponse);return motivatedReactionTicks(M.simulation,p)===p.limits.reactionTicks})()'), true);
});

test('2D and 3D read one V2 match, tactics are shared and changing view does not restart football', () => {
  const game = career();
  game.run('startMatch();advanceExperimentalSeconds(30);pauseLive();const original=M.simulation;const originalTick=original.tick;const originalScore=[M.hg,M.ag];const originalBall=JSON.stringify(original.ball);setMatchView("2d")');
  assert.match(game.html(), /data-sim-pitch /);
  assert.equal(game.run('M.experimental && M.simulation===original'), true);
  game.run('setMatchTactic("approach","Merkez");setMatchView("3d")');
  assert.equal(game.run('M.simulation===original && M.simulation.tick===originalTick'), true);
  assert.deepEqual(game.json('[M.hg,M.ag]'), game.json('originalScore'));
  assert.equal(game.run('JSON.stringify(original.ball)===originalBall'), true);
  assert.equal(game.run('M.simulation.teams.find(t=>t.id==="user").tactics.approach'), 'Merkez');
  assert.match(game.html(), /id="sim-3d-host"/);
});
