const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();const sim=M.simulation;`);
  return game;
}

function assertMentalityTarget(row) {
  if (row.line === 'defence') assert.equal(row.bold, row.cautious);
  else assert.ok(row.cautious < row.balanced && row.balanced < row.bold);
}

for (const fixture of [0, 1]) for (const reverse of [false, true]) {
  test(`mentality changes midfield and attack without moving the back line, fixture ${fixture}, reverse ${reverse}`, () => {
    const game = setup(fixture);
    game.run(`
      if (${reverse}) for (const t of sim.teams) t.direction *= -1;
      sim.ball.position={x:0,y:0};
      function targets(team, mentality, attacking){
        team.tactics.mentality=mentality;
        sim.ball.teamId=attacking?team.id:sim.teams.find(t=>t!==team).id;
        const shape=simTeamShape(sim,team);
        return team.players.filter(p=>p.slot!=='GK').map(p=>({line:p.line,x:simAnchorPosition(team,p,shape).x*team.direction}));
      }
      function compareMentality(team,attacking){
        const cautious=targets(team,'Temkinli',attacking),balanced=targets(team,'Dengeli',attacking),bold=targets(team,'Cesur',attacking);
        return cautious.map((p,i)=>({line:p.line,cautious:p.x,balanced:balanced[i].x,bold:bold[i].x}));
      }
    `);
    for (let side = 0; side < 2; side++) for (const attacking of [false, true]) {
      const rows = game.json(`compareMentality(sim.teams[${side}],${attacking})`);
      rows.forEach(assertMentalityTarget);
    }
  });
}

test('career mentality rewards progressive safe outlets and favours secure resets when cautious', () => {
  const game = setup(0);
  for (const side of [0, 1]) {
    game.run(`const team${side}=sim.teams[${side}];
      const forward${side}={fromPos:{x:0},target:{x:15*team${side}.direction},minimumMargin:.2};
      const safe${side}={fromPos:{x:0},target:{x:-5*team${side}.direction},minimumMargin:2};`);
    const score = mentality => game.json(`(()=>{const team=team${side};team.tactics.mentality='${mentality}';
      const bonus=careerMentalityPassPreference(sim,team);return [bonus?.(forward${side})??0,bonus?.(safe${side})??0]})()`);
    const cautious = score('Temkinli'), balanced = score('Dengeli'), bold = score('Cesur');
    assert.deepEqual(balanced, [0, 0]);
    assert.ok(bold[0]-bold[1]>cautious[0]-cautious[1]);
    assert.ok(cautious[1]>cautious[0]);
  }
});

test('a real safe autonomous outlet changes with mentality while a requested recipient is preserved', () => {
  const game = setup(0);
  game.run(`const team=sim.teams.find(t=>t.id==='user');const [a,b,c]=team.players.slice(-3);
    sim.match.phase='playing';sim.liveBall=true;
    for(const p of team.players){p.sentOff=![a,b,c].includes(p);p.velocity={x:0,y:0};}
    for(const p of sim.teams.find(t=>t!==team).players){p.position={x:-44,y:30};p.velocity={x:0,y:0};}
    a.position={x:0,y:0};a.heading=0;b.position={x:3,y:22};c.position={x:0,y:-18};
    placeSimulationBall(sim,{ownerId:a.id,teamId:team.id,position:{x:0,y:0}});
    function select(mentality){team.tactics.mentality=mentality;invalidateSimulationRuntime(sim);return evaluateSimulationOwnerOptions(sim,a).pass.option;}
  `);
  const cautious = game.json("select('Temkinli')"), bold = game.json("select('Cesur')");
  assert.ok(cautious.safe && bold.safe);
  assert.equal(cautious.toId, game.run('c.id'));
  assert.equal(bold.toId, game.run('b.id'));
  game.run('requestSimulationPass(sim,{toId:c.id});prepareSimulationOwner(sim)');
  assert.equal(game.run('sim.passing.selected.toId'), game.run('c.id'));
});

test('reference scenarios retain their original anchor and pass valuation regardless of mentality', () => {
  const game = setup(0);
  game.run("sim.clock.model='reference';const team=sim.teams[0];const player=team.players.find(p=>p.line==='midfield');");
  function read(mentality) {
    return game.json(`(()=>{team.tactics.mentality='${mentality}';return [simAnchorPosition(team,player,simTeamShape(sim,team)),careerMentalityPassPreference(sim,team)?.({fromPos:{x:0},target:{x:10},minimumMargin:1})??0]})()`);
  }
  assert.deepEqual(read('Temkinli'), read('Cesur'));
});
