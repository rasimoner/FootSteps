const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function match({ fixture = 0, opponent = false } = {}) {
  const g = loadGame({ quiet: true });
  g.run(`S=fresh();init();S.fixture=${fixture};startMatch();pauseLive();
    const sim=M.simulation;
    const attack=sim.teams.find(team=>team.id==='${opponent ? 'opponent' : 'user'}');
    const defence=sim.teams.find(team=>team!==attack);
    const carrier=attack.players.find(player=>player.slot==='ST');
    const defender=defence.players.find(player=>player.slot==='LCB');
    function position(distance) {
      sim.match.phase='playing';sim.match.restart=null;sim.paused=false;
      for(const player of [...attack.players,...defence.players]) {
        player.position={x:player.teamId===attack.id?20:-20,y:20};player.velocity={x:0,y:0};
      }
      carrier.position={x:0,y:0};carrier.heading=attack.direction===1?0:Math.PI;
      defender.position={x:distance*attack.direction,y:0};
      placeSimulationBall(sim,{teamId:attack.id,ownerId:carrier.id,position:{...carrier.position}});
      sim.automaticPasses=false;
    }
    function play(steps,control){for(let i=0;i<steps;i++)stepSimulation(sim,undefined,control);}
    function react(){consumeExperimentalEvents(sim.time);}
    function cues(){return sim.events.filter(event=>event.type==='press'||event.type==='hold');}
  `);
  return g;
}

for (const fixture of [0, 1]) for (const opponent of [false, true]) {
  test(`career channels report actual pressure and sheltering once (fixture ${fixture}, opponent ${opponent})`, () => {
    const g = match({ fixture, opponent });
    g.run('position(4);play(20);react();react()');
    assert.equal(g.run('cues().filter(e=>e.type==="press"&&e.fromId===defender.id&&e.toId===carrier.id).length'), 1);
    assert.equal(g.run('cues().filter(e=>e.type==="hold"&&e.fromId===carrier.id).length'), 1);
    assert.match(g.run('M.events.find(e=>e.type==="press").text'), /baskı/i);
    assert.match(g.run('M.events.find(e=>e.type==="hold").text'), /korudu|sakladı/i);
    assert.match(g.run('matchDetailsUI()'), /event-press/);
    assert.match(g.run('matchDetailsUI()'), /event-hold/);
    assert.equal(g.run('capturePresentationContacts(sim).some(e=>e.type==="hold"||e.type==="press")'), false);
  });
}

test('loose ball, quiet possession and manual idle do not invent pressure or shielding', () => {
  const g = match();
  g.run('position(30);play(23);react()');
  assert.equal(g.run('cues().length'), 0);
  g.run(`position(4);play(20,{derby:true,career:true,playerId:carrier.id,stick:{x:0,y:0,strength:0}});react()`);
  assert.equal(g.run('cues().filter(e=>e.type==="hold").length'), 0);
  const loose = match();
  loose.run('position(4);placeSimulationBall(sim,{teamId:attack.id,position:{x:4,y:-7}});play(1);react()');
  assert.equal(loose.run('cues().length'), 0);
});

test('the real Player-mode pressure gesture is narrated without treating ordinary steering as a press', () => {
  const g = match({ opponent: true });
  g.run(`position(4);play(1,{derby:true,career:true,playerId:defender.id,stick:{x:attack.direction*-1,y:0,strength:1}})`);
  assert.equal(g.run('cues().filter(e=>e.type==="press"&&e.fromId===defender.id).length'), 0);
  g.run(`play(6,{derby:true,career:true,playerId:defender.id,defend:true,action:"track",stick:{x:0,y:0,strength:0}});react()`);
  assert.equal(g.run('cues().filter(e=>e.type==="press"&&e.fromId===defender.id).length'), 1);
});
