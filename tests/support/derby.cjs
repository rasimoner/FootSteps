const { loadGame } = require('./game.cjs');
const { api } = loadGame({ page:'derbi.html', quiet:true });
const step = (game,input) => api.stepDerby(game,input);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const selected = game => game.team.players.find(p=>p.id===game.selectedId);

function opening() {
  const game = api.createDerby();
  step(game,{action:'pass',power:.18});
  for(let i=0;i<6;i++) step(game);
  return game;
}

function duel({angle=0,range=2.2,speed=0}={}) {
  const game = opening(), sim = game.simulation;
  const victim = sim.teams[1].players.at(-1), defender = selected(game);
  Object.assign(victim,{position:{x:5,y:-9},heading:Math.PI,velocity:{x:-3,y:0},target:{x:-25,y:-9}});
  sim.ball.position={x:4.5,y:-9};
  api.acquireSimulationBall(sim,victim);
  const heading = angle*Math.PI/180, x = Math.cos(heading), y = Math.sin(heading);
  Object.assign(defender,{position:{x:sim.ball.position.x-range*x,y:sim.ball.position.y-range*y},
    heading,velocity:{x:speed*x,y:speed*y}});
  game.defending=true;
  game.switchAt=sim.time+1.8;
  return {game,sim,victim,defender};
}

function arrangeBox(sim,player) {
  player.position={x:40,y:2};
  sim.ball.position={x:40.4,y:2};
  api.acquireSimulationBall(sim,player);
  player.heading=0;
  Object.assign(sim.teams[1].players[0],{position:{x:51.7,y:.8},velocity:{x:0,y:0}});
}

function strike(power,seed,setup='opening') {
  const game=opening(), sim=game.simulation, player=selected(game);
  if (setup==='box') arrangeBox(sim,player);
  if (setup==='exposed') Object.assign(sim.teams[1].players[0],{position:{x:33,y:15},velocity:{x:0,y:0}});
  if(seed!=null) {
    sim.rngState=seed;
    api.invalidateSimulationRuntime(sim);
  }
  const aim=setup==='box'?{x:1,y:-.7}:{};
  step(game,{action:'shot',power,...aim});
  const shot=sim.events.at(-1);
  for(let i=0;i<85 && sim.ball.shot && !sim.ball.shot.saved;i++) step(game);
  return {shot,goal:sim.events.some(e=>e.type==='goal'),save:sim.events.some(e=>e.type==='save')};
}
module.exports={api,step,distance,selected,opening,duel,strike};
