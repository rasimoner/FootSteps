const { loadGame } = require('./game.cjs');

function bergkampCareer(direction = 1) {
  const game = loadGame({ quiet:true });
  startCareerMatch(game);
  const api=game.api, match=api.M, simulation=match.simulation, controller=api.careerControl(match);
  const attack=controller.team, defense=simulation.teams.find(team=>team!==attack);
  attack.direction=direction; defense.direction=-direction; simulation.match.phase='playing';
  if (direction<0) setSecondHalf({ api, match, simulation });
  stageReceivingPlayers(simulation, direction);
  const player=attack.players.at(-1), defender=defense.players.find(candidate=>candidate.slot===(direction>0?'LB':'LCB'));
  stageReceivingDuel(player, defender, direction);
  sendIncomingPass({ api, simulation, attack }, { player, direction });
  api.refreshPlaybackFrame(match.simulationPlayback, simulation); match.simulationDisplayFrame=match.simulationPlayback.frame;
  api.pauseLive(); api.save();
  return { game, simulation, player, defender, controller, save:game.storage.get('msv4') };
}

function startCareerMatch(game) {
  game.run('S=fresh();init();S.matchSalt=73');
  for (let i=0;i<20 && game.api.S.event.kind!=='matchday';i++) {
    const event=game.api.S.event;
    if (event.kind==='office') game.api.completeOfficeDay();
    else game.api.choose(event.choices.find(choice=>choice[1]==='reject')?.[1]??event.choices[0][1]);
  }
  game.api.startMatch();
}

function setSecondHalf({ api, match, simulation }) {
  const s=simulation;
  s.match.half=2; s.tick=s.clock.totalTicks/2; s.time=s.tick*api.MATCH_SIM_DATA.clock.stepSeconds; s.physicsTime=s.time;
  s.matchTime=api.MATCH_SIM_DATA.match.halfSeconds; s.clock.activityTicks.playing=s.tick; s.match.phaseSinceTick=s.tick;
  s.workload.lastInjuryMatchTime=s.matchTime; s.workload.nextInjuryMatchTime=s.matchTime+api.MATCH_SIM_DATA.injuries.checkSeconds;
  match.secondHalf=true; match.min=45; match.matchElapsedSeconds=s.matchTime;
}

function stageReceivingPlayers(simulation, direction) {
  for (const [side,team] of simulation.teams.entries()) for (const [index,player] of team.players.entries()) {
    player.position={ x:(-35+index%3*2+side*3)*direction, y:-25+Math.floor(index/3)*10 };
    player.target={ ...player.position }; player.nextDecisionTick=simulation.tick;
  }
}

function stageReceivingDuel(player, defender, direction) {
  Object.assign(player.attributes,{ technique:95, firstTouch:95, dribbling:95 });
  player.position={ x:30*direction,y:0 }; player.heading=direction<0?0:Math.PI; player.velocity={ x:0,y:1.8 };
  defender.position={ x:31.7*direction,y:direction>0?.8:.65 };
  defender.target={ ...defender.position }; defender.heading=player.heading;
  defender.velocity={ x:(direction>0?-1.2:-.8)*direction,y:0 }; defender.duel.nextTackleTick=0;
}

function sendIncomingPass({ api, simulation, attack }, { player, direction }) {
  const passer=attack.players.find(candidate=>candidate.slot==='CAM'), fromPos={ x:20*direction,y:0 };
  const eventIndex=api.emitSimulationEvent(simulation,{ type:'pass',fromId:passer.id,toId:player.id,teamId:attack.id,
    fromPos,toPos:{ ...player.position },success:null });
  simulation.statistics.teams[attack.id].passes++;
  Object.assign(simulation.ball,{ ownerId:null,carry:null,control:null,restart:null,heldBy:null,position:{ x:29.4*direction,y:0 },
    velocity:{ x:6*direction,y:0 },height:0,verticalVelocity:0,teamId:attack.id,lastTouchTeamId:attack.id,lastTouchId:passer.id,
    flight:{ eventIndex,teamId:attack.id,fromId:passer.id,toId:player.id,fromPos,target:{ ...player.position },launchTick:simulation.tick } });
}

function restoreBergkampCareer(fixture) {
  const game=loadGame({ quiet:true, storage:new Map([['msv4',fixture.save]]) });
  const api=game.api; api.restoreActiveMatch(); api.resumeLive();
  const simulation=api.M.simulation, controller=api.careerControl(api.M);
  const player=controller.team.players.find(candidate=>candidate.id===fixture.player.id);
  const defender=simulation.teams.find(team=>team!==controller.team).players.find(candidate=>candidate.id===fixture.defender.id);
  return { game, api, simulation, controller, player, defender };
}

module.exports={ bergkampCareer, restoreBergkampCareer };
