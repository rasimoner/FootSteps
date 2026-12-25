const { releasedStrikes, rememberHeadings } = require('./angles.cjs');

const MATCH_SECONDS = 420;

/* A seven-minute match with the laboratory squads and the career rules: what Manager mode plays. */
function playAutomaticMatch(api, { seed, picture = null }) {
  const simulation = api.createSimulation({ ...api.createLabScenario({ seed }), durationSeconds: MATCH_SECONDS, workload: true });
  const strikes = [];
  picture?.begin();
  while (simulation.match.phase !== 'ended') {
    if (simulation.paused) api.resumeSimulation(simulation);
    const before = rememberHeadings(simulation), cursor = simulation.events.length;
    api.stepSimulation(simulation);
    picture?.observe(simulation);
    for (const strike of releasedStrikes(simulation, { cursor, before })) strikes.push({ ...strike, ...(picture ? { picture: picture.read(strike) } : {}) });
  }
  return { strikes, statistics: api.readSimulationStatistics(simulation), rng: simulation.rngState };
}

function balanceOf(matches) {
  const total = field => matches.reduce((sum, match) => sum + match.statistics[field], 0);
  const resolved = matches.reduce((sum, match) => sum + match.statistics.teams.reduce((count, team) => count + team.resolvedPasses, 0), 0);
  return { matches: matches.length, goals: total('goals'), shots: total('shots'), shotsOnTarget: total('shotsOnTarget'), saves: total('saves'),
    blocks: total('blocks'), xg: Number(total('xg').toFixed(2)), passes: total('passes'), passAccuracy: Number((total('completedPasses') / resolved * 100).toFixed(2)),
    dribbles: total('dribbles'), tackles: total('tackles'), fouls: total('fouls') };
}

module.exports = { playAutomaticMatch, balanceOf };
