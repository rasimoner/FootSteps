const test=require('node:test');
const assert=require('node:assert/strict');
const {loadGame}=require('./support/game.cjs');

const team='M.simulation.teams.find(t=>t.id==="user")';
function gameWith(setup='') {
  const game=loadGame({quiet:true});
  game.run(`S=fresh();init();S.matchSalt=73;var sample=S.players.find(p=>S.xi.includes(p.id)&&p.pos==="ST");${setup};startMatch()`);
  return game;
}
const player=team+'.players.find(p=>p.id===sample.id)';

test('career attributes retain age, off-ball intelligence and mental state in the engine',()=>{
  const game=gameWith('Object.assign(sample,{age:36,offBall:91,morale:85,confidence:82,motivation:77,pressure:25})');
  const attrs=game.json(player+'.attributes');
  assert.equal(attrs.careerTraits.age,36);
  assert.equal(attrs.offBall,91);
  assert.deepEqual(attrs.careerTraits,{age:36,morale:85,confidence:82,motivation:77,pressure:25});
});

test('age mildly limits speed, acceleration and youthful strength but never changes career records',()=>{
  const younger=gameWith('sample.age=20');
  const older=gameWith('sample.age=36');
  const y=younger.json(player+'.limits'),o=older.json(player+'.limits');
  assert.ok(y.maxSpeed>o.maxSpeed && y.acceleration>o.acceleration);
  assert.ok(younger.run('effectiveCareerSkill('+player+',"strength")')<older.run('effectiveCareerSkill('+player+',"strength")'));
  assert.equal(younger.run(player+'.attributes.pace'),younger.run('sample.pace'));
  assert.equal(older.run(player+'.attributes.pace'),older.run('sample.pace'));
});

for(const manual of [false,true]) test(`fatigue and mental state alter shared technical ability without changing raw attributes, manual ${manual}`,()=>{
  const game=gameWith('Object.assign(sample,{age:26,morale:95,confidence:95,motivation:95,pressure:10,fitness:100})');
  game.run(`setCareerControl(M,${manual},()=>({x:0,y:0}))`);
  const raw=game.run(player+'.attributes.finishing');
  const good=game.run('effectiveCareerSkill('+player+',"finishing")');
  game.run('Object.assign('+player+'.attributes.careerTraits,{morale:20,confidence:20,motivation:20,pressure:95})');
  const low=game.run('effectiveCareerSkill('+player+',"finishing")');
  game.run(player+'.attributes.fitness=40');
  const tired=game.run('effectiveCareerSkill('+player+',"finishing")');
  assert.ok(good>low && low>tired);
  assert.equal(game.run(player+'.attributes.finishing'),raw);
  assert.equal(game.run('careerControl(M).manual'),manual);
});

test('off-ball ability has its own effect on run timing',()=>{
  const game=gameWith('sample.offBall=99;sample.positioning=65');
  const high=game.run('careerOffBallSkill('+player+')');
  game.run(player+'.attributes.offBall=40');
  assert.ok(high>game.run('careerOffBallSkill('+player+')'));
  assert.equal(game.run(player+'.attributes.positioning'),65);
});

test('age changes fitness drain, at the same movement effort',()=>{
  const game=gameWith();
  const result=game.json(`(()=>{const old=${player},younger=${team}.players.find(p=>p.slot==="CAM");
    younger.attributes=structuredClone(old.attributes);old.attributes.careerTraits.age=36;younger.attributes.careerTraits.age=20;
    for(const p of [old,younger]){p.attributes.fitness=100;p.velocity={x:3,y:0};p.gait="run"}
    consumeSimulationFitness(M.simulation);return [100-old.attributes.fitness,100-younger.attributes.fitness]})()`);
  assert.ok(result[0]>result[1]);
});

test('old lab attributes without career traits retain the exact prior skill values',()=>{
  const game=gameWith();
  assert.equal(game.run('effectiveCareerSkill({attributes:{passing:75,fitness:30}},"passing")'),75);
  assert.equal(game.run('careerAgeFatigueFactor({fitness:30})'),1);
});

