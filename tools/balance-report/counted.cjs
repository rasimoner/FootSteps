const EVENTS = { offsides: 'offside', crosses: 'cross', corners: 'corner', headers: 'aerialContact', looseBalls: 'looseBall', wide: 'wide', keeperClaims: 'keeperClaim' };

// What has happened in a whole match, both teams together.
function countedIn({ statistics, events }) {
  const teams = Object.values(statistics.teams), names = Object.keys(teams[0]).filter(name => typeof teams[0][name] === 'number');
  const happened = type => events.filter(event => event.type === type).length;
  return { ...Object.fromEntries(names.map(name => [name, teams.reduce((sum, team) => sum + team[name], 0)])),
    ...Object.fromEntries(Object.entries(EVENTS).map(([name, type]) => [name, happened(type)])),
    penalties: events.filter(({ type, penaltyPending }) => type === 'foul' && penaltyPending).length, heelPasses: events.filter(({ type, strike }) => type === 'pass' && strike?.technique === 'heel').length,
    userGoals: statistics.teams.user.goals, opponentGoals: statistics.teams.opponent.goals };
}

module.exports = { countedIn };
