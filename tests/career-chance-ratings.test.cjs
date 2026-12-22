const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const equalRating = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);

function match(fixture = 0, manual = false, opponent = false) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.fixture=${fixture};startMatch();pauseLive();setCareerControl(M,${manual},()=>({}));
    const sim=M.simulation;
    const attack=sim.teams.find(t=>t.id==='${opponent ? 'opponent' : 'user'}');
    const defence=sim.teams.find(t=>t!==attack);
    const striker=attack.players.find(p=>p.slot==='ST');
    const defender=defence.players.find(p=>p.slot==='LCB');
    const keeper=defence.players.find(p=>p.slot==='GK');
    const dir=attack.direction;
    function emit(type, fields={}) {return emitSimulationEvent(sim,{type,...fields});}
    function time(t){sim.time=t;sim.physicsTime=t;sim.tick=Math.round(t*10);}
    function rating(seconds){return simulationPlayerRatings(sim,seconds==null?{}:{time:seconds})[striker.id].rating;}
    function shot(xg=.23, y=0){
      time(4);striker.position={x:42*dir,y};striker.heading=dir>0?0:Math.PI;
      placeSimulationBall(sim,{teamId:attack.id,ownerId:striker.id,position:{...striker.position}});
      releaseSimulationShot(sim,striker,{...evaluateSimulationShot(sim,striker),xg});
      return sim.ball.shot.eventIndex;
    }
  `);
  return game;
}

for (const fixture of [0,1]) for (const manual of [false,true]) {
  test(`an actual beaten defender earns one bonus, fixture ${fixture}, manual ${manual}`, () => {
    const g=match(fixture,manual,fixture===1);
    g.run(`time(1);striker.position={x:26*dir,y:0};defender.position={x:27*dir,y:0};defender.duel.state='jockey';
      placeSimulationBall(sim,{teamId:attack.id,ownerId:striker.id,position:{...striker.position}});
      sim.ownerDecision.selected='dribble';startCarry(sim,striker);
      trackSimulationBeats(sim);emit('skill',{fromId:striker.id,success:true});
      striker.position={x:32*dir,y:0};time(1.1);trackSimulationBeats(sim);trackSimulationBeats(sim);`);
    assert.equal(g.run('sim.events.filter(e=>e.type==="beat").length'),1);
    equalRating(g.run('rating(1)'),6.5);
    equalRating(g.run('rating()'),6.535);
    assert.equal(g.run('simulationPlayerRatings(sim)[striker.id].dribbles'),1);
  });
}

test('a real wide shot settles a big miss only when the shot is over', () => {
  const g=match();
  g.run(`const id=shot(.23,8);sim.teams.flatMap(t=>t.players).forEach(p=>p.sentOff=true);
    Object.assign(sim.ball,{position:{x:52.2*dir,y:8},velocity:{x:20*dir,y:0},height:0,verticalVelocity:0});
    time(4.1);captureSimulationPlayerPositions(sim);advanceSimulationShotBall(sim);`);
  assert.equal(g.run('sim.events.filter(e=>e.type==="wide").length'),1);
  equalRating(g.run('rating(4)'),6.5);
  equalRating(g.run('rating()'),6.39);
  assert.equal(g.run('simulationPlayerRatings(sim)[striker.id].shots'),1);
});

test('a saved high-xG shot is not a miss; keeper and shot credit stay unchanged', () => {
  const g=match();
  g.run(`const id=shot();time(4.3);sim.events[id].onTarget=true;
    emit('save',{toId:striker.id,fromId:keeper.id,success:true,onTarget:true,kind:'catch'});
    emit('keeperClaim',{fromId:keeper.id,success:true,kind:'save'});`);
  equalRating(g.run('rating(4.1)'),6.5);
  equalRating(g.run('rating()'),6.575);
  equalRating(g.run('simulationPlayerRatings(sim)[keeper.id].rating'),6.6);
});

test('a post or block can still go in; the final goal is never penalized', () => {
  const g=match();
  g.run(`const id=shot();time(4.3);emit('post',{fromId:striker.id,success:true});
    time(4.5);emit('block',{toId:striker.id,fromId:defender.id,success:true});
    time(4.6);sim.events[id].onTarget=true;
    emit('goal',{fromId:striker.id,teamId:attack.id,shotId:id,success:true});`);
  equalRating(g.run('rating(4.55)'),6.5);
  equalRating(g.run('rating()'),7.425);
});

test('a blocked or post chance ending out is one negative, and an unrelated later goal cannot overwrite it', () => {
  for(const kind of ['block','post']){
    const g=match();
    g.run(`const first=shot();time(4.3);emit('${kind}',{toId:striker.id,fromId:'${kind}'==='block'?defender.id:striker.id,success:true});
      time(4.5);emit('ballOut',{fromId:defender.id,success:false});
      time(5);const later=emit('shot',{fromId:striker.id,teamId:attack.id,xg:.22,onTarget:true});
      time(5.5);emit('goal',{fromId:striker.id,teamId:attack.id,shotId:later,success:true});`);
    equalRating(g.run('rating(4.5)'),6.39);
    equalRating(g.run('rating()'),7.315);
  }
});

test('weak shots and old reference behavior are unchanged, interrupted high-xG shots never become misses', () => {
  const g=match();
  g.run(`shot(.17);time(4.2);emit('wide',{fromId:striker.id,success:false});`);
  equalRating(g.run('rating()'),6.535);
  g.run(`time(5);emit('shot',{fromId:striker.id,xg:.23});time(5.1);emit('end');`);
  assert.ok(g.run('rating()>6.5'));
  g.run(`sim.clock.model='reference';time(5.2);emit('beat',{fromId:striker.id,success:true});`);
  equalRating(g.run('rating()'),6.57);
});

test('reloading a settled big chance does not apply the penalty twice', () => {
  const g=match();
  g.run(`shot();time(4.4);emit('wide',{fromId:striker.id,success:false});synchronizeExperimentalPlayers({time:sim.time});pauseLive();save();`);
  const reopened=loadGame({storage:g.storage,quiet:true});
  reopened.run('const id=M.simulation.teams.find(t=>t.id==="user").players.find(p=>p.slot==="ST").id; synchronizeExperimentalPlayers({time:M.simulation.time});');
  equalRating(reopened.run('M.playerStats[id].rating'),6.39);
  reopened.run('synchronizeExperimentalPlayers({time:M.simulation.time})');
  equalRating(reopened.run('M.playerStats[id].rating'),6.39);
});
