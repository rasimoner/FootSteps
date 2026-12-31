const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {loadGame} = require('./support/game.cjs');

function savedCareer() {
  const data = fs.readFileSync(path.join(__dirname,'fixtures/saves/generated/mid-season.json'),'utf8');
  const game = loadGame({quiet:true,storage:new Map([['msv4',data]])});
  game.run('S.matchSalt=73;for(let i=0;i<5 && S.event.kind!=="matchday";i++)choose(S.event.choices[0][1])');
  assert.equal(game.run('S.event.kind'),'matchday');
  game.run('choose("match")');
  return game;
}

function change(game, manual, read = () => ({})) {
  const {M,setCareerControl} = game.api;
  const before = JSON.stringify([M.simulation,M.simulationPlayback,M.hg,M.ag,M.matchElapsedSeconds]);
  setCareerControl(M,manual,read);
  assert.equal(JSON.stringify([M.simulation,M.simulationPlayback,M.hg,M.ag,M.matchElapsedSeconds]),before);
}

test('the saved away lineup uses career identities and attributes even when the user is team two',()=>{
  const game = savedCareer(), {M,S,careerSimulationPlayer,experimentalSourcePlayer} = game.api;
  assert.ok(M.experimental);
  assert.equal(M.home,'Ormanşehir');
  assert.equal(M.away,'Anadolu Hisarı');
  const [home,away] = M.simulation.teams;
  assert.equal(away.id,'user');
  assert.deepEqual([...away.players.map(p=>p.id)].sort(),[...S.xi].sort());
  for (const p of [...home.players,...away.players]) {
    const source = experimentalSourcePlayer(p.id);
    assert.equal(M.simulationNames[p.id],source.name);
    assert.equal(source.id,p.teamId==='user'?p.id:M.oppLineup[p.id]);
    const mapped = careerSimulationPlayer(source);
    assert.deepEqual({...p.attributes},{...mapped.attributes,gk:mapped.gk});
  }
  change(game,true);
  assert.equal(game.api.careerControl(M).team.id,'user');
  assert.ok(M.active.includes(game.api.careerControl(M).selectedId));
  change(game,false);
});

function manualKickoff() {
  const game = loadGame({quiet:true});
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const {M,careerControl,advanceExperimentalPlayback} = game.api;
  let next = {};
  const read = () => { const value=next;next={};return value; };
  const step = () => advanceExperimentalPlayback(.1,{maxSteps:1});
  change(game,true,read);
  const session = careerControl(M);
  for(let i=0;i<150 && !session.waiting;i++)step();
  assert.equal(session.waiting,'kickoff');
  const at = M.simulation.tick, taker=session.selectedId;
  step();
  assert.equal(M.simulation.tick,at);
  next={action:'pass',power:.18};
  step();
  assert.ok(M.simulation.ball.strike,'the taker swings before the ball leaves');
  for(let i=0;i<5 && !M.simulation.ball.flight;i++)step();
  assert.ok(M.simulation.ball.flight);
  return { game, M, session, step, read, at, taker };
}

test('a manual kickoff and live pass hand over only at reception and mode changes preserve flight',()=>{
  const {game,M,session,step,read,at,taker} = manualKickoff();
  const receiver=M.simulation.ball.flight.toId;
  change(game,false);
  change(game,true,read);
  assert.equal(session.selectedId,taker);
  for(let i=0;i<24 && M.simulation.ball.ownerId==null;i++)step();
  assert.equal(M.simulation.ball.ownerId,receiver);
  assert.equal(session.selectedId,receiver);
  assert.ok(M.simulation.tick>at);
  game.run('setMatchTactic("tempo","Yüksek")');
  assert.equal(session.team.tactics.tempo,'Yüksek');
  game.run('setMatchView("2d")');
  step();
  assert.equal(session.manual,true,'only the player changes the mode');
});

test('week 18 resumes from a saved career, survives both halves and commits the result once',()=>{
  const game=savedCareer(), {M,S,advanceExperimentalPlayback,careerControl} = game.api;
  const count=S.results.length;
  change(game,true);
  for(let i=0;i<90;i++) {
    advanceExperimentalPlayback(.1,{maxSteps:1});
    assert.ok(M.active.includes(careerControl(M).selectedId));
  }
  change(game,false);
  game.run('pauseLive();save()');
  const reopened=loadGame({quiet:true,storage:new Map(game.storage)});
  assert.equal(reopened.api.M.simulation.tick,M.simulation.tick);
  reopened.run('resumeLive()');
  playBothHalves(reopened);
  reopened.run('finishMatch();finishMatch();save()');
  assert.equal(reopened.api.S.results.length,count+1);
  assert.ok(reopened.api.S.table.every(row=>row.p===count+1));
  const restored=loadGame({quiet:true,storage:new Map(reopened.storage)});
  assert.equal(restored.api.S.results.length,count+1);
});

function playBothHalves(reopened) {
  const {M,careerControl,advanceExperimentalPlayback} = reopened.api;
  const session = careerControl(M);
  let restarts = 0;
  function commands() {
    if (!session.waiting) return {};
    restarts++;
    return { action:session.waiting==='penalty'?'shot':'pass', power:.4 };
  }
  for(let guard=0;guard<2000 && !M.finished;guard++){
    if(M.reason==='half') {
      reopened.run('startSecondHalf()');
      change(reopened,true,commands);
    }
    if(reopened.api.M.requiredSubstitution) reopened.run('if(eligibleSubstitutes().length)queueExperimentalSubstitution({outId:M.requiredSubstitution.playerId,inId:eligibleSubstitutes()[0].id})');
    if(reopened.api.M.pause) reopened.run('resumeLive()');
    advanceExperimentalPlayback(1,{maxSteps:10});
  }
  assert.ok(restarts>0,'manual restarts in second half');
  assert.ok(reopened.api.M.finished);
  assert.equal(reopened.api.M.simulation.match.half,2);
  assert.equal(reopened.api.M.matchElapsedSeconds,5400);
}
