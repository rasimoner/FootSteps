/* What happens in a few whole career matches, both teams together, as JSON: the part of the balance report that has a process of its
   own. */
const path = require('node:path');
const { playCurrentCareer } = require('../current-career-report/driver.cjs');

const EVENTS = { offsides: 'offside', crosses: 'cross', corners: 'corner', headers: 'aerialContact', looseBalls: 'looseBall', wide: 'wide', keeperClaims: 'keeperClaim' };

const { first, count, view, tactics } = JSON.parse(process.argv[2]);
process.stdout.write(JSON.stringify(Array.from({ length: count }, (_, index) => {
  const { simulation } = playCurrentCareer({ fixture: first + index, seed: first + index, root: path.join(view, 'src'), userTactics: tactics });
  return countedIn(simulation);
})));

function countedIn({ statistics, events }) {
  const teams = Object.values(statistics.teams), names = Object.keys(teams[0]).filter(name => typeof teams[0][name] === 'number');
  const happened = type => events.filter(event => event.type === type).length;
  return { ...Object.fromEntries(names.map(name => [name, teams.reduce((sum, team) => sum + team[name], 0)])),
    ...Object.fromEntries(Object.entries(EVENTS).map(([name, type]) => [name, happened(type)])),
    penalties: events.filter(({ type, penaltyPending }) => type === 'foul' && penaltyPending).length, heelPasses: events.filter(({ type, strike }) => type === 'pass' && strike?.technique === 'heel').length,
    userGoals: statistics.teams.user.goals, opponentGoals: statistics.teams.opponent.goals };
}
