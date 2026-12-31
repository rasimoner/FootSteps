const { clock } = require('../../src/data/match-sim.json');

const PERCENT = 100, MIDDLE_SPEEDS = [3, 5], LONG_SECONDS = 0.4, WELL_BEFORE_SECONDS = 0.2;
const WITHOUT_A_PRESS = ['only steers at the ball', 'does nothing'], A_PERSON = 'presses 0.35 s after the ring, the stick a little off';
const share = (rows, holds) => rows.length ? Number((rows.filter(holds).length / rows.length * PERCENT).toFixed(1)) : null;
const groupBy = (rows, key) => Object.groupBy(rows, row => row[key]);
const isWon = ({ end }) => end.startsWith('won');

function duelRow(duels) {
  const pressed = duels.flatMap(({ timings }) => timings);
  return { moments: duels.length, 'won %': share(duels, isWon), 'of these by a team-mate %': share(duels, ({ end }) => end === 'won by a team-mate'), 'foul %': share(duels, ({ end }) => end === 'foul'),
    'they keep it %': share(duels, ({ end }) => end === 'they keep it'), presses: pressed.length, 'in time %': share(pressed, timing => timing === 'in time') };
}

const fingerRow = runs => ({ moments: runs.length, 'won %': share(runs, isWon), 'foul %': share(runs, ({ end }) => end === 'foul') });

function openingRow(runs) {
  const openings = runs.flatMap(row => row.openings), seconds = openings.map(({ steps }) => steps * clock.stepSeconds).toSorted((left, right) => left - right);
  return { openings: openings.length, 'median s': Number(seconds[Math.floor(seconds.length / 2)]?.toFixed(1)), '0.4 s or longer %': share(seconds, long => long >= LONG_SECONDS), 'the ring is there before it %': share(openings, ({ toldSteps }) => toldSteps > 0),
    'at least 0.2 s before %': share(openings, ({ toldSteps }) => toldSteps * clock.stepSeconds >= WELL_BEFORE_SECONDS) };
}

const ringRow = runs => { const rings = runs.flatMap(row => row.rings); return { 'lights up': rings.length, 'nothing comes of it %': share(rings, isTrue => !isTrue) }; };

// How long an opening lasts can only be seen where nobody puts his foot in.
function fingerSummary(fingers) {
  const byFinger = groupBy(fingers, 'finger'), rows = (names, summarize) => Object.fromEntries(names.filter(name => byFinger[name]).map(name => [name, summarize(byFinger[name])]));
  return { 'eight seconds by what the ring says': rows(Object.keys(byFinger), fingerRow), 'the openings': rows(WITHOUT_A_PRESS, openingRow), 'the ring': rows([...WITHOUT_A_PRESS, A_PERSON], ringRow) };
}

const tackleRow = tackles => ({ tackles: tackles.length, 'won cleanly %': share(tackles, isWon), 'foul %': share(tackles, ({ end }) => end === 'foul'), 'missed %': share(tackles, ({ end }) => end === 'missed') });

function tackleRows(tackles) {
  const { 'in time': timely = [], ...others } = groupBy(tackles, 'timing'), wrong = Object.values(others).flat();
  return { 'in time': tackleRow(timely), 'at the wrong time': tackleRow(wrong), 'at the wrong time, and nothing opens within 0.3 s': tackleRow(wrong.filter(({ opensSoon }) => !opensSoon)), ...Object.fromEntries(Object.entries(others).map(([timing, rows]) => [`  ${timing}`, tackleRow(rows)])) };
}

const handsOffRow = runs => ({ moments: runs.length, 'won %': share(runs, isWon), 'foul %': share(runs, ({ end }) => end === 'foul'), 'tackles in eight seconds': mean(runs, 'tackles') });

const chaseRow = chases => ({ balls: chases.length, 'he has it %': share(chases, ({ end }) => end === 'he has it'), 'they have it %': share(chases, ({ end }) => end === 'they have it'), 'runs past it %': share(chases, ({ end }) => end === 'runs past it') });

function chaseRows(chases) {
  const [slowest, fastest] = MIDDLE_SPEEDS, isMiddling = ({ speed }) => speed >= slowest && speed < fastest;
  return Object.fromEntries(Object.entries(groupBy(chases, 'hand')).flatMap(([hand, rows]) => [[hand, chaseRow(rows)], [`${hand}, a ball of ${slowest} to ${fastest} m/s`, chaseRow(rows.filter(isMiddling))]]));
}

