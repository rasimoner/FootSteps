const test=require('node:test');
const assert=require('node:assert/strict');
const { bergkampCareer, restoreBergkampCareer }=require('./support/bergkamp-career.cjs');
const { plain }=require('./support/lab.cjs');

for (const direction of [1,-1]) test('the committed marker trails a successful natural career Bergkamp, direction '+direction, t=>{
  const fixture=restoreBergkampCareer(bergkampCareer(direction));
  const { simulation, controller }=fixture;
  assert.equal(simulation.workload.enabled,true); assert.equal(controller.manual,false);
  verifyCommittedPlan(fixture);
  verifyCareerCompletion(fixture,direction,t);
});

function verifyCommittedPlan({ api, simulation, controller, player, defender }) {
  api.stepDerby(controller,{});
  assert.equal(simulation.ball.carry.skill.kind,'pirouette');
  // He was on his way to the man himself when the ball was turned past him.
  defender.target={ ...player.position };
  const target=plain(defender.target), before=plain(defender.position);
  assert.equal(api.receivingTurnReadPending(simulation,defender),true);
  api.stepDerby(controller,{});
  assert.deepEqual(plain(defender.target),target,'already committed closing target persists during reaction');
  assert.ok(Math.hypot(defender.position.x-before.x,defender.position.y-before.y)>.03,'the marker has not been frozen');
}

function verifyCareerCompletion({ api, simulation, controller, player, defender },direction,t) {
  let ballCrossed=false, bodyCrossed=false;
  for(let i=0;i<33;i++){
    api.stepDerby(controller,{});
    const b=simulation.ball;
    if (!b.ownerId) {
      if (passedMarker(b.position, defender.position, { direction, side:-1 })) ballCrossed=true;
      if (passedMarker(player.position, defender.position, { direction, side:1 })) bodyCrossed=true;
    }
    if(simulation.events.some(event=>event.type==='skill'&&event.kind==='pirouette'&&!event.observed)){
      assert.ok(ballCrossed&&bodyCrossed); assert.equal(b.ownerId,player.id);
      const trailing=(player.position.x-defender.position.x)*direction;
      // The two rub shoulders as one turns round the other, which takes some speed from both. The marker has read the pass, and was close to its man.
      assert.ok(trailing>.8 && trailing<4,'the beaten marker trails naturally by a few metres');
      assert.equal(defender.role,'recover');assert.ok(defender.workload.distanceMetres>0);
      t.diagnostic('True marker trailing: '+trailing.toFixed(2)+' m');
      return;
    }
  }
  assert.fail('a fair turn requires real recovery');
}

function passedMarker(point, marker, { direction, side }) {
  return (point.x-marker.x)*direction>=0 && (point.y-marker.y)*side>.25;
}

test('a marker already facing the redirected ball is not delayed',()=>{
  const { api, simulation, controller, defender }=restoreBergkampCareer(bergkampCareer());
  api.stepDerby(controller,{});
  defender.heading=Math.atan2(simulation.ball.velocity.y,simulation.ball.velocity.x);
  assert.equal(api.receivingTurnReadPending(simulation,defender),false);
});

for(const tick of [2,15])test('career reaction and free-ball race remain deterministic after save at '+tick,()=>{
  const { api, simulation, controller }=restoreBergkampCareer(bergkampCareer());
  for(let i=0;i<tick;i++)api.stepDerby(controller,{});
  const restored=api.restoreSimulation(plain(api.snapshotSimulation(simulation)));
  for(let i=tick;i<32;i++){api.stepSimulation(simulation,undefined,{derby:true});api.stepSimulation(restored,undefined,{derby:true});}
  assert.deepEqual(plain(api.readSimulation(restored)),plain(api.readSimulation(simulation)));
});
