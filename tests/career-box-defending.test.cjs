const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab } = require('./support/lab.cjs');

// By then even a poor defender has made sure that the ball lies free.
const SEES_IT_WITHIN_STEPS = 10;
function letHimJudge(api, sim, defender) {
  for (let step = 0; step < SEES_IT_WITHIN_STEPS && !defender.duel.tackle; step++, sim.tick++) api.prepareSimulationDefenders(sim);
}

function challenge(api, side, { angle = 'behind', inBox = true, manual = null } = {}) {
  const sim = api.createCareerLabSimulation({ seed: 731, minutes: 7 });
  sim.match.phase = 'playing'; sim.match.restart = null; sim.ball.restart = null;
  for (const player of sim.teams.flatMap(team => team.players)) {
    Object.assign(player, { position: { x: 0, y: 28 }, role: 'hold', velocity: { x: 0, y: 0 } });
  }
  const team = sim.teams[side], opposition = sim.teams[1-side];
  const defender = team.players[6], victim = opposition.players[8], direction = opposition.direction;
  const x = (inBox ? 42 : 20) * direction;
  Object.assign(victim, {position:{x,y:0},heading: direction > 0 ? 0 : Math.PI,target:{x,y:0}});
  const offsets = { behind: [-.9,0], front: [.9,0], side: [0,.9], 'rear-side': [-.2,1.2] };
  const [dx,dy]=offsets[angle];
  Object.assign(defender, {position:{x:x+dx*direction,y:dy},role:'press'});
  defender.duel.nextPlanTick=0;defender.duel.nextTackleTick=0;
  const ball = angle === 'rear-side' ? {x:x+.1*direction,y:.7} : {x:x+.7*direction,y:0};
  api.placeSimulationBall(sim,{teamId:victim.teamId,ownerId:victim.id,position:ball});
  if (manual) api.steerManualPlayer(sim,{playerId:defender.id,defend:true,career:true,footOnly:true,action:manual,stick:{x:0,y:0,strength:0}});
  else letHimJudge(api,sim,defender);
  return {sim,defender,victim};
}
const { api }=loadLab();
for (const side of [0,1]) {
  test(`own penalty area: covered ball behind carrier is jockeyed by AI, side ${side}`,()=>{
    const { defender, victim }=challenge(api,side);
    assert.equal(defender.duel.tackle,null);
    assert.equal(defender.motionMode,'jockey');
    assert.deepEqual(defender.facingTarget,victim.position);
  });
  for (const angle of ['front','side','rear-side']) test(`own penalty area: legitimate ${angle} standing challenge remains, side ${side}`,()=>{
    assert.equal(challenge(api,side,{angle}).defender.duel.tackle?.kind,'standing');
  });
  test(`outside the box he does not go through the man from behind either, side ${side}`,()=>{
    const { defender }=challenge(api,side,{inBox:false});
    assert.equal(defender.duel.tackle,null);
    assert.equal(defender.motionMode,'jockey');
  });
  test(`manual player-first contact remains a penalty candidate, side ${side}`,()=>{
    const { sim, defender, victim }=challenge(api,side,{manual:'tackle'});
    api.resolveSimulationTackle(sim,{defenderId:defender.id,victimId:victim.id,kind:'standing',from:defender.position,to:sim.ball.position,speed:3});
    const foul=sim.events.find(e=>e.type==='foul');
    assert.equal(foul?.penaltyPending,true);
    assert.equal(foul?.behind,true);
  });
  for (const action of ['tackle','slide']) test(`manual ${action} remains available inside area, side ${side}`,()=>{
    const defender=challenge(api,side,{manual:action}).defender;
    assert.equal(defender.duel.tackle?.kind,action==='slide'?'sliding':'standing');
    assert.equal(defender.duel.tackle?.interactive,true);
  });
}
