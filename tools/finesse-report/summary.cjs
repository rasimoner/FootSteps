const { pitch } = require('../../src/data/match-sim.json');

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length, rounded = value => Number(value.toFixed(2));

const CLOSE_METRES = 12;

/* What came of the shots from inside the box, by scene, kind of shot and corner, and the same by how far from the goal they were. */
function summarizeFinesse(shots) {
  const inside = shots.filter(({ fromLine }) => fromLine <= pitch.penaltyDepth), named = ({ scene, kind, corner }) => `${scene} · ${kind} · ${corner}`;
  return { all: summarizeBy(inside, named), distance: summarizeBy(inside, shot => `${named(shot)} · ${shot.metres < CLOSE_METRES ? 'under' : 'over'} ${CLOSE_METRES} m`) };
}

function summarizeBy(shots, nameOf) {
  const groups = Map.groupBy(shots, nameOf), share = (group, outcome) => rounded(100 * mean(group.map(shot => Number(shot.outcome === outcome))));
  return Object.fromEntries([...groups].sort(([left], [right]) => left.localeCompare(right)).map(([name, group]) => [name, { shots: group.length, 'goal %': share(group, 'goal'), 'save %': share(group, 'save'), 'post %': share(group, 'post'),
    'wide %': rounded(100 * mean(group.map(({ onTarget }) => Number(!onTarget)))), metres: rounded(mean(group.map(({ metres }) => metres))), 'm/s': rounded(mean(group.map(({ pace }) => pace))),
    xg: rounded(mean(group.map(({ xg }) => xg))), 'bends m': rounded(mean(group.map(({ bend }) => bend))) }]));
}

module.exports = { summarizeFinesse };
