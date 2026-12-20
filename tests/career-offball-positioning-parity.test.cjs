const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function arrangeLines({ user, rival, direction, marked }) {
  for (const [i, player] of user.players.entries()) {
    player.position = { x: (-15 + i * 1.5) * direction, y: (i-5)*3 };
    player.nextDecisionTick = 0;
  }
  for (const [i, player] of rival.players.entries()) {
    player.position = { x: (player.slot==='GK' ? 48 : 10) * direction, y: marked ? (i===9?0:20+i) : (i-5)*3 };
    player.nextDecisionTick = 0;
  }
}

function scenario({ manual, mirrored = false, marked = false }) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const { M, careerControl, placeSimulationBall, forceSimulationDribble, stepDerby } = game.api;
  const sim = M.simulation, control = careerControl(M), user = control.team, rival = sim.teams.find(team=>team!==user);
  const direction = mirrored ? -1 : 1;
  user.direction = direction; rival.direction = -direction;
  const owner = user.players.find(p=>p.slot==='LCM'), runner = user.players.find(p=>p.slot==='ST');
  arrangeLines({ user, rival, direction, marked });
  owner.position = { x: -10*direction, y: 0 };
  runner.position = { x: 5*direction, y: 0 };
  runner.attributes.positioning = 95;
  placeSimulationBall(sim,{position:{...owner.position},teamId:user.id,ownerId:owner.id});
  forceSimulationDribble(sim,owner.id);
  Object.assign(control,{manual,selectedId:owner.id});
  for(let i=0;i<5;i++) stepDerby(control,{});
  const line=rival.players.map(p=>p.position.x*direction).sort((a,b)=>b-a)[1];
  return { line, target: { x:runner.target.x*direction, y:runner.target.y }, role:runner.role, position: {...runner.position}, selected:control.selectedId, owner:owner.id };
}

for(const manual of [false,true])for(const mirrored of [false,true]) {
  test(`a smart runner holds the offside line before the pass, ${manual?'player':'manager'} mode, ${mirrored?'reverse':'forward'} attack`,()=>{
    const result=scenario({manual,mirrored});
    assert.equal(result.role,'depth');
    assert.ok(result.target.x<=result.line+.7,`runner target ${result.target.x} vs line ${result.line}`);
    if(manual)assert.equal(result.selected,result.owner);
  });
}

for(const manual of [false,true]) test(`a depth runner finds an open corridor instead of a central marker in ${manual?'player':'manager'} mode`,()=>{
  const crowded=scenario({manual,marked:true});
  assert.ok(Math.abs(crowded.target.y)>=2,'the run must leave the occupied central lane');
  assert.ok(Math.abs(crowded.position.y)>.05,'the real player has started to move toward the free lane');
  if(manual)assert.equal(crowded.selected,crowded.owner);
});
