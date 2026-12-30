const NEAR_METRES = 6;

function quantile(values, at) {
  if (!values.length) return null;
  const sorted = values.toSorted((left, right) => left - right), place = (sorted.length - 1) * at, below = Math.floor(place);
  return Number((sorted[below] + ((sorted[below + 1] ?? sorted[below]) - sorted[below]) * (place - below)).toFixed(2));
}

/* What nobody can explain to somebody who looks on: his man is there, the opponents are away, and still nothing happens. One who begins on the run
   has not waited at all. */
const idleOf = ({ inPlace, isClear, begins }) => Math.max(0, begins - Math.max(inPlace ?? begins, isClear));

const known = values => values.filter(value => value != null);

function restartRow(rows) {
  const inPlay = known(rows.map(row => row.inPlay)), idle = rows.map(idleOf);
  const near = known(rows.filter(({ comesFrom }) => comesFrom <= NEAR_METRES).map(row => row.inPlay));
  return { restarts: rows.length, 'taker in place s': quantile(known(rows.map(row => row.inPlace ?? row.begins)), 0.5), 'opponents away s': quantile(known(rows.map(row => row.isClear)), 0.5), 'in play s': quantile(inPlay, 0.5), 'slowest tenth s': quantile(inPlay, 0.9),
    'idle s': quantile(idle, 0.5), 'idle, slowest tenth s': quantile(idle, 0.9), 'taker near, in play s': quantile(near, 0.5) };
}

const byKind = rows => Object.fromEntries(Object.entries(Object.groupBy(rows, ({ kind }) => kind)).toSorted().map(([kind, group]) => [kind, restartRow(group)]));

function summarizeRestarts({ automatic, byHand }) {
  const { 'at once': atOnce = [], 'when he is asked': whenAsked = [] } = Object.groupBy(byHand, ({ pressed }) => pressed);
  return { 'the computer takes them': byKind(automatic), 'the player presses at once': byKind(atOnce), 'the player presses when he is asked': byKind(whenAsked) };
}

module.exports = { summarizeRestarts };
