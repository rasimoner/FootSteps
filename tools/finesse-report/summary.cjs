const { pitch } = require('../../src/data/match-sim.json');

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length, rounded = value => Number(value.toFixed(2));

/* What came of the shots from inside the box, by scene, kind of shot and corner. */
function summarizeFinesse(shots) {
  const groups = Map.groupBy(shots.filter(({ fromLine }) => fromLine <= pitch.penaltyDepth), ({ scene, kind, corner }) => `${scene} · ${kind} · ${corner}`), share = (group, outcome) => rounded(100 * mean(group.map(shot => Number(shot.outcome === outcome))));
  return Object.fromEntries([...groups].map(([name, group]) => [name, { shots: group.length, 'goal %': share(group, 'goal'), 'save %': share(group, 'save'), 'post %': share(group, 'post'),
    'wide %': rounded(100 * mean(group.map(({ onTarget }) => Number(!onTarget)))), metres: rounded(mean(group.map(({ metres }) => metres))), 'm/s': rounded(mean(group.map(({ pace }) => pace))),
    xg: rounded(mean(group.map(({ xg }) => xg))), 'bends m': rounded(mean(group.map(({ bend }) => bend))) }]));
}

module.exports = { summarizeFinesse };
