const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');
const { api, duel, step } = require('./support/derby.cjs');

async function broadcast() {
  const scene = await loadScene(), { PerspectiveCamera, Vector3 } = await import('three');
  const camera = new PerspectiveCamera(35,1112/512,.1,300);
  scene.followBall(camera,{full:true,x:0,z:0,time:Infinity},{
    tick:1, physicsTime:1, players:[], ball:{position:{x:-32,z:5},velocity:{x:-5,z:0}},
  });
  return { camera, Vector3, aim:scene.pitchStick ?? (input=>input) };
}

test('a diagonal screen drag projects back onto the same pixel direction near the box',async()=>{
  const {camera,Vector3,aim} = await broadcast();
  const point = new Vector3(-29,0,1), origin = point.clone().project(camera);
  const input = { x:-.45,y:-.78,run:true }, stick = aim(input,camera,point);
  const end = point.clone().add(new Vector3(stick.x,0,stick.y)).project(camera);
  const angle = Math.atan2(origin.y-end.y,(end.x-origin.x)*camera.aspect);
  assert.ok(Math.abs(Math.hypot(stick.x,stick.y)-Math.hypot(input.x,input.y))<1e-6);
  assert.ok(Math.abs(angle-Math.atan2(input.y,input.x))<.01, 'pixel error '+(angle-Math.atan2(input.y,input.x))*180/Math.PI);
});

const drag = [[-7,38],[-11,46],[-30,46],[-43,34],[-48,25],[-53,16],[-54,6],[-54,-9],[-47,-27],[-32,-45],[-25,-49],[-19,-52],[-18,-53],[-17,-53]];
for (const loose of [false,true]) test('career turn with '+(loose?'a rolling ball':'a running opponent'),async()=>{
  const {game,sim,defender,victim}=duel(), {camera,Vector3,aim}=await broadcast();
  game.separateTackles=true;
  Object.assign(defender,{position:{x:-29,y:1},velocity:{x:-1,y:5},heading:Math.atan2(5,-1)});
  Object.assign(victim,{position:{x:-32,y:5},velocity:{x:-5,y:0}});
  api.placeSimulationBall(sim,{teamId:victim.teamId,position:{x:-32.4,y:5},...(loose?{velocity:{x:-6,y:0}}:{ownerId:victim.id})});
  let worst=0, reversed=null;
  for(const [i,[x,y]] of drag.entries()){
    const {heading,position:p}=defender, start={...p};
    step(game,aim({x:x/55,y:y/55,run:true},camera,new Vector3(p.x,0,p.y)));
    const v=defender.velocity;
    assert.equal(game.selectedId,defender.id);
    assert.ok(Math.hypot(p.x-start.x,p.y-start.y)<=defender.limits.maxSpeed*.1+1e-6);
    assert.ok(Math.cos(heading-defender.heading)>=Math.cos(.1*defender.limits.turnRate)-1e-6);
    if (v.y<0) reversed??=i;
    worst=Math.max(worst,Math.acos(Math.cos(defender.heading-Math.atan2(v.y,v.x))));
  }
  assert.ok(reversed!=null && reversed<=11 && worst<.4,JSON.stringify({reversed,worstDegrees:worst*180/Math.PI}));
});
