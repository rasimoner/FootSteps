const round = (value, digits = 2) => value == null || !Number.isFinite(value) ? null : Number(value.toFixed(digits));
const percent = (part, whole) => whole ? round(100 * part / whole, 1) : null, share = (runs, holds) => percent(runs.filter(holds).length, runs.length);

// One that never came counts as later than all the others.
function quantile(values, at) {
  const sorted = values.map(value => value ?? Infinity).toSorted((left, right) => left - right);
  return sorted.length ? round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * at))]) ?? 'never' : null;
}

function summarizeTurns(runs) {
  const kept = runs.filter(({ isKept }) => isKept), of = name => kept.map(run => run[name]);
  return { runs: runs.length, 'speed m/s': quantile(runs.map(({ speed }) => speed), 0.5), 'kept 2 s': kept.length, '70% again s': quantile(of('againSeconds'), 0.5), 'slowest tenth': quantile(of('againSeconds'), 0.9), 'faces s': quantile(of('faceSeconds'), 0.5),
    'slides s': quantile(of('slideSeconds'), 0.5), 'slides, worst tenth': quantile(of('slideSeconds'), 0.9), 'slides, longest': quantile(of('slideSeconds'), 1), 'ball farthest m': quantile(of('farthestBall'), 0.5), 'ball farthest, tenth': quantile(of('farthestBall'), 0.9), 'ball usually m': quantile(of('usualBall'), 0.5), 'touches a second': quantile(of('touchesPerSecond'), 0.5), 'top speed': quantile(of('topSpeed'), 0.5), 'to an opponent %': share(runs, ({ isLost }) => isLost), 'within 2 s %': share(runs, ({ isKept }) => !isKept) };
}

function summarizeTouches(runs) {
  return { touches: runs.length, 'off within s': quantile(runs.map(({ goSeconds }) => goSeconds), 0.5), 'slowest tenth': quantile(runs.map(({ goSeconds }) => goSeconds), 0.9), 'ball off the way deg': quantile(runs.map(({ offDegrees }) => offDegrees), 0.5), 'rolled that way m': quantile(runs.map(({ rolledSoon }) => rolledSoon), 0.5),
    'clean %': share(runs, ({ isClean }) => isClean), 'to an opponent %': share(runs, ({ isLost }) => isLost), 'ball farthest, tenth': quantile(runs.map(({ farthestBall }) => farthestBall), 0.9) };
}

const summarizeMoves = runs => ({ moves: runs.length, 'done %': share(runs, ({ isDone }) => isDone), 'past him %': share(runs, ({ became }) => became === 'past'), 'lost %': share(runs, ({ became }) => became === 'lost'), 'past him and his after 3 s %': share(runs, ({ became, isKept }) => became === 'past' && isKept), 'fell for it %': share(runs, ({ isFooled }) => isFooled), 'seconds': quantile(runs.filter(({ seconds }) => seconds).map(({ seconds }) => seconds), 0.5), 'fouled %': share(runs, ({ isFouled }) => isFouled) });

const rows = (runs, groups, summarize) => Object.fromEntries(Object.entries(groups).map(([name, belongs]) => [name, summarize(runs.filter(belongs))]));
const groupsOf = (runs, nameOf) => Object.fromEntries([...new Set(runs.map(nameOf))].toSorted().map(name => [name, run => nameOf(run) === name]));

const PRESSED_METRES = 2, HARD_PASS = 10, SKILLED = 70;
const SUMMARIES = {
  turns: runs => ({ turns: rows(runs, groupsOf(runs, ({ pace, turn }) => `${pace} ${String(Math.abs(turn)).padStart(3, '0')}`), summarizeTurns), 'both paces': rows(runs, groupsOf(runs, ({ turn }) => String(Math.abs(turn)).padStart(3, '0')), summarizeTurns) }),
  touches: runs => ({ 'first touch, the way shown from the way the ball comes': rows(runs, groupsOf(runs, ({ shown }) => String(Math.abs(shown)).padStart(3, '0')), summarizeTouches),
    'first touch': rows(runs, { all: () => true, 'opponent under 2 m': ({ pressedMetres }) => pressedMetres < PRESSED_METRES, 'opponent farther': ({ pressedMetres }) => pressedMetres >= PRESSED_METRES, 'hard pass': ({ speed }) => speed >= HARD_PASS, 'softer pass': ({ speed }) => speed < HARD_PASS, 'skilled': ({ skill }) => skill >= SKILLED, 'less skilled': ({ skill }) => skill < SKILLED }, summarizeTouches) }),
  moves: runs => ({ 'moves in time and not': rows(runs, groupsOf(runs, ({ kind, timing }) => `${kind} ${timing}`), summarizeMoves), moves: rows(runs, groupsOf(runs, ({ kind, distance }) => `${kind} at ${distance} m`), summarizeMoves) }),
};

const summarize = runs => Object.assign({}, ...Object.entries(runs).map(([kind, of]) => SUMMARIES[kind](of)));

module.exports = { summarize, summarizeTurns, summarizeTouches, summarizeMoves };
