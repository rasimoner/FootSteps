const {test}=require('node:test');
const assert=require('node:assert/strict');
const {labFixture}=require('./support/lab.cjs');

function decisionFixture(kind='pass') {
  const {api,simulation}=labFixture();
  simulation.clock.model='natural';
  simulation.clock.pauseHalfPreparation=true;
  simulation.tick=30;
  const [home, away]=simulation.teams;
  const owner=home.players[8], receiver=home.players[9];
  owner.position={x:0,y:0};
  receiver.position={x:14,y:0};
  for (const player of away.players) { player.position={x:40,y:30};player.velocity={x:0,y:0}; }
  api.placeSimulationBall(simulation,{teamId:home.id,ownerId:owner.id,position:owner.position});
  const option=api.evaluateSimulationPass(simulation,{toId:receiver.id});
  assert.ok(option.safe);
  const options={ selected:'dribble',pass:{score:34,option},dribble:{score:35,safeSeconds:.1},shield:{score:26},shot:{score:0} };
  simulation.ownerDecision={selected:kind,intent:{kind,ownerId:owner.id,sinceTick:30}};
  simulation.passing.selected=option;
  simulation.tick=35;
  return {api,simulation,owner,receiver,options};
}

test('a safe pass stays selected through a small competing dribble score',()=>{
  const {api,simulation,owner,receiver,options}=decisionFixture();
  const decision=api.stabilizeSimulationOwnerPlan(simulation,owner,options);
  assert.equal(decision.selected,'pass');
  assert.equal(decision.pass.option.toId,receiver.id);
  assert.equal(decision.intent.sinceTick,30);
});

for(const reason of ['blocked','unavailable','expired','clear-shot','new-owner','legacy','explicit-pass']) {
  test('choice is not held when '+reason,()=>{
    const {api,simulation,owner,receiver,options}=decisionFixture();
    if(reason==='blocked') simulation.teams[1].players[1].position={x:5,y:0};
    if(reason==='unavailable') receiver.sentOff=true;
    if(reason==='expired') simulation.tick=40;
    if(reason==='clear-shot') {options.selected='shot';options.shot.score=58;}
    if(reason==='new-owner') simulation.ownerDecision.intent.ownerId='other';
    if(reason==='legacy') simulation.clock.pauseHalfPreparation=false;
    if(reason==='explicit-pass') simulation.passing.requested={toId:receiver.id};
    const plan=api.stabilizeSimulationOwnerPlan(simulation,owner,options);
    assert.equal(plan.selected,options.selected);
  });
}

test('dribbling is not extended when the lane turns unsafe',()=>{
  const {api,simulation,owner,options}=decisionFixture('dribble');
  options.selected='shield';options.shield.score=36;options.dribble.safeSeconds=-1;
  assert.equal(api.stabilizeSimulationOwnerPlan(simulation,owner,options).selected,'shield');
});
