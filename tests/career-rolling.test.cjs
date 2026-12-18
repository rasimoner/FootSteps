const test = require('node:test');
const assert = require('node:assert/strict');
const {api,duel,step}=require('./support/derby.cjs');

function delivery(kind,power) {
  const {game,sim,victim}=duel();
  const team=game.team=sim.teams[1];
  Object.assign(game,{selectedId:victim.id,defending:false,separateTackles:true});
  for(const [side,t] of sim.teams.entries()) for(const [i,a] of t.players.entries()) {
    Object.assign(a,{position:{x:2+side*27,y:-28+i*5},velocity:{x:0,y:0}});
  }
  sim.teams[0].players.slice(0,2).forEach((a,i)=>a.position={x:-51,y:10+i*5});
  const receiver=team.players.find(a=>a.id!==victim.id && a.slot!=='GK');
  Object.assign(victim,{position:{x:-30,y:-10},heading:-2.36});
  Object.assign(receiver,{position:{x:-46,y:-29},velocity:{x:6,y:0}});
  api.placeSimulationBall(sim,{teamId:victim.teamId,position:{x:-30.35,y:-10.35},ownerId:victim.id});
  step(game,{action:'pass',kind,x:-1,y:-1,power});
  assert.equal(sim.ball.flight.toId,receiver.id);
  return {sim,game};
}

function checkFrames(previousFrame,frame,{visual,last,speed}) {
  let previous=previousFrame.ball.position;
    for(let j=1;j<=3;j++) {
      const sample=api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:j/30});
      const {x,z}=sample.ball.position;
      const rate=30*Math.hypot(x-previous.x,z-previous.y);
      assert.ok(rate<=visual+1e-7 && rate>=speed()-1e-7 && rate<=last+1e-7);
      visual=rate;
      previous={x,y:z};
    }
  return visual;
}

function track(kind,power) {
  const {sim,game}=delivery(kind,power), launch=sim.ball.flight.eventIndex;
  const speed=()=>Math.hypot(sim.ball.velocity.x,sim.ball.velocity.y);
  let previousFrame=api.captureSimulationFrame(sim), last=speed(), visual=Infinity;
  const initial=last;
  for(let i=1;i<60;i++) {
    step(game,{x:1,y:1,run:true});
    if(sim.ball.flight?.eventIndex!==launch) {
      assert.ok(i>8);
      return initial;
    }
    assert.equal(sim.ball.height,0);
    assert.ok(speed()<=last+1e-7);
    const frame=api.captureSimulationFrame(sim);
    visual=checkFrames(previousFrame,frame,{visual,last,speed});
    last=speed();
    previousFrame=frame;
  }
  assert.fail('expected contact or restart');
}

for(const kind of ['through',null]) test('rolling '+(kind??'pass')+' slows between contacts in physics and at 30 fps',()=>{
  const light=track(kind,.18), strong=track(kind,1);
  assert.ok(strong>light);
});

const {loadScene}=require('./support/simulation-scene.cjs');

async function edgeSpeed(manual) {
  const {followBall}=await loadScene(),{PerspectiveCamera,Vector3}=await import('three');
  const {sim,game}=delivery('through',.18);
  const lens={x:0,z:0,time:Infinity,full:true,manual},camera=new PerspectiveCamera(35,1112/512,.1,300);
  let frame=api.captureSimulationFrame(sim),position,speed=0,jump=0;
  for(let i=0;i<=23;i++){
    const previousFrame=frame;
    if(i) step(game,{x:1,y:1,run:true});
    frame=api.captureSimulationFrame(sim);
    for(let j=i?1:3;j<=3;j++){
      const sample=api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:j/30});
      followBall(camera,lens,sample);
      const next=new Vector3().copy(sample.ball.position).project(camera);
      assert.ok(Math.abs(next.x)<1 && Math.abs(next.y)<1);
      if(position) {
        const rate=30*Math.hypot(556*(next.x-position.x),256*(next.y-position.y));
        jump=i>5?Math.max(jump,rate-speed):jump;
        speed=rate;
      }
      position=next;
    }
  }
  return jump;
}

test('manual TV eases into the end-line pan limit during a rolling through ball',async()=>{
  const old=await edgeSpeed(false), player=await edgeSpeed(true);
  assert.ok(player<old*.7,JSON.stringify({old,player}));
});
