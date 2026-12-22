const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();pauseLive();const sim=M.simulation;sim.match.phase="playing";sim.ball.restart=null;sim.referee.stoppage=null;');
  return game;
}

function drain(game, options) {
  const { side, press, role, speed, reference = false, possession = false } = options;
  return game.run(`(()=>{
    const t=sim.teams[${side}],p=t.players.find(p=>p.slot===${JSON.stringify(role==='keeper'?'GK':'LCM')});
    t.tactics.press='${press}';t.tactics.tempo='Normal';
    sim.clock.model='${reference?'reference':'natural'}';sim.ball.teamId=${possession?'t.id':'sim.teams.find(q=>q!==t).id'};
    for(const team of sim.teams)for(const player of team.players)player.velocity={x:0,y:0};
    p.role='${role}';p.velocity={x:${speed},y:0};p.gait='sprint';p.attributes.fitness=100;
    const before=p.attributes.fitness;consumeSimulationFitness(sim);
    return before-p.attributes.fitness;
  })()`);
}

for(const side of [0,1]) test(`actual defensive pressing consumes extra energy on either team, side ${side}`,()=>{
  const game=setup();
  for(const role of ['press','pressLane','cover','mark']) {
    const input={side,role,speed:6};
    assert.ok(drain(game,{...input,press:'Yüksek'})>drain(game,{...input,press:'Normal'}));
    assert.ok(drain(game,{...input,press:'Normal'})>=drain(game,{...input,press:'Düşük'}));
  }
});

test('press intensity has no extra cost for idle players, goalkeeper, ordinary runs or possession',()=>{
  const game=setup();
  for(const input of [{side:0,role:'press',speed:0},{side:0,role:'keeper',speed:6},{side:1,role:'block',speed:6},{side:1,role:'press',speed:6,possession:true},{side:0,role:'press',speed:6,reference:true}]) {
    assert.equal(drain(game,{...input,press:'Yüksek'}),drain(game,{...input,press:'Düşük'}));
  }
});
