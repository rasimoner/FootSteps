const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const team = 'M.simulation.teams.find(t=>t.id==="user")';
const opponent = 'M.simulation.teams.find(t=>t.id==="opponent")';
function career(setup = '', fixture = 0) {
  const game = loadGame({quiet:true});
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};${setup};startMatch()`);
  return game;
}

const swap = 'const st=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="ST");const cb=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="CB");[S.positions[st.id],S.positions[cb.id]]=[S.positions[cb.id],S.positions[st.id]]';
const playerIn = id => team+'.players.find(p=>p.id==='+id+')';

for (const fixture of [0,1]) for (const manual of [false,true]) {
  test(`real career striker at centre back has positional penalties, fixture ${fixture}, manual ${manual}`, () => {
    const game = career(swap,fixture);
    game.run(`setCareerControl(M,${manual},()=>({x:0,y:0}))`);
    const id = game.run('st.id');
    const raw = game.json('st');
    const actual = game.json(playerIn(id));
    assert.match(actual.slot,/CB/);
    assert.equal(actual.positionSuitability,.45);
    assert.ok(Math.abs(actual.attributes.tackling-raw.tackling*.67)<1e-8);
    assert.ok(Math.abs(actual.attributes.positioning-raw.positioning*.67)<1e-8);
    for (const key of ['pace','acceleration','strength','stamina','fitness']) assert.equal(actual.attributes[key],raw[key]);
    assert.equal(game.run('M.positionSuitability[st.id]'),.45);
    assert.equal(game.run('careerControl(M).manual'),manual);
    assert.equal(game.run('st.tackling'),raw.tackling);
    assert.ok(game.json(opponent+'.players').every(p=>p.positionSuitability===1));
  });
}

test('switching formation back restores base skills without healing fitness or moving positions', () => {
  const game=career();
  const expression=team+'.players.find(p=>p.slot==="CAM")';
  const original=game.json(expression);
  const player=playerIn(original.id);
  game.run(player+'.attributes.fitness=78;pauseLive()');
  const physical=game.json(player+'.position');
  game.run('setMatchFormation("4-4-2")');
  const changed=game.json(player);
  assert.equal(changed.slot,'LST');
  assert.equal(changed.positionSuitability,.45);
  assert.ok(changed.attributes.finishing<original.attributes.finishing);
  assert.deepEqual(changed.position,physical);
  game.run('setMatchFormation("4-2-3-1")');
  const restored=game.json(player);
  assert.equal(restored.attributes.finishing,original.attributes.finishing);
  assert.equal(restored.attributes.fitness,78);
  assert.equal(restored.positionSuitability,1);
  assert.deepEqual(restored.position,physical);
});

test('incoming bench player uses the occupied slot, not their natural role', () => {
  const game=career();
  game.run(`const out=${team}.players.find(p=>p.slot==="LCB");
    const reserve=S.players.find(p=>!M.active.includes(p.id)&&p.pos!=="GK"&&!p.pos.includes("CB"));
    const incoming=careerSimulationPlayer(reserve);
    requestSimulationSubstitution(M.simulation,{teamId:"user",outId:out.id,player:incoming});
    applySimulationCommands(M.simulation)`);
  const id=game.run('reserve.id');
  const actual=game.json(playerIn(id));
  assert.equal(actual.slot,'LCB');
  assert.ok(actual.positionSuitability<1);
  assert.ok(actual.attributes.tackling<game.run('reserve.tackling'));
  assert.equal(actual.attributes.pace,game.run('reserve.pace'));
});

test('outfield emergency keeper cannot inherit ordinary goalkeeper ability', () => {
  const game=career('const gk=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="GK");const st=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="ST");[S.positions[gk.id],S.positions[st.id]]=[S.positions[st.id],S.positions[gk.id]]');
  const player=game.json(playerIn(game.run('st.id')));
  assert.equal(player.slot,'GK');
  assert.equal(player.positionSuitability,.12);
  assert.ok(player.attributes.gk.reflexes<30);
  assert.equal(player.attributes.pace,game.run('st.pace'));
});

test('checkpoint retains base skills and restores the right role after save and restore', () => {
  const game=career();
  const id=game.run(team+'.players.find(p=>p.slot==="CAM").id');
  const player=playerIn(id);
  const raw=game.run(player+'.attributes.finishing');
  game.run('pauseLive();setMatchFormation("4-4-2");save()');
  const reopened=loadGame({quiet:true,storage:game.storage});
  assert.equal(reopened.run(player+'.positionSuitability'),.45);
  reopened.run('setMatchFormation("4-2-3-1")');
  assert.equal(reopened.run(player+'.attributes.finishing'),raw);
});

test('schema 13 active match migration does not retroactively change player attributes', () => {
  const game=career(swap);
  game.run('pauseLive();save()');
  const state=JSON.parse(game.storage.get('msv4'));
  state.schemaVersion=13;
  const active=game.api.unpackMatchSnapshot(state.activeMatchV71);
  for(const player of active.simulationCheckpoint.state.teams.flatMap(t=>t.players)) {
    delete player.positionProfile;
    delete player.positionSuitability;
  }
  const previous=active.simulationCheckpoint.state;
  const before=JSON.stringify([previous.ball,previous.tick,previous.rngState,previous.teams.map(t=>t.players.map(p=>p.attributes))]);
  state.activeMatchV71=game.api.packExperimentalMatch(active);
  game.api.migrateSave(state);
  const migrated=game.api.unpackMatchSnapshot(state.activeMatchV71).simulationCheckpoint.state;
  assert.equal(JSON.stringify([migrated.ball,migrated.tick,migrated.rngState,migrated.teams.map(t=>t.players.map(p=>p.attributes))]),before);
  assert.ok(migrated.teams.flatMap(t=>t.players).every(p=>p.positionProfile===null));
});

test('declared secondary role remains fully effective; related unfamiliar role receives only the near-position weight', () => {
  const game=career();
  game.run(`const source=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="ST");
    const positionInput=role=>({...careerSimulationPlayer({...source,pos:role}),teamId:"user",slot:"CAM"});
    const anchors=MATCH_SIM_DATA.formations["4-2-3-1"];
    const secondary=createSimulationPlayer(positionInput("ST/CAM"),anchors);
    const near=createSimulationPlayer(positionInput("ST"),anchors)`);
  assert.equal(game.run('secondary.positionSuitability'),1);
  assert.equal(game.run('secondary.attributes.passing'),game.run('source.passing'));
  assert.equal(game.run('near.positionSuitability'),.72);
  assert.ok(Math.abs(game.run('near.attributes.passing')-game.run('source.passing')*(1-.3*(1-.72)))<1e-8);
});