const slideRow = slides => ({ balls: slides.length, 'slides %': share(slides, ({ hasSlid }) => hasSlid), 'gets a leg to it %': share(slides, ({ hasBall }) => hasBall), 'foul %': share(slides, ({ isFoul }) => isFoul), 'they have it after all %': share(slides, ({ theyKeepIt }) => theyKeepIt) });

function slideRows(slides) {
  return Object.fromEntries(Object.entries(groupBy(slides, 'what')).flatMap(([what, rows]) => [[`${what}, he slides`, slideRow(rows.filter(({ button }) => button))], [`${what}, he lets it be`, slideRow(rows.filter(({ button }) => !button))]]));
}

const passRow = passes => ({ passes: passes.length, 'the best man in hand after 0.3 s %': share(passes, ({ isBest }) => isBest), 'was the best before %': share(passes, ({ wasBest }) => wasBest), 'another man in hand %': share(passes, ({ hasChanged }) => hasChanged), 'who runs away from it %': share(passes.filter(({ hasChanged }) => hasChanged), ({ goesWrong }) => goesWrong),
  'a team-mate 5 m nearer when it has come %': share(passes.filter(({ isFar }) => isFar != null), ({ isFar }) => isFar) });

function winRow(wins) {
  const seconds = wins.map(row => row.seconds ?? Infinity).toSorted((left, right) => left - right), at = share => seconds[Math.floor((seconds.length - 1) * share)];
  return { wins: wins.length, 'median s': at(0.5), 'slowest tenth s': at(0.9), 'not at all %': share(wins, row => row.seconds == null) };
}

const mean = (rows, key) => Number((rows.reduce((sum, row) => sum + row[key], 0) / rows.length).toFixed(2));

function halfRow(halves) {
  const theirMinutes = halves.reduce((sum, { theirSeconds }) => sum + theirSeconds, 0) / 60, theirShots = halves.reduce((sum, row) => sum + row.theirShots, 0);
  return { halves: halves.length, 'our shots': mean(halves, 'shots'), 'their shots': mean(halves, 'theirShots'), 'their shots for a minute with the ball': Number((theirShots / theirMinutes).toFixed(2)),
    'fitness left': mean(halves, 'fitness'), 'fitness of the most tired': mean(halves, 'mostTired') };
}

const matchRow = matches => ({ matches: matches.length, conceded: mean(matches, 'conceded'), scored: mean(matches, 'scored'), 'their shots': mean(matches, 'theirShots'), 'our fouls': mean(matches, 'fouls') });

const SUMMARIES = {
  duels: duels => ({ 'eight seconds against the man with the ball': Object.fromEntries(Object.entries(groupBy(duels, 'habit')).map(([habit, rows]) => [habit, duelRow(rows)])) }),
  fingers: fingerSummary,
  'hands-off': runs => ({ 'eight seconds in which the player does nothing about it': Object.fromEntries(Object.entries(groupBy(runs, 'hand')).map(([hand, rows]) => [hand, handsOffRow(rows)])) }),
  'loose-balls': chases => ({ 'a ball that nobody has': chaseRows(chases) }),
  tackles: tackles => Object.fromEntries(Object.entries(groupBy(tackles, 'button')).map(([button, rows]) => [`one press: ${button}`, tackleRows(rows)])),
  slides: slides => ({ 'a ball that comes by': slideRows(slides) }),
  wins: wins => ({ 'the ball won, and the button pressed at once': Object.fromEntries(Object.entries(groupBy(wins, 'action')).map(([action, rows]) => [action, winRow(rows)])) }),
  halves: halves => ({ 'whole first halves, the second man called': Object.fromEntries(Object.entries(groupBy(halves, 'use')).map(([use, rows]) => [use, halfRow(rows)])) }),
  matches: matches => ({ 'whole matches, by who defends for the user': Object.fromEntries(Object.entries(groupBy(matches, 'hand')).map(([hand, rows]) => [hand, matchRow(rows)])) }),
  passes: passes => ({ 'after their pass, stick pushed': { all: passRow(passes) } }),
};

const summarizePlayerDefence = measured => Object.assign({}, ...Object.entries(measured).map(([kind, rows]) => SUMMARIES[kind](rows)));

module.exports = { summarizePlayerDefence };
