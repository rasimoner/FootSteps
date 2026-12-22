const assert = require('node:assert/strict');
const { loadGame } = require('./game.cjs');

function pausedStadiumGoal() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();setMatchView("3d")');
  game.run(`
    const sim=M.simulation, team=sim.teams.find(team=>team.id==='user'), opponent=sim.teams.find(team=>team.id!=='user');
    for(const [side,squad] of sim.teams.entries())for(const [index,player] of squad.players.entries()){
      player.position={x:(22+side*8+index*1.6)*team.direction,y:-21+index*4};
    }
    const shooter=team.players.find(p=>p.id===6);
    const keeper=opponent.players.find(p=>p.slot==='GK');
    shooter.position={x:48*team.direction,y:0};
    shooter.heading=team.direction > 0 ? 0 : Math.PI;
    keeper.position={x:51*team.direction,y:-3};
    placeSimulationBall(sim,{position:{...shooter.position},teamId:'user',ownerId:shooter.id});
    requestSimulationShot(sim);
    const travel=Math.hypot(4.5,3)/32;
    sim.ball.velocity={x:4.5*team.direction/travel,y:3/travel};
    sim.ball.verticalVelocity=0;
    for(let tick=0;tick<20&&!sim.events.some(event=>event.type==='goal');tick++)advanceExperimentalPlayback(.1,{maxSteps:1});
    for(let tick=0;tick<7;tick++)advanceExperimentalPlayback(.1,{maxSteps:1});
  `);
  const { api } = game, simulation = api.M.simulation;
  const goal = simulation.events.find(event => event.type === 'goal');
  assert.equal(goal?.fromId, 6, 'the controlled shot must produce a real goal attributed to Burak');
  assert.equal(simulation.match.phase, 'goal');
  api.pauseLive();
  api.save();
  return { save: game.storage.get('msv4'), tick: simulation.tick, scorer: api.M.simulationNames[6] };
}

module.exports = { pausedStadiumGoal };

function pausedStadiumPossession() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();setMatchView("3d")');
  game.run(`
    const sim=M.simulation, team=sim.teams.find(t=>t.id==='user');
    sim.match.phase='playing';sim.match.restart=null;sim.ball.restart=null;
    for(const [side,squad] of sim.teams.entries())for(const [index,player] of squad.players.entries()){
      player.position={x:(index%3)*9-15+side*31,y:-24+index*4};
    }
    const carrier=team.players.find(p=>p.id===6);
    carrier.position={x:10,y:-6};carrier.heading=Math.atan2(.9,-.4);
    placeSimulationBall(sim,{position:{x:9.86,y:-5.69},teamId:'user',ownerId:carrier.id});
    forceSimulationDribble(sim,carrier.id);
    sim.ownerDecision.dribble={target:{x:7,y:0},score:100};
    sim.automaticPasses=false;
    for(let tick=0;tick<5;tick++)advanceExperimentalPlayback(.1,{maxSteps:1});
    carrier.position={x:10,y:-6};carrier.velocity={x:-.72,y:1.04};carrier.heading=Math.atan2(1.04,-.72);
    placeSimulationBall(sim,{position:{x:9.82,y:-5.74},teamId:'user',ownerId:carrier.id});
  `);
  const { api } = game, simulation = api.M.simulation;
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, 6);
  assert.equal(simulation.match.phase, 'playing');
  api.synchronizeExperimentalMatch({ time: simulation.time, frame: api.captureSimulationFrame(simulation), forcePlayers: true });
  api.pauseLive(); api.save();
  return { save: game.storage.get('msv4'), tick: simulation.tick, scorer: api.M.simulationNames[6] };
}

module.exports.pausedStadiumPossession = pausedStadiumPossession;
