const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { labFixture, plain } = require('./support/lab.cjs');

const team = 'M.simulation.teams.find(t=>t.id==="user")';
const arrangement = 'careerControl(M).team.players.map(p=>[p.id,p.slot,p.anchor])';

function career(fixture = 0) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};S.positions[S.xi[8]]=[24,30];startMatch()`);
  return game;
}

const expected = { LW: 'LM', RW: 'RM', CAM: 'LST', ST: 'RST' };

function assertMappedSlots(home, before, mapping = expected) {
  for (const old of before) {
    const after = home.players.find(p=>p.id===old.id);
    assert.equal(after.slot, mapping[old.slot]??old.slot);
    assert.deepEqual(plain(after.position), old.position);
    assert.deepEqual(plain(after.velocity), old.velocity);
  }
}

function assertRestoredAnchors(home, before) {
  for (const old of before) {
    const after = home.players.find(p=>p.id===old.id);
    assert.equal(after.slot, old.slot);
    assert.ok(Math.abs(after.anchor.x-old.anchor.x)<1e-9 && Math.abs(after.anchor.y-old.anchor.y)<1e-9);
  }
}

test('formation command maintains role continuity, custom anchor offsets and every ball/position value', () => {
  const { api, simulation } = labFixture();
  const home = simulation.teams[0];
  home.players.find(p=>p.slot==='LW').anchor.y += .08;
  const before = plain(home.players.map(p=>({ id: p.id, slot: p.slot, anchor: p.anchor, position:p.position, velocity:p.velocity })));
  const ball = plain(simulation.ball), opponent = plain(simulation.teams[1]), clock = simulation.tick;
  api.commandSimulationTactics(simulation, { teamId: home.id, formation: '4-4-2' });
  assertMappedSlots(home, before);
  assert.equal(home.players.find(p=>p.slot==='LM').anchor.y, -.42);
  assert.deepEqual(plain(simulation.ball), ball);
  assert.deepEqual(plain(simulation.teams[1]), opponent);
  assert.equal(simulation.tick, clock);
  api.commandSimulationTactics(simulation, { teamId:home.id,formation:'4-2-3-1' });
  assertRestoredAnchors(home, before);
  // Selecting the already-active shape must not reset a custom anchor.
  api.commandSimulationTactics(simulation,{teamId:home.id,formation:'4-2-3-1'});
  assert.equal(home.players.find(p=>p.slot==='LW').anchor.y,-.42);
});

function assertCareerFormation(game, slots) {
  const now=game.json(arrangement);
  for(const [id,slot] of slots)assert.equal(now.find(p=>p[0]===id)[1],expected[slot]??slot);
  const secondStriker = game.run(team+'.players.find(p=>p.slot==="LST").id');
  assert.equal(game.run('M.matchRoles['+secondStriker+']'),'ST');
  assert.equal(game.run('M.tacticChanges.at(-1).key'),'formation');
  assert.equal(game.run('M.tacticChanges.at(-1).value'),'4-4-2');
  assert.match(game.html(), /<option selected>4-4-2<\/option>/);
}

function resumeFormationMatch(game, {view,manual}) {
  game.click('switchMatchTab',{key:'pitch'});
  game.click('resumeLive');
  assert.equal(game.run('M.pause||M.simulation.paused'),false);
  assert.equal(game.run('careerControl(M).manual'),manual);
  assert.equal(game.run('careerControl(M).selectedId===sel'),true);
  assert.equal(game.run(team+'.formation'),'4-4-2');
  assert.match(game.html(),view==='2d'?/data-sim-pitch /:/id="sim-3d-host"/);
}

for (const fixture of [0,1]) for (const {view,manual} of [{view:'2d',manual:false},{view:'3d',manual:false},{view:'3d',manual:true}]) {
  test(`match formation selector applies to the real match, fixture ${fixture}, ${view} ${manual?'player':'manager'}`,()=>{
    const game = career(fixture);
    game.run(`advanceExperimentalSeconds(18);setMatchView("${view}");setCareerControl(M,${manual},()=>({}));const beforeMatch=M.simulation;const sel=careerControl(M).selectedId;`);
    const before = game.json('[M.simulation.tick,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball,M.simulation.rngState,M.simulation.teams.flatMap(t=>t.players.map(p=>[p.id,p.position,p.velocity])),S.positions,S.xi,S.plan]');
    const opponent = game.json('M.simulation.teams.find(t=>t.id==="opponent")');
    const slots = game.json(arrangement);
    game.click('switchMatchTab',{key:'tactics'});
    assert.match(game.html(),/aria-label="Maç içi diziliş"/);
    game.click('setMatchFormation',{}, {value:'4-4-2'});
    assert.equal(game.run(team+'.formation'),'4-4-2');
    assert.equal(game.run('M.pause&&M.simulation.paused'),true);
    assert.equal(game.run('M.simulation===beforeMatch'),true);
    assert.deepEqual(game.json('[M.simulation.tick,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball,M.simulation.rngState,M.simulation.teams.flatMap(t=>t.players.map(p=>[p.id,p.position,p.velocity])),S.positions,S.xi,S.plan]'),before);
    assert.deepEqual(game.json('M.simulation.teams.find(t=>t.id==="opponent")'),opponent);
    assertCareerFormation(game, slots);
    resumeFormationMatch(game, {view,manual});
  });
}

test('pending change and injury vacancy follow the new formation instead of duplicating a slot',()=>{
  const {api,input,simulation}=labFixture();
  const home=simulation.teams[0];
  const victim=home.players.find(p=>p.slot==='CAM');
  const outgoing=home.players.find(p=>p.slot==='LW');
  simulation.match.phase='playing';
  api.requestSimulationSubstitution(simulation,{teamId:home.id,outId:outgoing.id,player:{...plain(input.teams[0].players[7]),id:'bench-wing',number:19}});
  api.injureSimulationPlayer(simulation,{playerId:victim.id,cause:'contact'});
  api.requestSimulationSubstitution(simulation,{teamId:home.id,outId:victim.id,player:{...plain(input.teams[0].players[8]),id:'bench-striker',number:20}});
  api.commandSimulationTactics(simulation,{teamId:home.id,formation:'4-4-2'});
  assert.deepEqual(plain(simulation.commands.substitutions.map(c=>c.slot)),['LM','LST']);
  api.applySimulationCommands(simulation);
  assert.equal(home.players.find(p=>p.id==='bench-wing').slot,'LM');
  assert.equal(home.players.find(p=>p.id==='bench-striker').slot,'LST');
  assert.equal(new Set(home.players.map(p=>p.slot)).size,11);
});

test('a changed formation is saved, available at half time and follows the swapped direction',()=>{
  const game=career();
  game.run('pauseLive();switchMatchTab("tactics")');
  game.click('setMatchFormation',{}, {value:'4-4-2'});
  const snapshot=game.json(arrangement);
  const reopened=loadGame({storage:game.storage,quiet:true});
  assert.deepEqual(reopened.json(arrangement),snapshot);
  assert.match(reopened.html(), /<option selected>4-4-2<\/option>/);
  reopened.run('resumeLive();advanceExperimentalSeconds(260);render();');
  assert.equal(reopened.run('M.reason'),'half');
  reopened.click('halfTab',{key:'tactics'});
  reopened.click('setMatchFormation',{}, {value:'4-2-3-1'});
  assert.equal(reopened.run('M.reason'),'half');
  assert.equal(reopened.run('M.simulation.match.half'),2);
  assert.equal(reopened.run(team+'.direction'), -1);
  assert.equal(reopened.run(team+'.formation'),'4-2-3-1');
  reopened.click('startSecondHalf');
  assert.equal(reopened.run(team+'.formation'),'4-2-3-1');
});

function wingerMovement(side, changed) {
  const {api,simulation}=labFixture();
  const team=simulation.teams[side], winger=team.players.find(player=>player.slot==='LW');
  if(changed)api.commandSimulationTactics(simulation,{teamId:team.id,formation:'4-4-2'});
  for(let step=0;step<20;step++)api.stepSimulation(simulation);
  return { position:winger.position.x*team.direction,target:winger.target.x*team.direction };
}

for(const side of [0,1]) test(`the changed wide midfielder actually moves deeper with a different target, side ${side}`,()=>{
  const old=wingerMovement(side,false), moved=wingerMovement(side,true);
  assert.ok(moved.target < old.target-5);
  assert.ok(moved.position < old.position-.025);
});

test('formation controls only modify the current V2 match and reject unsupported or repeated requests',()=>{
  const pre=loadGame({quiet:true});
  pre.run('S=fresh();init();setModal("plan");render()');
  assert.doesNotMatch(pre.html(),/data-action="setMatchFormation"/);
  pre.run('startLegacyMatch();switchMatchTab("tactics")');
  assert.doesNotMatch(pre.html(),/data-action="setMatchFormation"/);
  const game=career();
  game.run('pauseLive();switchMatchTab("tactics")');
  const state=game.json('[M.simulation,M.tacticChanges,S.positions]');
  game.run('setMatchFormation("3-5-2");setMatchFormation("constructor");setMatchFormation("4-2-3-1")');
  assert.deepEqual(game.json('[M.simulation,M.tacticChanges,S.positions]'),state);
});

test('the formation command retains player orders and normal manager decisions while paused',()=>{
  const game=career();
  const id=game.run(team+'.players.find(p=>p.slot==="RW").id');
  game.run('pauseLive();setMatchOrder('+id+',"wide");switchMatchTab("tactics")');
  const before=game.json('[M.simulation.tick,M.simulation.ball,M.hg,M.ag]');
  game.click('setMatchFormation',{}, {value:'4-4-2'});
  game.click('setMatchTactic',{key:'press'}, {value:'Yüksek'});
  game.run('shoutLive("brave",'+id+')');
  assert.equal(game.run(team+'.players.find(p=>p.id==='+id+').instruction'),'wide');
  assert.equal(game.run(team+'.tactics.press'),'Yüksek');
  assert.equal(game.run(team+'.formation'),'4-4-2');
  assert.deepEqual(game.json('[M.simulation.tick,M.simulation.ball,M.hg,M.ag]'),before);
});

test('the career substitution screen sends a new striker into the remapped slot',()=>{
  const game=career();
  game.run('pauseLive();switchMatchTab("tactics")');
  game.click('setMatchFormation',{}, {value:'4-4-2'});
  const outgoing=game.run(team+'.players.find(p=>p.slot==="LST").id');
  const incoming=game.run('eligibleSubstitutes()[0].id');
  const position=game.json('M.matchPositions['+outgoing+']');
  game.run('subUI();setSubOut('+outgoing+');subUI()');
  assert.match(game.html(),/Rol: ST/);
  assert.equal(game.api.doSub(incoming,outgoing),true);
  assert.equal(game.run(team+'.players.find(p=>p.id==='+incoming+').slot'),'LST');
  assert.equal(game.run('M.active.includes('+incoming+') && !M.active.includes('+outgoing+')'),true);
  assert.equal(game.run('M.matchRoles['+incoming+']'),'ST');
  assert.deepEqual(game.json('M.matchPositions['+incoming+']'),position);
});
