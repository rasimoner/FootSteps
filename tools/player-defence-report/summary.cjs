const PERCENT = 100;
const share = (rows, holds) => rows.length ? Number((rows.filter(holds).length / rows.length * PERCENT).toFixed(1)) : null;
const groupBy = (rows, key) => Object.groupBy(rows, row => row[key]);
const isWon = ({ end }) => end.startsWith('won');

function duelRow(duels) {
  const pressed = duels.flatMap(({ timings }) => timings);
  return { moments: duels.length, 'won %': share(duels, isWon), 'of these by a team-mate %': share(duels, ({ end }) => end === 'won by a team-mate'), 'foul %': share(duels, ({ end }) => end === 'foul'),
    'they keep it %': share(duels, ({ end }) => end === 'they keep it'), presses: pressed.length, 'in time %': share(pressed, timing => timing === 'in time') };
}

const tackleRow = tackles => ({ tackles: tackles.length, 'won cleanly %': share(tackles, isWon), 'foul %': share(tackles, ({ end }) => end === 'foul'), 'missed %': share(tackles, ({ end }) => end === 'missed') });

function tackleRows(tackles) {
  const { 'in time': timely = [], ...others } = groupBy(tackles, 'timing');
  return { 'in time': tackleRow(timely), 'at the wrong time': tackleRow(Object.values(others).flat()), ...Object.fromEntries(Object.entries(others).map(([timing, rows]) => [`  ${timing}`, tackleRow(rows)])) };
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

const SUMMARIES = {
  duels: duels => ({ 'eight seconds against the man with the ball': Object.fromEntries(Object.entries(groupBy(duels, 'habit')).map(([habit, rows]) => [habit, duelRow(rows)])) }),
  tackles: tackles => Object.fromEntries(Object.entries(groupBy(tackles, 'button')).map(([button, rows]) => [`one press: ${button}`, tackleRows(rows)])),
  slides: slides => ({ 'a ball that comes by': slideRows(slides) }),
  wins: wins => ({ 'the ball won, and the button pressed at once': Object.fromEntries(Object.entries(groupBy(wins, 'action')).map(([action, rows]) => [action, winRow(rows)])) }),
  halves: halves => ({ 'whole first halves, the second man called': Object.fromEntries(Object.entries(groupBy(halves, 'use')).map(([use, rows]) => [use, halfRow(rows)])) }),
  passes: passes => ({ 'after their pass, stick pushed': { all: passRow(passes) } }),
};

const summarizePlayerDefence = measured => Object.assign({}, ...Object.entries(measured).map(([kind, rows]) => SUMMARIES[kind](rows)));

module.exports = { summarizePlayerDefence };
