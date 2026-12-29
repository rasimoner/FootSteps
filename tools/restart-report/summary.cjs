const NEAR_METRES = 6;

function quantile(values, at) {
  if (!values.length) return null;
  const sorted = values.toSorted((left, right) => left - right), place = (sorted.length - 1) * at, below = Math.floor(place);
  return Number((sorted[below] + ((sorted[below + 1] ?? sorted[below]) - sorted[below]) * (place - below)).toFixed(2));
}

const known = values => values.filter(value => value != null);

function restartRow(rows) {
  const inPlay = known(rows.map(row => row.inPlay)), idle = known(rows.map(row => row.inPlace == null ? null : row.inPlay - row.inPlace));
  const near = known(rows.filter(({ comesFrom }) => comesFrom <= NEAR_METRES).map(row => row.inPlay));
  return { restarts: rows.length, 'taker in place s': quantile(known(rows.map(row => row.inPlace)), 0.5), 'in play s': quantile(inPlay, 0.5), 'slowest tenth s': quantile(inPlay, 0.9),
    'idle after he is there s': quantile(idle, 0.5), 'idle, slowest tenth s': quantile(idle, 0.9), 'taker near, in play s': quantile(near, 0.5) };
}

const byKind = rows => Object.fromEntries(Object.entries(Object.groupBy(rows, ({ kind }) => kind)).toSorted().map(([kind, group]) => [kind, restartRow(group)]));

function summarizeRestarts({ automatic, byHand }) {
  const { 'at once': atOnce = [], 'when he is asked': whenAsked = [] } = Object.groupBy(byHand, ({ pressed }) => pressed);
  return { 'the computer takes them': byKind(automatic), 'the player presses at once': byKind(atOnce), 'the player presses when he is asked': byKind(whenAsked) };
}

module.exports = { summarizeRestarts };
