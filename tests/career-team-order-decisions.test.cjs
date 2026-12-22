const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture, manual, side) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();setCareerControl(M,${manual},()=>({}));
    const sim=M.simulation,team=sim.teams.find(t=>t.id==='${side}'),owner=team.players.find(p=>p.slot==='LCM');
    sim.match.phase='playing';sim.liveBall=true;
    placeSimulationBall(sim,{position:{...owner.position},teamId:team.id,ownerId:owner.id});
    team.tactics.mentality='Dengeli';team.tactics.approach='Dengeli';
    const forward={fromPos:{x:0},target:{x:18*team.direction},distance:18,minimumMargin:0.2,safe:true,reachable:true,visible:true};
    const short={fromPos:{x:0},target:{x:5*team.direction},distance:5,minimumMargin:1.5,safe:true,reachable:true,visible:true};
    function bonuses(order,phase){team.phase=phase;setSimulationTeamOrders(team,order?[order]:[]);
      const value=careerOutletPreference(sim,team,owner);
      return [value?.(forward)??0,value?.(short)??0,value?.({...forward,safe:false})??0];}
  `);
  return game;
}

for (const fixture of [0,1]) for (const side of ['user','opponent']) for (const manual of [false,true]) {
  test(`team orders affect safe pass ranking independently of tempo and style: ${fixture} ${side} ${manual}`, () => {
    const g = setup(fixture, manual, side);
    const before = g.json('team.tactics');
    const rng = g.run('sim.rngState');
    const quick = g.json('bonuses("quick","winning")'), patient = g.json('bonuses("patience","possession")');
    assert.ok(quick[0] > quick[1]);
    assert.ok(patient[1] > patient[0]);
    assert.equal(quick[2], 0);
    assert.equal(patient[2], 0);
    assert.deepEqual(g.json('bonuses("quick","possession")'), [0,0,0]);
    assert.deepEqual(g.json('bonuses(null,"winning")'),[0,0,0]);
    assert.deepEqual(g.json('team.tactics'), before);
    assert.equal(g.run('sim.rngState'),rng);
  });
}

test('manual requests, restarts, stopped play and historical reference are not scored by team orders', () => {
  const g = setup(0,true,'user');
  g.run('sim.passing.requested={toId:team.players[1].id}');
  assert.deepEqual(g.json('bonuses("quick","winning")'),[0,0,0]);
  g.run('sim.passing.requested=null;sim.ball.restart={kind:"throwIn"}');
  assert.deepEqual(g.json('bonuses("quick","winning")'),[0,0,0]);
  g.run('sim.ball.restart=null;sim.referee.stoppage={kind:"injury"}');
  assert.deepEqual(g.json('bonuses("patience","possession")'),[0,0,0]);
  g.run('sim.referee.stoppage=null;sim.clock.model="reference"');
  assert.deepEqual(g.json('bonuses("quick","winning")'),[0,0,0]);
});

test('the actual career command restores the same independent pass preference after save and reload', () => {
  const g = setup(0,false,'user');
  g.run('setMatchTactic("tempo","Yüksek");setMatchTactic("passingStyle","Direkt");toggleTeamOrder("quick","match");save()');
  const reopened = loadGame({ storage:g.storage, quiet:true });
  for (const game of [g,reopened]) {
    const bonus = game.json(`(()=>{const s=M.simulation,u=s.teams.find(t=>t.id==="user"),p=u.players.find(x=>x.slot==="LCM");s.match.phase="playing";u.phase="winning";const f=careerOutletPreference(s,u,p);return f?.({fromPos:{x:0},target:{x:18*u.direction},distance:18,minimumMargin:1,safe:true,visible:true,reachable:true})??0})()`);
    assert.ok(bonus>0);
  }
});

test('real available outlet changes while the explicit recipient stays under user control', () => {
  const g = setup(0,false,'user');
  g.run(`const [a,b,c]=team.players.slice(-3);for(const p of team.players){p.sentOff=![a,b,c].includes(p);p.velocity={x:0,y:0};}
    for(const p of sim.teams.find(t=>t!==team).players){p.position={x:-44,y:30};p.velocity={x:0,y:0};}
    a.position={x:0,y:0};a.heading=0;placeSimulationBall(sim,{ownerId:a.id,teamId:team.id,position:{x:0,y:0}});
    function rank(order){setSimulationTeamOrders(team,order?[order]:[]);invalidateSimulationRuntime(sim);return evaluateSimulationOwnerOptions(sim,a).pass.option;}
  `);
  g.run('team.phase="winning";team.tactics.tempo="Yüksek";team.tactics.passingStyle="Direkt";b.position={x:5,y:23};c.position={x:2,y:-10}');
  const normal = g.json('rank(null)'), quick = g.json('rank("quick")');
  assert.ok(normal.safe && quick.safe);
  assert.notEqual(normal.toId, quick.toId);
  assert.ok(quick.target.x>normal.target.x);
  g.run('team.phase="possession";team.tactics.tempo="Düşük";team.tactics.passingStyle="Kısa";b.position={x:4,y:18};c.position={x:3,y:-10}');
  const direct = g.json('rank(null)'), patient = g.json('rank("patience")');
  assert.ok(direct.safe && patient.safe);
  assert.notEqual(direct.toId,patient.toId);
  assert.ok(patient.distance<direct.distance);
  g.run('requestSimulationPass(sim,{toId:b.id});prepareSimulationOwner(sim)');
  assert.equal(g.run('sim.passing.selected.toId'),g.run('b.id'));
});
