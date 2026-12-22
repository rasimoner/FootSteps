const { statistics } = require('../../src/data/match-sim-career.json');
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const sum = values => values.reduce((total, value) => total + value, 0);
const groups = ['GK', 'DEF', 'MID', 'ATT'];

function roleGroup(player) {
  return { keeper: 'GK', defence: 'DEF', midfield: 'MID', attack: 'ATT' }[player?.line] ?? null;
}

function playerIndex(simulation) {
  return new Map([...simulation.teams.flatMap(team => team.players), ...simulation.departed].map(player => [player.id, player]));
}

function roleCounts(events, players) {
  const rows = Object.fromEntries(['shots', 'goals', 'dribbles', 'beats', 'tackles'].map(type => [type, Object.fromEntries(groups.map(group => [group, 0]))]));
  for (const event of events) {
    const key = { shot: 'shots', goal: 'goals', dribble: 'dribbles', beat: 'beats', tackle: 'tackles' }[event.type];
    const group = roleGroup(players.get(event.fromId));
    if (key && group) rows[key][group]++;
  }
  return rows;
}

function teamMetrics(run, teamId) {
  const { simulation, baseline, samples } = run;
  const players = playerIndex(simulation);
  const events = simulation.events.filter(event => (event.teamId ?? players.get(event.fromId)?.teamId) === teamId);
  const own = [...players.values()].filter(player => player.teamId === teamId && baseline.has(player.id) && player.slot !== 'GK');
  const passes = events.filter(event => event.type === 'pass');
  const stats = simulation.statistics.teams[teamId];
  const positions = samples.filter(sample => sample.id === teamId);
  return { ...stats, goalDifference: simulation.match.score[teamId] - simulation.match.score[teamId === 'user' ? 'opponent' : 'user'],
    crosses: events.filter(event => event.type === 'cross').length,
    penaltiesConceded: simulation.events.filter(event => event.type === 'foul' && event.penaltyPending && players.get(event.fromId)?.teamId === teamId).length,
    headers: events.filter(event => event.type === 'aerialContact' && event.kind === 'header').length,
    pressingEvents: events.filter(event => event.type === 'press').length,
    longPasses: passes.filter(event => event.distance >= statistics.longPassDistance).length,
    passDistanceMetres: stats.resolvedPasses ? stats.passDistance / stats.resolvedPasses : null,
    forwardProgress: mean(passes.filter(event => event.fromPos && event.toPos && event.direction).map(event => (event.toPos.x - event.fromPos.x) * event.direction)),
    fitnessLoss: mean(own.map(player => baseline.get(player.id) - player.attributes.fitness)),
    defendingLineMetres: mean(positions.filter(p => p.defending && p.line != null).map(p => p.line)),
    widthMetres: mean(positions.map(p => p.width)),
    pressurePlayers: mean(positions.filter(p => p.defending).map(p => p.pressurePlayers)),
    distanceMetres: sum(own.map(player => player.workload.distanceMetres)),
    sprintMetres: sum(own.map(player => player.workload.sprintMetres)),
    byRole: roleCounts(events, players) };
}

function summarizeCareer(run, options) {
  return { fixture: options.fixture, seed: options.seed, starting: run.starting, matchSeconds: run.simulation.matchTime, score: run.simulation.match.score,
    user: teamMetrics(run, 'user'), opponent: teamMetrics(run, 'opponent'),
    eventCount: run.simulation.events.length, warnings: run.simulation.events.filter(event => event.type === 'foul' && event.persistentWarning).length,
    persistentCautions: run.simulation.events.filter(event => event.type === 'yellow' && event.persistentCaution).length };
}

function summarizeTeam(runs, side) {
  const rows = runs.map(run => run[side]);
  const numeric = Object.keys(rows[0]).filter(key => rows.some(row => typeof row[key] === 'number'));
  return { ...Object.fromEntries(numeric.map(key => [key, mean(rows.map(row => row[key]).filter(Number.isFinite))])),
    passAccuracy: sum(rows.map(row => row.passes)) ? sum(rows.map(row => row.completedPasses)) / sum(rows.map(row => row.passes)) : 0,
    byRole: Object.fromEntries(Object.keys(rows[0].byRole).map(key => [key, Object.fromEntries(groups.map(group => [group, mean(rows.map(row => row.byRole[key][group]))]))])) };
}

module.exports = { summarizeCareer, summarizeTeam };
