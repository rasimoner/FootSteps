const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture = 0, manual = false) {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();
    setCareerControl(M,${manual},()=>({}));const sim=M.simulation;
    function workloadSample(team,tempo,speed,slot='ST'){
      team.tactics.tempo=tempo;const p=team.players.find(p=>p.slot===slot);
      p.attributes.fitness=100;p.velocity={x:speed,y:0};p.gait='run';
      consumeSimulationFitness(sim);return 100-p.attributes.fitness;
    }`);
  return g;
}

for (const fixture of [0, 1]) for (const manual of [false, true]) {
  test(`tempo changes real movement cost for either team, fixture ${fixture}, manual ${manual}`, () => {
    const g = setup(fixture, manual);
    for (const team of ['user', 'opponent']) {
      const sample = (tempo, speed, slot='ST') => g.run(`workloadSample(sim.teams.find(t=>t.id==='${team}'),'${tempo}',${speed},'${slot}')`);
      const [low, normal, high] = ['Düşük','Normal','Yüksek'].map(tempo => sample(tempo, 4));
      assert.ok(low < normal && normal < high, JSON.stringify({low,normal,high}));
      assert.equal(sample('Düşük',0),sample('Yüksek',0));
      assert.equal(sample('Düşük',4,'GK'),sample('Yüksek',4,'GK'));
      assert.equal(g.run('careerControl(M).manual'),manual);
    }
  });
}

test('new tempo effects do not alter the legacy reference simulation', () => {
  const g = setup();
  g.run('sim.clock.model="reference"');
  const low=g.run('workloadSample(sim.teams[0],"Düşük",4)');
  assert.equal(g.run('workloadSample(sim.teams[0],"Yüksek",4)'),low);
});

test('career tempo retains existing outlet urgency without changing player reactions or consuming random draws', () => {
  const g = setup();
  const samples=g.json(`(()=>{const t=sim.teams.find(t=>t.id==='user'),p=t.players.find(p=>p.slot==='ST');
    p.position={x:0,y:0};p.heading=0;
    for(const q of sim.teams.find(q=>q!==t).players)q.position={x:40,y:30};
    sim.match.phase='playing';placeSimulationBall(sim,{position:{...p.position},teamId:t.id,ownerId:p.id});sim.tick+=30;
    return ['Düşük','Normal','Yüksek'].map(tempo=>{t.tactics.tempo=tempo;
      return [evaluateSimulationOwnerOptions(sim,p).pass.score,p.limits.reactionTicks,sim.rngState];});
  })()`);
  assert.ok(samples[0][0]<samples[1][0]&&samples[1][0]<samples[2][0]);
  assert.equal(samples[0][1],samples[2][1]);
  assert.equal(samples[0][2],samples[2][2]);
});

test('only an autonomous pressured pass takes tempo-induced execution error', () => {
  function pass(tempo, autonomous, pressured) {
    const g=setup();
    return g.json(`(()=>{const t=sim.teams.find(t=>t.id==='user');
      const p=t.players.find(p=>p.slot==='ST'),receiver=t.players.find(p=>p.slot==='LCM');
      t.tactics.tempo='${tempo}';p.position={x:0,y:0};p.heading=0;receiver.position={x:15,y:0};
      const rivals=sim.teams.find(q=>q!==t).players;
      for(const q of rivals)q.position={x:35,y:20};if(${pressured})rivals[1].position={x:0,y:2};
      sim.match.phase='playing';placeSimulationBall(sim,{position:{...p.position},teamId:t.id,ownerId:p.id});
      releaseSimulationPass(sim,p,{toId:receiver.id,target:{...receiver.position},lofted:false,autonomous:${autonomous}});
      return {error:Math.abs(Math.atan2(sim.ball.velocity.y,sim.ball.velocity.x)),target:sim.ball.flight.target};
    })()`);
  }
  const low=pass('Düşük',true,true),high=pass('Yüksek',true,true);
  assert.ok(low.error<high.error);
  assert.deepEqual(low.target,high.target);
  assert.deepEqual(pass('Düşük',false,true),pass('Yüksek',false,true));
  assert.deepEqual(pass('Düşük',true,false),pass('Yüksek',true,false));
});

test('a pass that is asked for leaves at the same moment at all tempos, one of the team\'s own sooner at a high one', () => {
  function ticks(tempo, requested) {
    const g=setup();
    return g.run(`(()=>{const t=sim.teams.find(t=>t.id==='user'),p=t.players.find(p=>p.slot==='ST'),receiver=t.players.find(p=>p.slot==='LCM');
      t.tactics.tempo='${tempo}';p.position={x:0,y:0};p.velocity={x:0,y:0};p.heading=0;
      receiver.position={x:15,y:0};receiver.velocity={x:0,y:0};
      for(const q of sim.teams.find(q=>q!==t).players)q.position={x:35,y:20};
      sim.match.phase='playing';placeSimulationBall(sim,{position:{...p.position},teamId:t.id,ownerId:p.id});
      const request={toId:receiver.id,target:{...receiver.position},lofted:false};
      sim.ownerDecision.selected='pass';sim.passing.selected=evaluateSimulationPass(sim,request);
      sim.passing.requested=${requested}?request:null;sim.passing.technique=null;
      sim.passing.nextEvaluationTick=Infinity;
      const start=sim.tick;for(let i=0;i<30&&sim.ball.ownerId;i++){sim.tick++;sim.time=sim.tick*.1;prepareSimulationOwner(sim);finishSimulationOwnerStep(sim);}
      return sim.ball.ownerId?Infinity:sim.tick-start;
    })()`);
  }
  assert.ok(Number.isFinite(ticks('Yüksek',false)));
  assert.ok(ticks('Yüksek',false)<ticks('Düşük',false));
  assert.equal(ticks('Yüksek',true),ticks('Düşük',true));
});

test('tempo commands and saved matches retain the shared profile without instant fatigue or movement changes', () => {
  const g=setup();
  g.run(`const p=sim.teams.find(t=>t.id==='user').players.find(p=>p.slot==='ST');
    const state=JSON.stringify([p.attributes.fitness,p.position,p.velocity,p.limits,sim.tick]);
    setMatchTactic('tempo','Yüksek');`);
  assert.equal(g.run('JSON.stringify([p.attributes.fitness,p.position,p.velocity,p.limits,sim.tick])'),g.run('state'));
  assert.equal(g.run("careerTempoProfile(sim,sim.teams.find(t=>t.id==='user')).movement"),1.16);
  g.run('save()');
  const reopened=loadGame({quiet:true,storage:g.storage});
  assert.equal(reopened.run("M.simulation.teams.find(t=>t.id==='user').tactics.tempo"),'Yüksek');
  assert.equal(reopened.run("careerTempoProfile(M.simulation,M.simulation.teams.find(t=>t.id==='user')).movement"),1.16);
});
