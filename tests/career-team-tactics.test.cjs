const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture = 0, manual = false) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();setCareerControl(M,${manual},()=>({}));
    const sim=M.simulation;
    const ours=sim.teams.find(t=>t.id==='user');
    const theirs=sim.teams.find(t=>t.id==='opponent');
    function arrangePress(team,x){
      const rival=sim.teams.find(t=>t!==team), owner=rival.players.find(p=>p.slot==='ST');
      rival.players.forEach(p=>p.position={x:(x+14)*team.direction,y:24});
      rival.players.find(p=>p.slot==='LCM').position={x:(x-16)*team.direction,y:24};
      owner.position={x:x*team.direction,y:0};
      Object.assign(sim.ball,{position:{...owner.position},ownerId:owner.id,carry:null,heldBy:null,teamId:rival.id});
      sim.liveBall=true;team.phase='counterpress';team.phaseSinceTick=sim.tick;
      team.players.forEach(p=>{p.position={x:(x-14)*team.direction,y:24};p.nextDecisionTick=sim.tick;p.role='block';});
      for(const [slot,dx,y] of [['ST',0,3],['LW',1,-6],['RW',1,6],['LCB',-3,5]]){
        const p=team.players.find(p=>p.slot===slot);
        if(p)p.position={x:(x+dx)*team.direction,y};
      }
    }
    function shapePress(team){updateOffBallDecisions(sim,team);return team.players.filter(p=>p.role==='press'||p.role==='pressLane');}
  `);
  return game;
}

for (const fixture of [0, 1]) for (const manual of [false, true]) {
  test(`situational pressure preserves the back line on both teams, fixture ${fixture}, manual ${manual}`, () => {
    const g = setup(fixture, manual);
    for (const team of ['ours', 'theirs']) for (const [press, count] of [['Düşük', 1], ['Normal', 2], ['Yüksek', 3]]) {
      g.run(`arrangePress(${team},18);${team}.tactics.press='${press}';updateSimPhase(sim,${team});globalThis.pressers=shapePress(${team})`);
      assert.equal(g.run('pressers.length'), count);
      assert.equal(g.run('pressers.filter(p=>p.role==="press").length'), 1);
      assert.equal(g.run('pressers.filter(p=>p.role==="pressLane").every(p=>p.line!=="defence")'), true);
      assert.equal(g.run('new Set(pressers.map(p=>p.target.y)).size'), count);
      assert.equal(g.run('careerControl(M).manual'), manual);
    }
  });
}

test('high press does not swarm deep, press a keeper in hand, or enlist unavailable support', () => {
  const g = setup();
  g.run('ours.tactics.press="Yüksek";arrangePress(ours,-42);updateSimPhase(sim,ours)');
  assert.ok(g.run('shapePress(ours).length') <= 1);
  g.run('arrangePress(ours,18);sim.ball.heldBy=theirs.players[0].id');
  assert.ok(g.run('shapePress(ours).length') <= 1);
  g.run('arrangePress(ours,18);ours.players.find(p=>p.slot==="LW").sentOff=true;ours.players.find(p=>p.slot==="RW").duel.state="grounded"');
  assert.equal(g.run('shapePress(ours).length'), 1);
});

test('compact shortens defensive lines beyond manually choosing narrow width', () => {
  const g = setup();
  g.run('arrangePress(ours,18);setMatchTactic("width","Dar");const before=simTeamShape(sim,ours)');
  g.run('toggleTeamOrder("compact","match");const narrow=simTeamShape(sim,ours)');
  assert.equal(g.run('narrow.width'), g.run('before.width'));
  assert.ok(g.run('narrow.length<before.length'));
  g.run('sim.ball.teamId="user";const attack=simTeamShape(sim,ours);toggleTeamOrder("compact","match")');
  assert.equal(g.run('simTeamShape(sim,ours).length'), g.run('attack.length'));
});

test('quick adds depth on regaining the ball and patience offers a closer outlet only in settled possession', () => {
  const g = setup();
  g.run(`sim.ball.teamId="user";sim.ball.ownerId=ours.players.find(p=>p.slot==="LCM").id;sim.ball.position={x:4,y:0};
    function outlet(phase,role){ours.phase=phase;ours.players.forEach(p=>p.nextDecisionTick=sim.tick);updateOffBallDecisions(sim,ours);return ours.players.filter(p=>p.role===role).map(p=>p.target.x).sort((a,b)=>a-b);}
    setMatchTactic("tempo","Yüksek");setMatchTactic("passingStyle","Direkt");const before=outlet("winning","support"), settled=outlet("possession","support");toggleTeamOrder("quick","match")`);
  assert.ok(g.run('outlet("winning","support").at(-1)>before.at(-1)'));
  assert.deepEqual(g.json('outlet("possession","support")'), g.json('settled'));
  g.run('toggleTeamOrder("quick","match");setMatchTactic("tempo","Düşük");setMatchTactic("passingStyle","Kısa");const normal=outlet("possession","support"), winning=outlet("winning","support");');
  g.run('toggleTeamOrder("patience","match")');
  assert.ok(g.run('outlet("possession","support")[0]>normal[0]'));
  assert.deepEqual(g.json('outlet("winning","support")'), g.json('winning'));
});

test('pre-match and restored orders apply without rewriting individual tactics or advancing time', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();setCareerTactic("width","Dar");toggleTeamOrder("compact","career");startMatch();pauseLive();save()');
  const reopened = loadGame({ storage: game.storage, quiet: true });
  for (const g of [game, reopened]) {
    g.run('const s=M.simulation;const u=s.teams.find(t=>t.id==="user");s.ball.teamId="opponent";s.liveBall=false;const length=simTeamShape(s,u).length;const originalTick=s.tick;toggleTeamOrder("compact","match")');
    assert.ok(g.run('simTeamShape(s,u).length>length'));
    assert.equal(g.run('s.tick'), g.run('originalTick'));
    assert.equal(g.run('u.tactics.width'), 'Dar');
  }
});

test('explicit manual steering takes priority over a nearby pressure lane during a live step', () => {
  const g = setup(0, true);
  g.run(`sim.paused=false;sim.match.phase='playing';sim.match.restart=null;sim.ball.restart=null;arrangePress(ours,18);ours.tactics.press='Yüksek';
    const wing=ours.players.find(p=>p.slot==='LW');
    stepSimulation(sim,undefined,{career:true,derby:true,touchSteering:true,playerId:wing.id,stick:{x:0,y:-1,strength:1}});
  `);
  assert.equal(g.run('wing.role==="pressLane" || wing.motionMode!=="manualSteering"'), false);
  assert.ok(g.run('ours.players.some(p=>p.role==="pressLane")'));
  assert.equal(g.run('sim.match.phase'), 'playing');
});

test('a pressing lane is released when lowering pressure, without keeping a stale extra chaser', () => {
  const g = setup();
  g.run('arrangePress(ours,18);ours.tactics.press="Yüksek";updateSimPhase(sim,ours);shapePress(ours)');
  assert.equal(g.run('ours.players.filter(p=>p.role==="pressLane").length'), 2);
  g.run('setMatchTactic("press","Düşük");sim.tick=Math.min(...ours.players.map(p=>p.nextDecisionTick));updateSimPhase(sim,ours);shapePress(ours)');
  assert.equal(g.run('ours.players.filter(p=>p.role==="pressLane").length'), 0);
});

test('old reference simulations are not given coordinated lanes', () => {
  const g = setup();
  g.run('arrangePress(ours,18);ours.tactics.press="Yüksek";sim.clock.model="reference";updateSimPhase(sim,ours)');
  assert.equal(g.run('shapePress(ours).length'), 1);
});

test('normal pressure releases its lane after the turnover window; high pressure can still contain high upfield', () => {
  const g = setup();
  g.run('arrangePress(ours,18);ours.tactics.press="Normal";ours.phase="defending";updateSimPhase(sim,ours)');
  assert.equal(g.run('shapePress(ours).length'), 1);
  g.run('arrangePress(ours,18);ours.tactics.press="Yüksek";ours.phase="defending";updateSimPhase(sim,ours)');
  assert.equal(g.run('shapePress(ours).length'), 3);
});
