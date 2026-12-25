const test=require('node:test');
const assert=require('node:assert/strict');
const { loadGame }=require('./support/game.cjs');
const { sceneFixture }=require('./support/simulation-scene.cjs');
const { plain }=require('./support/lab.cjs');

function shotFrames(direction,manual=false){
  const game=loadGame({quiet:true});
  game.run("S=fresh();init();startMatch();setMatchView('3d')");
  const {api}=game, sim=api.M.simulation;
  sim.teams.forEach((team,index)=>{team.direction=index?-direction:direction;for(const [slot,p] of team.players.entries())p.position={x:-22*direction,y:-26+slot*4};});
  const owner=sim.teams[0].players.at(-1);
  owner.position={x:30*direction,y:0};owner.heading=direction>0?0:Math.PI;
  owner.target={...owner.position};
  api.placeSimulationBall(sim,{teamId:owner.teamId,ownerId:owner.id,position:{x:owner.position.x+.35*direction,y:0}});
  sim.ownerDecision.selected='shot';sim.passing.nextEvaluationTick=Infinity;sim.ball.ownerSinceTick=-20;
  const {previous,current}=shotRelease(api,()=>launchShot(game,owner,{direction,manual}));
  const shot=current.contacts.find(event=>event.type==='shot');
  assert.ok(shot,'owner actually launches a shot');
  const next=()=>{api.stepSimulation(sim);return plain(api.captureSimulationFrame(sim));};
  return {api,previous,current,shot,next};
}

// The step that carries the contact, and the one before it.
function shotRelease(api,launch){
  const sim=api.M.simulation, frames=[plain(api.captureSimulationFrame(sim))];
  for(let step=0;step<6 && !frames.at(-1).contacts.some(event=>event.type==='shot');step++){
    if(step)api.stepSimulation(sim);else launch();
    frames.push(plain(api.captureSimulationFrame(sim)));
  }
  return {previous:frames.at(-2),current:frames.at(-1)};
}

function launchShot(game,owner,{direction,manual}) {
  const {api}=game;
  if (!manual) return api.stepSimulation(api.M.simulation);
  const session=api.careerControl(api.M);
  Object.assign(session,{manual:true,selectedId:owner.id,defending:false});
  api.stepDerby(session,{action:'shot',power:.4,x:direction,y:0});
}

function sample(fixture,time,{current=fixture.current,previous=fixture.previous}={}){
  return fixture.api.sampleSimulationScene({previousFrame:previous,frame:current,accumulatorSeconds:time-previous.physicsTime});
}

for(const direction of [-1,1]) for(const manual of [false,true]) test('ordinary shot contact, direction '+direction+' '+(manual?'player':'manager'),async()=>{
  const f=shotFrames(direction,manual),scene=await sceneFixture();
  const pre=sample(f,f.shot.time-.02);
  scene.actors.apply(pre);
  const actor=scene.runtime.players.find(p=>p.id===f.shot.fromId);
  assert.ok(['shot','pass','shotLeft','passLeft'].includes(actor.sceneSwings.current?.name),'known strike preparation begins before ball release');
  const exact=sample(f,f.shot.time);
  scene.actors.apply(exact);
  const centre=new scene.THREE.Vector3(f.shot.fromPos.x,.11,f.shot.fromPos.y);
  assert.ok(new scene.THREE.Vector3().copy(exact.ball.position).distanceTo(centre)<.03);
  const boot=actor.bones[f.shot.strike.foot+'ToeBase'].getWorldPosition(new scene.THREE.Vector3());
  assert.ok(boot.distanceTo(centre)<.23,'striking boot reaches the release point: '+boot.distanceTo(centre));
  const next=f.next(),after=sample(f,f.shot.time+.04,{current:next,previous:f.current});
  scene.actors.apply(after);
  assert.ok(direction*(after.ball.position.x-centre.x)>0,'ball moves forward only after release');
});

test('a replay sampled between physics ticks preserves the shot release without an early ball launch',async()=>{
  const {f,scene,ball,replay}=await recordShotReplay();
  const key=scene.runtime.players.find(player=>player.id===f.shot.fromId).key;
  assert.ok(replay.start({type:'shot',kind:'chip',eventTime:f.shot.time,key,fromId:f.shot.fromId,direction:1}));
  const {start,end}=replay.metadata;
  replay.seek((f.shot.time-start)/(end-start),1.5);
  const centre=new scene.THREE.Vector3(f.shot.fromPos.x,.11,f.shot.fromPos.y);
  assert.ok(ball.position.distanceTo(centre)<.035,'replay release is the actual ball contact: '+ball.position.distanceTo(centre));
  const actor=scene.runtime.players.find(player=>player.key===key);
  const boot=actor.bones[f.shot.strike.foot+'ToeBase'].getWorldPosition(new scene.THREE.Vector3());
  assert.ok(boot.distanceTo(centre)<.26,'replayed striking boot reaches release: '+boot.distanceTo(centre));
  replay.seek(.8,1.5);replay.seek((f.shot.time-start)/(end-start),1.5);
  assert.ok(ball.position.distanceTo(centre)<.035);
});

async function recordShotReplay() {
  const f=shotFrames(1),scene=await sceneFixture(),ball=new scene.THREE.Object3D(),camera=new scene.THREE.PerspectiveCamera();
  const replay=scene.api.createSimulationReplay(scene.runtime,ball,camera);
  const frames=[f.previous,f.current];
  for(let index=0;index<12;index++)frames.push(f.next());
  for(let time=.005;time<1.21;time+=.027){
    const i=frames.findIndex(frame=>frame.physicsTime>=time);
    if(i<1)continue;
    const frame=sample(f,time,{current:frames[i],previous:frames[i-1]});
    scene.actors.apply(frame);ball.position.copy(frame.ball.position);replay.record(frame);
  }
  return {f,scene,ball,replay};
}
