const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function match(fixture = 0, manual = false) {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();init();S.fixture=${fixture};startMatch();pauseLive();setCareerControl(M,${manual},()=>({}));
    const sim=M.simulation;
    let team=sim.teams.find(t=>t.id==='user');
    let a=team.players.at(-1),b=team.players.at(-2),c=team.players.at(-3);
    sim.tick=60;sim.time=6;sim.match.phase='playing';
    function pass(from,to,tick=55,extra={}) {
      return emitSimulationEvent(sim,{type:'pass',teamId:team.id,fromId:from.id,toId:to.id,actualToId:to.id,success:true,tick,resolvedAt:tick*0.1,...extra});
    }
    function chain() {
      pass(a,b,38);pass(b,a);
      sim.ball.assist={fromId:b.id,toId:a.id,teamId:team.id};
    }
    function option(id,x,{score=30,margin=.4,space=8,from=20,safe=true}={}) {
      const at = n=>n*team.direction;
      return {fromId:a.id,toId:id,fromPos:{x:at(from),y:0},target:{x:at(x),y:0},distance:Math.abs(x-from),decisionScore:score,minimumMargin:margin,space,safe,reachable:safe,visible:true};
    }
    function preferred(first,other,pressure=0) {
      return chooseCareerPassOutlet(sim,{team,owner:a,pressure,best:first,findAlternative:accept=>[other].find(p=>p.safe&&p.visible&&p.reachable&&accept(p))}).toId;
    }
  `);
  return g;
}

for (const fixture of [0, 1]) for (const manual of [false, true]) {
  test(`both teams avoid a third non-progressive exchange (fixture ${fixture}, player mode ${manual})`, () => {
    const g=match(fixture,manual);
    for (const id of ['user','opponent']) {
      g.run(`team=sim.teams.find(t=>t.id==='${id}');[a,b,c]=team.players.slice(-3);sim.events.length=0;chain()`);
      assert.equal(g.run('preferred(option(b.id,18),option(c.id,21,{score:27}))'),g.run('c.id'));
      assert.equal(g.run('preferred(option(b.id,25),option(c.id,21,{score:27}))'),g.run('b.id'));
    }
    assert.equal(g.run('careerControl(M).manual'),manual);
  });
}

test('keeps the first one-two, an old loop, a failed exchange, or one interrupted by a turnover', () => {
  const g=match();
  g.run('pass(b,a);sim.ball.assist={fromId:b.id,toId:a.id,teamId:team.id}');
  assert.equal(g.run('preferred(option(b.id,18),option(c.id,21))'),g.run('b.id'));
  for(const mutation of ['sim.events.at(-2).tick=0','sim.events.at(-2).success=false','team.ownershipChangedTick=44','sim.events.at(-2).restartKind="throwIn"','sim.ball.assist=null']){
    g.run(`sim.events.length=0;team.ownershipChangedTick=0;chain();${mutation}`);
    assert.equal(g.run('preferred(option(b.id,18),option(c.id,21))'),g.run('b.id'));
  }
});

test('deep retreats in the final third yield only to a comparable, genuinely safe progressive outlet', () => {
  const g=match();
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,27,{score:27}))'),g.run('c.id'));
  assert.equal(g.run('preferred(option(b.id,6,{from:12}),option(c.id,27,{score:27,from:12}))'),g.run('b.id'));
  for(const skip of ['{score:10}','{margin:.01}','{space:1}','{safe:false}']){
    assert.equal(g.run(`preferred(option(b.id,6),option(c.id,27,${skip}))`),g.run('b.id'));
  }
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,27),.6)'),g.run('b.id'));
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,17,{score:27}))'),g.run('c.id'));
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,9))'),g.run('b.id'));
});

test('requested passes and reference simulations bypass tactical preference', () => {
  const g=match(0,true);
  g.run('sim.passing.requested={toId:b.id};chain()');
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,27))'),g.run('b.id'));
  g.run('sim.passing.requested=null;sim.clock.model="reference"');
  assert.equal(g.run('preferred(option(b.id,6),option(c.id,27))'),g.run('b.id'));
});

test('real pass evaluation changes the outlet but a requested pass keeps its recipient', () => {
  const g=match();
  g.run(`[a,b,c]=team.players.slice(-3);
    Object.assign(sim.ball,{ownerId:a.id,teamId:team.id,position:{x:12,y:0},ownerSinceTick:52,restart:null,carry:null});
    for(const p of team.players){p.sentOff=![a,b,c].includes(p);p.velocity={x:0,y:0};}
    [a.position,b.position,c.position]=[{x:12,y:0},{x:6,y:16},{x:13,y:-10}];
    sim.teams.find(t=>t!==team).players.forEach(p=>p.position={x:-44,y:30});
    invalidateSimulationRuntime(sim);`);
  assert.equal(g.run('evaluateSimulationOwnerOptions(sim,a).pass.option.toId'),g.run('b.id'));
  g.run('chain();invalidateSimulationRuntime(sim)');
  assert.equal(g.run('evaluateSimulationOwnerOptions(sim,a).pass.option.toId'),g.run('c.id'));
  g.run('requestSimulationPass(sim,{toId:b.id});prepareSimulationOwner(sim)');
  assert.equal(g.run('sim.passing.selected.toId'),g.run('b.id'));
});

test('checkpoint replay uses the already saved pass events without changing the format', () => {
  const g=match();
  g.run(`chain();const saved=restoreSimulation(snapshotSimulation(sim));
    const restoredTeam=saved.teams.find(t=>t.id===team.id), restoredOwner=restoredTeam.players.find(p=>p.id===a.id);
    const after=chooseCareerPassOutlet(saved,{team:restoredTeam,owner:restoredOwner,pressure:0,best:option(b.id,18),
      findAlternative:accept=>[option(c.id,21)].find(accept)});`);
  assert.equal(g.run('after.toId'),g.run('c.id'));
});
