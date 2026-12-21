const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function acceleratingCarrier(direction, pressured) {
  const {api, run} = loadGame({quiet:true});
  run("S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d')");
  const sim = api.M.simulation, game = api.careerControl(api.M);
  const [us, them] = sim.teams, owner = us.players.find(a => a.slot === 'LCM');
  us.direction = direction; them.direction = -direction;
  for (const [side, team] of sim.teams.entries()) for (const [index, player] of team.players.entries()) {
    Object.assign(player, {position:{x:-direction*(side?30:15), y:index*4-20}, velocity:{x:0,y:0}});
  }
  Object.assign(owner,{position:{x:direction*10,y:0}, heading:direction>0?0:Math.PI, velocity:{x:0,y:0}});
  if (pressured) Object.assign(them.players[3], {position:{x:direction*11.4,y:.65},heading:Math.PI});
  api.placeSimulationBall(sim,{position:{x:direction*10.35,y:0},teamId:us.id,ownerId:owner.id});
  api.forceSimulationDribble(sim,owner.id);
  api.resumeLive(); game.manual=false;
  return {api,sim,game,owner};
}

for (const direction of [-1,1]) for (const manual of [false,true]) {
  test(`${manual ? 'player' : 'manager'} carrier from standstill does not outrun his own touch direction ${direction}`,()=>{
    const {api,sim,game,owner}=acceleratingCarrier(direction,false);
    game.manual=manual; game.selectedId=owner.id;
    let worst = 0; let jump = 0;
    for(let i=0;i<20;i++){
      const before = Math.hypot(sim.ball.velocity.x,sim.ball.velocity.y);
      api.stepDerby(game,manual?{x:direction,y:0,run:true}:{});
      const b=sim.ball;
      if (b.ownerId===owner.id) jump=Math.max(jump,Math.hypot(b.velocity.x,b.velocity.y)-before);
      assert.ok(b.ownerId===owner.id || b.carry?.playerId===owner.id, 'no self-dispossession');
      worst=Math.min(worst,(b.position.x-owner.position.x)*direction);
    }
    assert.ok(jump<4,`self-reacquisition speed jumps ${jump}m/s`);
    assert.ok(worst>=-.18,`ball falls behind by ${-worst}m`);
    assert.ok((owner.position.x-direction*10)*direction>4,'the run is not artificially slowed');
  });

  if (!manual) test(`opponent can genuinely take the same accelerating carry direction ${direction}`,()=>{
    const {api,sim,game,owner}=acceleratingCarrier(direction,true);
    for(let i=0;i<20;i++)api.stepDerby(game,{});
    assert.ok(sim.events.some(e=>e.type==='firstTouch' && e.fromId===owner.id && e.toId!==owner.id || e.type==='tackle' && e.toId===owner.id && e.success));
  });
}
