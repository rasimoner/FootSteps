const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { labFixture, plain } = require('./support/lab.cjs');

function finishFixture({ reverse = false, opponent = false, lateral = 0 } = {}) {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();init();startMatch();pauseLive();const sim=M.simulation;
    const attack=sim.teams.find(t=>t.id==='${opponent ? 'opponent' : 'user'}');
    const defence=sim.teams.find(t=>t!==attack);
    if(${reverse})sim.teams.forEach(t=>t.direction*=-1);
    const striker=attack.players.find(p=>p.slot==='ST');
    const keeper=defence.players.find(p=>p.slot==='GK');
    sim.teams.flatMap(t=>t.players).forEach(p=>{p.sentOff=p!==striker;p.velocity={x:0,y:0};});
    const limit=sim.clock.totalTicks;sim.tick=limit-1;sim.time=sim.physicsTime=sim.tick*.1;
    sim.matchTime=5400-5400/limit;sim.paused=false;sim.automaticPasses=false;
    Object.assign(sim.match,{half:2,phase:'playing',restart:null});
    striker.position={x:43*attack.direction,y:${lateral}};striker.heading=attack.direction===1?0:Math.PI;
    sim.ball.position={...striker.position};acquireSimulationBall(sim,striker);sim.ball.ownerSinceTick=sim.tick-8;
    const hold={career:true,derby:true,playerId:striker.id,stick:{x:0,y:0,strength:0}};
    const fire={...hold,action:'shot',request:{kind:'normal',power:.7}};
    function underway(velocity) {
      const choice=evaluateSimulationShot(sim,striker);
      releaseSimulationShot(sim,striker,choice);
      Object.assign(sim.ball,{position:{x:43*attack.direction,y:0},velocity:{x:velocity*attack.direction,y:0},height:0,verticalVelocity:0});
    }
    function runOut(){for(let i=0;i<80&&sim.match.phase!=='ended';i++)stepSimulation(sim,undefined,hold);}
  `);
  return g;
}

for (const reverse of [false, true]) for (const opponent of [false, true]) {
  test(`a real shot crossing after 90:00 scores before the final whistle, direction ${reverse}, opponent ${opponent}`, () => {
    const g=finishFixture({reverse,opponent});
    g.run('underway(22);stepSimulation(sim)');
    assert.equal(g.run('sim.match.phase'),'playing');
    assert.equal(g.run('sim.matchTime'),5400);
    g.run('runOut()');
    assert.equal(g.run('sim.match.score[attack.id]'),1);
    assert.deepEqual(g.json('sim.events.filter(e=>["shot","goal","end"].includes(e.type)).map(e=>e.type)'),['shot','goal','end']);
    assert.equal(g.run('sim.events.at(-1).matchTime'),5400);
    assert.equal(g.run('sim.events.filter(e=>e.type==="kickoff").length'),0);
  });
}

test('a controlled chance allows the manual shot without a new kickoff', () => {
  const g=finishFixture();
  g.run('stepSimulation(sim,undefined,hold);stepSimulation(sim,undefined,fire);for(let i=0;i<4;i++)stepSimulation(sim,undefined,hold)');
  assert.equal(g.run('sim.events.filter(e=>e.type==="shot").length'),1);
  g.run('runOut()');
  assert.equal(g.run('sim.match.phase'),'ended');
  assert.equal(g.run('sim.events.filter(e=>e.type==="end").length'),1);
});

test('the manager may finish the close strike using unchanged automatic decision logic', () => {
  const g=finishFixture();
  g.run('sim.automaticPasses=true;sim.passing.nextEvaluationTick=sim.tick;stepSimulation(sim);runOut()');
  assert.equal(g.run('sim.events.filter(e=>e.type==="shot").length'),1);
  assert.equal(g.run('sim.match.phase'),'ended');
});

test('no extension for a wide shot, a harmless wing, dead ball or a loose ball', () => {
  for(const setup of ['underway(22);sim.ball.velocity.y=28','sim.ball.position.y=20;striker.position.y=20','sim.ball.restart={kind:"corner"}','sim.ball.ownerId=null','sim.ball.heldBy=keeper.id']){
    const g=finishFixture();
    g.run(setup+';stepSimulation(sim,undefined,hold)');
    assert.equal(g.run('sim.match.phase'),'ended',setup);
    assert.equal(g.run('sim.tick-limit'),0,setup);
  }
});

test('a turnover or a same-team rebound acquired after the limit cannot start another attack', () => {
  for(const same of [false,true]){
    const g=finishFixture();
    g.run(`stepSimulation(sim,undefined,hold);
      const receiver=(${same}?attack:defence).players.find(p=>p.slot==='CAM');receiver.sentOff=false;receiver.position={...striker.position};
      acquireSimulationBall(sim,receiver);stepSimulation(sim,undefined,{...fire,playerId:receiver.id});`);
    assert.equal(g.run('sim.match.phase'),'ended');
    assert.equal(g.run('sim.events.filter(e=>e.type==="shot").length'),0);
  }
});

test('holding the ball cannot prolong the game indefinitely; reload and skip finish at the same tick', () => {
  const g=finishFixture();
  g.run('stepSimulation(sim,undefined,hold);const resumed=restoreSimulation(snapshotSimulation(sim));');
  assert.equal(g.run('resumed.match.phase'),'playing');
  g.run(`runOut();
    const playback=createSimulationPlayback(resumed);for(let i=0;i<50&&resumed.match.phase!=='ended';i++)advanceSimulationPlayback(playback,resumed,{skip:true,seconds:0,speed:1,maxSteps:50,drive:()=>stepSimulation(resumed,undefined,hold)});`);
  assert.equal(g.run('sim.match.phase'),'ended');
  assert.equal(g.run('resumed.match.phase'),'ended');
  assert.equal(g.run('sim.tick'),g.run('resumed.tick'));
  assert.ok(g.run('sim.tick-limit>0&&sim.tick-limit<=25'));
  assert.equal(g.run('sim.matchTime'),5400);
  assert.deepEqual(g.json('sim.events'),g.json('resumed.events'));
});

test('standard V1 references and standalone natural labs keep the immediate whistle', () => {
  const {input}=labFixture({seed:731});
  const {api}=loadGame({quiet:true});
  for(const durationSeconds of [undefined,420]){
    const state=api.createSimulation({...input,durationSeconds,workload:false});
    state.match.half=2;state.match.phase='playing';state.tick=state.clock.totalTicks-1;
    const striker=state.teams[0].players.find(p=>p.slot==='ST');
    striker.position={x:43,y:0};api.acquireSimulationBall(state,striker);
    api.stepSimulation(state);
    assert.equal(state.match.phase,'ended');
    assert.equal(plain(state.events).at(-1).type,'end');
  }
});

test('a harmless parry ends play immediately but a deflection still headed inside may score', () => {
  for(const goalbound of [false,true]){
    const g=finishFixture();
    g.run(`underway(22);sim.ball.shot.saved=true;if(!${goalbound})sim.ball.velocity.x*=-1;
      stepSimulation(sim,undefined,hold);runOut();`);
    assert.equal(g.run('sim.match.score[attack.id]'),Number(goalbound));
    assert.equal(g.run('sim.match.phase'),'ended');
    if(!goalbound)assert.equal(g.run('sim.tick-limit'),0);
  }
});

test('a real grounded dribble touch before expiration stays eligible without restoring ownership', () => {
  const g=finishFixture();
  g.run(`startCarry(sim,striker);sim.ball.ownerId=null;sim.ball.velocity={x:1,y:0};sim.ball.excludedId=striker.id;sim.ball.controlAfterTick=sim.tick+5;
    stepSimulation(sim,undefined,hold)`);
  assert.equal(g.run('sim.match.phase'),'playing');
  assert.equal(g.run('sim.ball.ownerId'),null);
  g.run('runOut()');
  assert.equal(g.run('sim.match.phase'),'ended');
});

test('late goal reaches the career score and summary before the final whistle', () => {
  const g=finishFixture();
  g.run(`M.pause=false;M.reason='';M.lifecycle='RUNNING_SECOND_HALF';underway(22);
    for(let i=0;i<60&&!M.finished;i++)advanceExperimentalSeconds(.1);`);
  assert.equal(g.run('M.hg+M.ag'),1);
  assert.equal(g.run('M.finished'),true);
  assert.equal(g.run('M.matchElapsedSeconds'),5400);
  assert.deepEqual(g.json('M.events.filter(e=>["goal","end"].includes(e.type)).map(e=>e.type)'),['goal','end']);
});

test('late physical play cannot credit a 91st official minute to career ratings', () => {
  const g=finishFixture();
  g.run('sim.clock.durationSeconds=180;striker.workload.playedSeconds=182.5');
  assert.equal(g.run('simulationPlayerRatings(sim)[striker.id].minutes'),90);
});