for(const manual of [false,true])test(`the same controlled shot has more aim error under fatigue, manual ${manual}`,()=>{
  function strike(fitness){
    const game=gameWith('sample.age=26;sample.morale=70;sample.confidence=50;sample.motivation=50;sample.pressure=50');
    return game.json(`(()=>{const p=${player};p.attributes.fitness=${fitness};
      p.position={x:36,y:0};p.velocity={x:0,y:0};p.heading=0;
      M.simulation.match.phase="playing";placeSimulationBall(M.simulation,{position:{...p.position},teamId:p.teamId,ownerId:p.id});
      const option=${manual?'manualShotOption(M.simulation,p,{power:.5,x:1,y:0})':'evaluateSimulationShot(M.simulation,p)'};
      option.target={x:52.5,y:0,height:1};option.body={running:0,turn:0};option.pressure=0;
      releaseSimulationShot(M.simulation,p,option);const {ball}=M.simulation;
      return Math.abs(predictSimulationBall(ball,simulationBallSecondsToLine(ball,52.5)).position.y)})()`);
  }
  assert.ok(strike(40)>strike(100));
});

test('coach encouragement retains temporary reaction response and updates only match morale',()=>{
  const game=gameWith('sample.morale=70');
  game.run('commandSimulationMotivation(M.simulation,{teamId:"user",kind:"shout",changes:[{id:sample.id,delta:8}]})');
  assert.equal(game.run(player+'.attributes.careerTraits.morale'),78);
  assert.ok(game.run(player+'.coachResponse.untilMatchSecond')>0);
  assert.equal(game.run('sample.morale'),70);
});

test('match traits survive checkpoint, while format 13 historical matches retain old effective skills',()=>{
  const game=gameWith('sample.age=35;sample.morale=80');
  game.run('pauseLive();save()');
  const reopened=loadGame({quiet:true,storage:game.storage});
  assert.equal(reopened.run(team+'.players.find(p=>p.slot==="ST").attributes.careerTraits.age'),35);
  const state=JSON.parse(game.storage.get('msv4'));state.schemaVersion=13;
  const active=game.api.unpackMatchSnapshot(state.activeMatchV71);
  for(const p of active.simulationCheckpoint.state.teams.flatMap(t=>t.players))delete p.attributes.careerTraits;
  const checkpoint=active.simulationCheckpoint.state;
  const before=JSON.stringify([checkpoint.ball,checkpoint.tick,checkpoint.rngState]);
  state.activeMatchV71=game.api.packExperimentalMatch(active);
  game.api.migrateSave(state);
  const migrated=game.api.unpackMatchSnapshot(state.activeMatchV71).simulationCheckpoint.state;
  assert.equal(JSON.stringify([migrated.ball,migrated.tick,migrated.rngState]),before);
  assert.ok(migrated.teams.flatMap(t=>t.players).every(p=>p.attributes.careerTraits===null));
});

test('the shared pass release responds to fatigue without changing the intended target',()=>{
  function pass(fitness){
    const game=gameWith('sample.morale=70;sample.confidence=50;sample.motivation=50;sample.pressure=50');
    return game.json(`(()=>{const p=${player},receiver=${team}.players.find(p=>p.slot==="LCM");p.attributes.fitness=${fitness};
      p.position={x:0,y:0};receiver.position={x:15,y:0};M.simulation.match.phase="playing";
      placeSimulationBall(M.simulation,{position:{...p.position},teamId:p.teamId,ownerId:p.id});
      releaseSimulationPass(M.simulation,p,{toId:receiver.id,target:{...receiver.position},lofted:false});
      return {error:Math.abs(Math.atan2(M.simulation.ball.velocity.y,M.simulation.ball.velocity.x)),target:M.simulation.ball.flight.target}})()`);
  }
  const fresh=pass(100), tired=pass(40);
  assert.ok(tired.error>fresh.error);
  assert.deepEqual(fresh.target,tired.target);
});

test('an intelligent off-ball runner actually waits closer to the legal offside line',()=>{
  const game=gameWith('sample.positioning=65;sample.offBall=99');
  game.run(`const sim=M.simulation;const own=${team};const rival=sim.teams.find(t=>t.id!==own.id);
    const owner=own.players.find(p=>p.slot==="LCM");owner.position={x:-10,y:0};
    const runner=${player};runner.position={x:5,y:0};
    for(const p of rival.players)p.position={x:p.slot==="GK"?48:10,y:0};
    placeSimulationBall(sim,{position:{...owner.position},teamId:own.id,ownerId:owner.id});
    const target=()=>{const plan=new Map(own.players.map(p=>[p.id,{role:"support",target:{x:25,y:0}}]));
      planCareerOffBallPositioning({simulation:sim,team:own,plan,shape:simTeamShape(sim,own)});return plan.get(runner.id).target.x};
    const intelligent=target();runner.attributes.offBall=40;const inexperienced=target()`);
  assert.ok(game.run('intelligent<inexperienced'));
});
