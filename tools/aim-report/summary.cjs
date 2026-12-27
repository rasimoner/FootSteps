const { pitch } = require('../../src/data/match-sim.json');

const POST_METRES = pitch.goalWidth / 2, DISTANCES = { '0-12 m': [0, 12], '12-18 m': [12, 18], '18 m +': [18, Infinity] };

const percent = (part, whole) => whole ? Number((100 * part / whole).toFixed(1)) : 0;
const total = (shots, field) => shots.reduce((sum, shot) => sum + shot[field], 0);
const share = (shots, holds) => percent(shots.filter(holds).length, shots.length);

/* Goals against the chances' expected goals, and where the thumb sent the ball. The report plays every moment many times over, so the
   goals of one moment are not independent of each other. */
function summarizeShots(shots) {
  const goals = shots.filter(({ isGoal }) => isGoal).length, xg = total(shots, 'xg'), ended = outcome => share(shots, shot => shot.outcome === outcome);
  return { shots: shots.length, xG: Number(xg.toFixed(1)), goals, 'goals / xG %': percent(goals, xg), 'aimed between the posts %': share(shots, ({ aimedRight }) => Math.abs(aimedRight) < POST_METRES),
    'on target %': share(shots, ({ onTarget }) => onTarget), 'saved %': ended('save'), 'blocked %': ended('block'), 'wide or over %': share(shots, ({ outcome }) => outcome === 'wide' || outcome === 'post') };
}

// From the side of the goal one corner is nearer to him than the other; from straight in front there is no telling.
const STRAIGHT_IN_FRONT_METRES = 2;
function cornerSeenFromHim({ from, spot }) {
  if (spot === 'centre' || Math.abs(from.right) < STRAIGHT_IN_FRONT_METRES) return null;
  return (from.right > 0) === (spot === 'right') ? 'near corner' : 'far corner';
}

const rowsBy = (shots, names, belongs) => Object.fromEntries(names.map(name => [name, summarizeShots(shots.filter(shot => belongs(shot, name)))]));

function summarizeAim(shots) {
  const aimed = shots.filter(({ spot }) => spot !== 'idle'), names = field => [...new Set(aimed.map(shot => shot[field]))];
  return {
    all: { 'thumb on the goal': summarizeShots(aimed), 'thumb off the stick': summarizeShots(shots.filter(({ spot }) => spot === 'idle')) },
    distance: rowsBy(aimed, Object.keys(DISTANCES), ({ distance }, name) => distance >= DISTANCES[name][0] && distance < DISTANCES[name][1]),
    corner: rowsBy(aimed, names('spot'), ({ spot }, name) => spot === name),
    side: rowsBy(aimed, ['near corner', 'far corner'], (shot, name) => cornerSeenFromHim(shot) === name),
    press: rowsBy(aimed, names('pressSeconds'), ({ pressSeconds }, name) => pressSeconds === name),
  };
}

module.exports = { summarizeAim, summarizeShots };
