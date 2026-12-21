const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');
const { loadGame } = require('./support/game.cjs');

function match({fixture=0, opponent=false, manual=false}={}) {
  const g=loadGame({quiet:true});
  g.run(`S=fresh();init();S.fixture=${fixture};startMatch();pauseLive();setCareerControl(M,${manual},()=>({}));
    const sim=M.simulation;
    const attack=sim.teams.find(t=>t.id==='${opponent?'opponent':'user'}'), defence=sim.teams.find(t=>t!==attack);
    const victim=attack.players.find(p=>p.slot==='ST'), offender=defence.players.find(p=>p.slot==='LCB');
    const awards=()=>matchStatisticsRows().find(row=>row[0]==='Penaltı');
    function incident(playOn=false) {
      sim.match.phase='playing';sim.match.restart=null;
      victim.position={x:42*attack.direction,y:9};victim.heading=attack.direction===1?0:Math.PI;
      offender.position={x:43*attack.direction,y:9};victim.velocity={x:(playOn?4:0)*attack.direction,y:0};
      placeSimulationBall(sim,{teamId:attack.id,ownerId:victim.id,position:{...victim.position}});
      recordSimulationFoul(sim,offender,{victim,kind:'standing',speed:.2});
    }
    function project(){consumeExperimentalEvents(sim.time);}
  `);
  return g;
}

for (const fixture of [0,1]) for (const opponent of [false,true]) {
  test(`actual penalty award counts exactly once for the benefiting side, fixture ${fixture}, opponent ${opponent}`, () => {
    const g=match({fixture,opponent,manual:fixture===1});
    g.run('incident();project()');
    assert.equal(g.run('sim.ball.restart.kind'),'penalty');
    const side=g.run('attack.id==="user"?userSide():1-userSide()');
    assert.equal(g.run('awards()[1+'+side+']'),1);
    assert.equal(g.run('awards()[2-'+side+']'),0);
    assert.match(g.run('M.events.find(e=>e.type==="restartPosition"&&e.kind==="penalty").text'),/penaltı kararı/i);
    g.run('sim.paused=false;for(let i=0;i<1000&&sim.ball.restart;i++)stepSimulation(sim);project();project()');
    assert.equal(g.run('sim.events.filter(e=>e.type==="penalty").length'),1);
    assert.equal(g.run('awards()[1+'+side+']'),1);
  });
}

test('advantage in the area is narrated but not called a penalty if play continues', () => {
  const g=match();
  g.run('incident(true);project()');
  assert.equal(g.run('sim.referee.advantage.foul.penaltyPending'),true);
  assert.equal(g.run('sim.ball.restart'),null);
  assert.equal(g.run('awards()[1+userSide()]'),0);
  assert.match(g.run('M.events.find(e=>e.type==="advantage").text'),/avantaj uyguladı/i);
  assert.doesNotMatch(g.run('M.events.find(e=>e.type==="foul").text'),/penaltı/i);
  g.run(`sim.tick=sim.referee.advantage.expiresTick;sim.time=sim.tick*.1;sim.ball.position.x+=12*attack.direction;updateSimulationReferee(sim);project()`);
  assert.equal(g.run('awards()[1+userSide()]'),0);
  assert.equal(g.run('M.events.filter(e=>e.type==="advantage").length'),1);
});

test('recalled advantage is narrated once, then an actual penalty is awarded', () => {
  const g=match();
  g.run('incident(true);project();sim.tick=sim.referee.advantage.expiresTick;sim.time=sim.tick*.1;updateSimulationReferee(sim);project();project()');
  assert.deepEqual(g.json('sim.events.filter(e=>e.type==="advantage").map(e=>e.status)'),['played','recalled']);
  assert.equal(g.run('M.events.filter(e=>e.type==="advantage").length'),2);
  assert.match(g.run('M.events.find(e=>e.type==="advantage"&&/geri aldı/.test(e.text)).text'),/avantajı geri aldı/i);
  assert.equal(g.run('awards()[1+userSide()]'),1);
  assert.match(g.run('matchDetailsUI()'), /Avantaj/);
  assert.match(g.run('matchDetailsUI()'), /Penaltı kararı/);
});

test('an active career reload reconstructs the penalty count without storing it twice', () => {
  const g=match();
  g.run('incident();project();save()');
  const reopen=loadGame({storage:g.storage,quiet:true});
  reopen.run('consumeExperimentalEvents(M.simulation.time);consumeExperimentalEvents(M.simulation.time)');
  assert.equal(reopen.run('matchStatisticsRows().find(r=>r[0]==="Penaltı")[1+userSide()]'),1);
  assert.equal(reopen.run('Object.hasOwn(M.stats,"penalties")'),false);
});

test('actual special move labels are shared by live captions and event narration, without renaming other actions', async () => {
  const { simulationSceneCaption } = await loadScene();
  const g=match();
  for(const [kind,name] of [['rainbow','Gökkuşağı'],['juggle','Top sektirme'],['flairnutmeg','Flair bacak arası'],['pirouette','Bergkamp dönüşü'],['roulette','Marsilya dönüşü'],['cut','Yön değiştirme']]){
    g.run(`emitSimulationEvent(sim,{type:'skill',kind:'${kind}',fromId:victim.id,teamId:attack.id,fromPos:{x:0,y:0},success:true});project()`);
    assert.ok(g.run('M.events.at(-1).text').includes(name));
    assert.equal(simulationSceneCaption(g.json('captureSimulationFrame(sim)')).text,name);
  }
  g.run(`emitSimulationEvent(sim,{type:'pass',style:'rabona',fromId:victim.id,teamId:attack.id,fromPos:{x:1,y:1},toPos:{x:5,y:7},success:true});project()`);
  assert.match(g.run('M.events.at(-1).text'),/Rabona/);
  assert.match(g.run('matchDetailsUI()'),/Bergkamp dönüşü/);
});

test('old reference commentary and rows stay unchanged', () => {
  const g=match();
  g.run('sim.clock.model="reference";incident(true);project()');
  assert.equal(g.run('Boolean(awards())'),false);
  assert.equal(g.run('M.events.some(e=>e.type==="advantage")'),false);
  assert.match(g.run('M.events.find(e=>e.type==="foul").text'),/Penaltı/);
});
