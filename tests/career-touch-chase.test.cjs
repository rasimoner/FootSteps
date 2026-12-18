const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

// Sample the lower-left to upper-left drag at the ten physics steps per second.
const directions = [[-7,38],[-11,46],[-30,46],[-43,34],[-48,25],[-53,16],[-54,6],
  [-54,-9],[-47,-27],[-32,-45],[-25,-49],[-19,-52],[-18,-53],[-17,-53],[-16,-53],[-14,-53]];

function pursuit(loose) {
  const {api,run} = loadGame({quiet:true});
  run("S=fresh();init();S.matchSalt=73;setExperimentalMatchEngine(true);startMatch();setMatchView('3d')");
  const sim=api.M.simulation, game=api.careerControl(api.M);
  const [us,them]=sim.teams, player=us.players.find(a=>a.slot==='LCM'), carrier=them.players.at(-1);
  for (const [side,team] of sim.teams.entries()) {
    for (const [index,a] of team.players.entries()) a.position={x:side?10:-15,y:index*4-20};
  }
  Object.assign(player,{position:{x:-30.2,y:1.4},velocity:{x:-2.5,y:4.8},heading:Math.atan2(4.8,-2.5)});
  Object.assign(carrier,{position:loose?{x:-19,y:11}:{x:-32,y:6},velocity:{x:-5.5,y:0},heading:Math.PI});
  const ball=loose?{velocity:{x:-6,y:0}}:{ownerId:carrier.id};
  api.placeSimulationBall(sim,{position:{x:-32.42,y:6},teamId:them.id,...ball});
  if(!loose) api.forceSimulationDribble(sim,carrier.id);
  Object.assign(game,{manual:true,defending:true,selectedId:player.id,switchAt:sim.time+3});
  return {api,sim,game,player,carrier,loose};
}

function readPose(rig,frame,id) {
  const a=frame.players.find(p=>p.id===id);
  rig.actors.apply({...frame,players:[a]});
  const actor=rig.runtime.players[0], toe=side=>actor.bones[side+'ToeBase'].getWorldPosition(new rig.THREE.Vector3());
  const feet=toe('Left').sub(toe('Right'));
  return {heading:actor.model.rotation.y,stride:feet.x*a.velocity.x+feet.z*a.velocity.z};
}

function renderStep(scene,view,previousFrame) {
  const {api,sim,player}=scene, frame=api.captureSimulationFrame(sim);
  for(let i=1;i<=3;i++) {
    const sample=api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:i/30+1e-10});
    view.rig.api.followBall(view.camera,view.lens,sample);
    view.poses.push(readPose(view.rig,sample,player.id));
  }
  return frame;
}

function steer(scene,view,[x,y]) {
  const {api,player,game,sim,carrier,loose}=scene;
  const at=new view.rig.THREE.Vector3(player.position.x,0,player.position.y);
  const input=view.rig.api.careerScreenDirection({x:x/55,y:y/55,run:true},at,view.camera);
  const start={...player.position};
  api.stepDerby(game,input);
  assert.equal(game.selectedId,player.id);
  assert.equal(sim.ball.ownerId??sim.ball.carry?.playerId,loose?undefined:carrier.id);
  const delta=Math.hypot(player.position.x-start.x,player.position.y-start.y);
  assert.ok(delta<=player.limits.maxSpeed*.1+1e-6);
}

for(const loose of [false,true]) test('mobile TV turn during '+(loose?'loose-ball pursuit':'a chase'),async()=>{
  const scene=pursuit(loose), rig=await sceneFixture(), {api,player,sim}=scene;
  const view={rig,camera:new rig.THREE.PerspectiveCamera(46,1112/512,.1,400),lens:{full:true,time:Infinity,x:0,z:0},poses:[]};
  let frame=api.captureSimulationFrame(sim),start,drift=0;
  rig.api.followBall(view.camera,view.lens,api.sampleSimulationScene({frame},{immediate:true}));
  for(const [i,direction] of directions.entries()){
    if(i===7) start=player.position.y;
    steer(scene,view,direction);
    if(i>=7) drift=Math.max(drift,player.position.y-start);
    frame=renderStep(scene,view,frame);
  }
  assert.ok(player.velocity.y<0 && drift<1.6,'continued downfield for '+drift+' m');
  const poses=view.poses.slice(18);
  assert.ok(poses.every((p,i)=>!i||Math.cos(p.heading-poses[i-1].heading)>Math.cos(.23)));
  assert.ok(poses.some(p=>p.stride<0)&&poses.some(p=>p.stride>0));
});
