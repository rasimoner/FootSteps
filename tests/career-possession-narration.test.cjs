const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture=0) {
  const game=loadGame({quiet:true});
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();const sim=M.simulation;
    const user=sim.teams.find(t=>t.id==='user'),opp=sim.teams.find(t=>t.id==='opponent');
    const a=user.players.at(-1),b=user.players.at(-2),r=opp.players.at(-1);
    function cue(event){emitSimulationEvent(sim,{fromPos:{x:0,y:0},toPos:{x:1,y:0},...event});}
    function advanceTime(seconds){sim.time+=seconds;sim.tick+=Math.round(seconds*10);sim.matchTime+=seconds;}
    function project(){consumeExperimentalEvents(sim.time);}
  `);
  return game;
}

for(const fixture of [0,1]) test(`a meaningful first touch names the receiving player and side, fixture ${fixture}`,()=>{
  const g=setup(fixture);
  g.run(`cue({type:'firstTouch',fromId:a.id,toId:b.id,passId:0,success:true,speed:18,height:.5});
    advanceTime(1);cue({type:'firstTouch',fromId:a.id,toId:b.id,passId:1,success:true,speed:18,height:.5});
    cue({type:'firstTouch',fromId:a.id,toId:r.id,passId:2,success:true,speed:18,height:.5});project();project();`);
  const events=g.json("M.events.filter(e=>e.type==='firstTouch')");
  assert.equal(events.length,1);
  assert.equal(events[0].playerId,g.run('b.id'));
  assert.equal(events[0].side,g.run('userSide()'));
  assert.ok(events[0].text.includes(g.run('M.simulationNames[b.id]')));
});

test('a failed control narrates the actual loose ball once, not a successful touch or a fictional recovery',()=>{
  const g=setup();
  g.run("cue({type:'firstTouch',fromId:a.id,toId:b.id,passId:0,success:false,speed:18,height:.5});cue({type:'looseBall',fromId:b.id,success:false});project();project()");
  assert.equal(g.run("M.events.filter(e=>e.type==='firstTouch').length"),0);
  const loose=g.json("M.events.filter(e=>e.type==='looseBall')");
  assert.equal(loose.length,1);
  assert.match(loose[0].text,/sekti|açıldı|boşta/i);
});

test('a completed real carry narrates once, but an aborted carry never does',()=>{
  const g=setup();
  g.run(`startCarry(sim,a);project();const source=sim.events[sim.ball.carry.eventIndex];source.distance=3.5;source.touches=1;advanceTime(1);
    endSimulationCarry(sim);const before=JSON.stringify(sim.events);project();project();`);
  assert.equal(g.run("M.events.filter(e=>e.type==='dribble').length"),1);
  assert.equal(g.run("JSON.stringify(sim.events)"),g.run("before"));
  g.run('advanceTime(12);startCarry(sim,a);project();advanceTime(1);endSimulationCarry(sim);project()');
  assert.equal(g.run("M.events.filter(e=>e.type==='dribble').length"),1);
});

test('reference commentary and simulation event logs remain unchanged',()=>{
  const g=setup();
  g.run("sim.clock.model='reference';cue({type:'firstTouch',fromId:a.id,toId:b.id,passId:0,success:true,speed:18,height:.5});cue({type:'looseBall',fromId:b.id,success:false});project()");
  assert.equal(g.run("M.events.filter(e=>['firstTouch','looseBall','dribble'].includes(e.type)).length"),0);
});

test('new observation lines do not displace tactical advice evidence',()=>{
  const g=setup();
  g.run(`M.events.push(...Array.from({length:3},()=>({type:'cross',side:1-userSide(),simulationDetails:true})));
    const beforeAdvice=JSON.stringify(assistantAdvice());
    M.events.push(...Array.from({length:50},()=>({type:'firstTouch',simulationDetails:true})));
  `);
  assert.equal(g.run('JSON.stringify(assistantAdvice())'),g.run('beforeAdvice'));
});

test('a pending carry survives reload and its completed line is not duplicated on another reload',()=>{
  const g=setup();
  g.run(`sim.match.phase='playing';placeSimulationBall(sim,{ownerId:a.id,teamId:user.id,position:{...a.position}});
    startCarry(sim,a);project();sim.events[sim.ball.carry.eventIndex].distance=4;
    sim.events[sim.ball.carry.eventIndex].touches=1;advanceTime(1);save();`);
  const reopened=loadGame({quiet:true,storage:g.storage});
  reopened.run('endSimulationCarry(M.simulation);consumeExperimentalEvents(M.simulation.time);save()');
  assert.equal(reopened.run("M.events.filter(e=>e.type==='dribble').length"),1);
  const again=loadGame({quiet:true,storage:reopened.storage});
  again.run('consumeExperimentalEvents(M.simulation.time)');
  assert.equal(again.run("M.events.filter(e=>e.type==='dribble').length"),1);
});
