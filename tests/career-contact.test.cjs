const test = require('node:test');
const assert = require('node:assert/strict');
const {api,duel,step} = require('./support/derby.cjs');
const {sceneFixture} = require('./support/simulation-scene.cjs');

function challenge(speed,offset,action) {
  const fixture=duel(), {game,defender,victim}=fixture;
  game.separateTackles=true;
  Object.assign(defender,{heading:Math.PI,velocity:{x:-speed,y:0},position:{x:5+offset,y:-9+(offset?0:.68)}});
  victim.velocity={x:-5,y:0};
  step(game,{action,x:-1,run:true});
  return fixture;
}

test('D requires real running pace and side contact for a shoulder duel',()=>{
  const {sim,defender}=challenge(5,0,'tackle');
  assert.equal(sim.events.filter(e=>e.kind==='shoulder').length,1);
  assert.equal(defender.duel.tackle,null);
  assert.notEqual(sim.ball.ownerId,defender.id);
  for(const [speed,offset] of [[1,0],[5,.65]]) {
    const scene=challenge(speed,offset,'tackle');
    assert.equal(scene.defender.duel.tackle?.kind,'standing');
  }
  assert.equal(challenge(5,0,'press').defender.duel.tackle,null);
  assert.equal(challenge(5,0,'slide').defender.duel.tackle.kind,'sliding');
});

async function sequence(action,setup,delay=0) {
  const {game,sim,defender,victim}=duel(setup),rig=await sceneFixture();
  game.separateTackles=true;
  for(let i=0;i<delay;i++) step(game);
  let previousFrame=api.captureSimulationFrame(sim);
  const poses=[];
  for(let i=0;i<12;i++) {
    step(game,i?{}:{action});
    const frame=api.captureSimulationFrame(sim);
    for(let j=0;j<3;j++){
      const sample=api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:j/30});
      sample.players=[defender,victim].map(a=>sample.players.find(b=>b.id===a.id));
      poses.push(measurePose(rig,sample));
    }
    previousFrame=frame;
  }
  const events=sim.events.filter(e=>e.type==='tackle'&&e.fromId===defender.id);
  assert.equal(events.length,1);
  return {poses,event:events[0],foul:sim.events.some(e=>e.type==='foul')};
}

function measurePose({actors,runtime,THREE},sample) {
  actors.apply(sample);
  const [p,v]=runtime.players;
  const toe=side=>p.bones[side+'ToeBase'].getWorldPosition(new THREE.Vector3());
  return {time:sample.physicsTime,slide:p.motion?.t0,act:p.act?.name,reaction:v.act?.name,
    left:toe('Left'),right:toe('Right'),hip:p.bones.Hips.getWorldPosition(new THREE.Vector3()).y};
}

test('one slide is continuous through the interpolated contact tick',async()=>{
  const {poses,event}=await sequence('slide',{angle:45});
  const run=poses.filter(p=>Math.abs(p.time-event.time)<.25);
  assert.ok(run.every(p=>Math.abs(p.slide-run[0].slide)<1e-6),JSON.stringify(run.map(p=>p.slide)));
  assert.ok(run.every((p,i)=>!i||Math.abs(p.hip-run[i-1].hip)<.2));
});

for (const [angle,range,delay,first,foul,react] of [[0,2.2,0,'ball',false,false],[55,2.9,0,'none',false,false],[45,2.2,0,'ball',false,true],[45,2.2,3,'player',true,true]]) {
  test('slide '+first+' reaction '+react,async()=>{
    const {poses,event,foul:whistle}=await sequence('slide',{angle,range},delay);
    assert.equal(event.contact,first);
    assert.equal(whistle,foul);
    const reactions=poses.filter(p=>['stagger','brace'].includes(p.reaction));
    assert.equal(reactions.length>0,react);
    assert.ok(reactions.every(p=>p.time>=event.time-1e-6));
  });
}

test('the standing jab plants the support foot and brings the other foot back',async()=>{
  const {poses,event}=await sequence('tackle',{angle:-65,range:.65});
  const planted=poses.filter(p=>Math.abs(p.time-event.time)<.09);
  const drift=Math.max(...planted.map(p=>p.left.distanceTo(planted[0].left)));
  assert.ok(drift<.09,'support drift '+drift);
  const gap=pose=>pose.left.distanceTo(pose.right);
  assert.ok(gap(planted[2])>gap(poses.at(-1))+.1);
});
