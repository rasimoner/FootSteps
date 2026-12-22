// Complete a real V2 career match through the simulation, handling actual interruptions.
function playCurrentMatch(game) {
  game.run(`(()=>{let guard=0;while(!M.finished&&guard++<200){
    if(M.reason==='half')startSecondHalf();
    if(M.requiredSubstitution){const bench=eligibleSubstitutes()[0];if(bench)queueExperimentalSubstitution({outId:M.requiredSubstitution.playerId,inId:bench.id});}
    if(M.pause&&M.reason!=='half')resumeLive();
    advanceExperimentalSeconds(60);
  }if(!M.finished)throw new Error('Current match did not finish');})()`);
}
module.exports = { playCurrentMatch };
