const {test}=require('node:test');
const assert=require('node:assert/strict');
const {step,duel,distance}=require('./support/derby.cjs');

const cases=[
  ['out of reach',{angle:55,range:2.9},0,'none',false,false],
  ['ball only',{angle:0},0,'ball',false,false],
  ['controlled follow-through',{angle:45},0,'ball',true,false],
  ['late leg contact',{angle:45},3,'player',false,true],
  ['dangerous follow-through',{range:3,speed:5},0,'ball',true,true],
];

for(const [name,setup,delay,first,second,foul] of cases) test('slide contact order and referee decision: '+name,()=>{
  const {game,sim,defender}=duel(setup);
  for(let i=0;i<delay;i++) step(game);
  step(game,{action:'slide'});
  for(let i=0;i<8 && defender.duel.tackle;i++) step(game);
  const event=sim.events.find(e=>e.type==='tackle');
  assert.ok(event);
  assert.equal(event.contact,first);
  assert.equal(event.followThroughContact,second);
  assert.equal(sim.events.some(e=>e.type==='foul'),foul);
  checkOutcome(sim,event,{first,foul,defender});
});

function checkOutcome(sim,event,{first,foul,defender}) {
  if(first==='none') {
    assert.ok(distance(event.victimPosition,event.fromPos)>2);
    assert.equal(sim.ball.ownerId ?? sim.ball.carry?.playerId,event.toId);
  }
  if(foul) {
    assert.equal(sim.ball.restart.kind,'freeKick');
    assert.equal(sim.ball.restart.teamId,'away');
  }
  if(first==='ball' && !foul) {
    assert.equal(sim.ball.ownerId,null);
    assert.equal(sim.ball.lastTouchId,defender.id);
  }
}

test('the sliding player faces the actual contact path at impact',()=>{
  const {game,sim,defender}=duel({angle:45});
  step(game,{action:'slide'});
  for(let i=0;i<8 && defender.duel.tackle;i++) step(game);
  const event=sim.events.find(e=>e.type==='tackle');
  const direction=Math.atan2(event.toPos.y-event.fromPos.y,event.toPos.x-event.fromPos.x);
  assert.ok(Math.cos(direction-defender.heading)>.99);
});
