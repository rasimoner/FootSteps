const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup() {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;startMatch();pauseLive();const sim=M.simulation;
    sim.match.phase='playing';sim.ball.restart=null;sim.referee.stoppage=null;
    function wingScene(team,direction){
      team.direction=direction;
      const taker=team.players.find(p=>p.slot==='RW');
      taker.position={x:30*direction,y:25};
      return {taker,option:{target:{x:42*direction,y:0},lofted:true}};
    }
  `);
  return game;
}

for(const side of [0,1]) for(const direction of [-1,1]) {
  test(`wing/centre preference applies only to eligible open-play cross, side ${side}, direction ${direction}`,()=>{
    const game=setup();
    game.run(`const team=sim.teams[${side}],{taker,option}=wingScene(team,${direction});`);
    const bonus=(approach,variant='option')=>game.run(`team.tactics.approach='${approach}';careerCrossPassPreference(sim,team,taker)?.(${variant})??0`);
    assert.ok(bonus('Kanatlar')>0);
    assert.equal(bonus('Dengeli'),0);
    assert.ok(bonus('Merkez')<0);
    assert.equal(bonus('Kanatlar','{...option,lofted:false}'),0);
    assert.equal(bonus('Kanatlar','{...option,target:{x:0,y:25}}'),0);
    game.run('sim.ball.restart={kind:"corner"}');
    assert.equal(bonus('Kanatlar'),0);
    game.run('sim.ball.restart=null;sim.passing.requested={toId:"manual"}');
    assert.equal(bonus('Kanatlar'),0);
    game.run('sim.passing.requested=null;sim.clock.model="reference"');
    assert.equal(bonus('Kanatlar'),0);
  });
}

test('real autonomous preference chooses a safe cross over a ground delivery, without changing requested passes',()=>{
  const g=setup();
  g.run(`const t=sim.teams.find(p=>p.id==='user'),a=t.players.find(p=>p.slot==='RW'),b=t.players.find(p=>p.slot==='ST'),c=t.players.find(p=>p.slot==='RCM');
    sim.match.phase='playing';sim.liveBall=true;
    for(const p of t.players){p.sentOff=![a,b,c].includes(p);p.velocity={x:0,y:0};}
    for(const p of sim.teams.find(p=>p!==t).players){p.position={x:-44,y:30};p.velocity={x:0,y:0};}
    a.position={x:30,y:25};a.heading=0;b.position={x:32,y:-8};c.position={x:24,y:21};
    placeSimulationBall(sim,{ownerId:a.id,teamId:t.id,position:{...a.position}});
    function select(approach){t.tactics.approach=approach;invalidateSimulationRuntime(sim);return evaluateSimulationOwnerOptions(sim,a).pass.option;}
  `);
  const central=g.json("select('Merkez')"),wide=g.json("select('Kanatlar')");
  assert.ok(central.safe&&wide.safe);
  assert.equal(central.lofted,false);
  assert.equal(wide.lofted,true);
  g.run("requestSimulationPass(sim,{toId:c.id,lofted:false});prepareSimulationOwner(sim)");
  assert.equal(g.run('sim.passing.selected.toId'),g.run('c.id'));
  assert.equal(g.run('sim.passing.selected.lofted'),false);
});
