const PERCENT = 100;
const rounded = (value, digits = 2) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : null);
const share = (rows, holds) => rounded(rows.filter(holds).length / rows.length * PERCENT, 1);
const mean = values => rounded(values.reduce((sum, value) => sum + value, 0) / values.length);

// How far an attack gets, by how near the ball comes to the goal.
const REACHES = { 'nearer than 25 m': [0, 25], '25-35 m': [25, 35], '35-70 m': [35, 70], '70 m and farther': [70, Infinity] };
const DISTANCES = { '0-12 m': [0, 12], '12-18 m': [12, 18], '18 m and farther': [18, Infinity] };
const isWithin = (value, [from, to]) => value >= from && value < to;

function reachRow(attacks, matches) {
  const endsWith = kind => rounded(attacks.filter(({ end }) => end === kind).length / matches);
  return { 'a match': rounded(attacks.length / matches), shot: endsWith('shot'), tackle: endsWith('tackle'), 'pass cut out': endsWith('pass cut out'), foul: endsWith('foul'), out: endsWith('out'), 'loose ball': endsWith('loose ball'),
    offside: endsWith('offside'), 'without a pass %': share(attacks, ({ passes }) => !passes), 'passes': mean(attacks.map(({ passes }) => passes)) };
}

function shotRow(shots, matches) {
  const isGoal = ({ outcome }) => outcome === 'goal';
  return { 'a match': rounded(shots.length / matches), 'goal %': share(shots, isGoal), 'goals a match': rounded(shots.filter(isGoal).length / matches), 'xG a match': rounded(shots.reduce((sum, { xg }) => sum + xg, 0) / matches), metres: mean(shots.map(shot => shot.metres)),
    'saved %': share(shots, ({ outcome }) => outcome === 'save'), 'blocked %': share(shots, ({ outcome }) => outcome === 'block'), 'skill': mean(shots.map(({ skill }) => skill).filter(Number.isFinite)) };
}

function helperRow(moments, matches) {
  return { 'a match': rounded(moments.length / matches), 'men he can play it to': mean(moments.map(({ open }) => open)), 'none %': share(moments, ({ open }) => !open), 'two or more %': share(moments, ({ open }) => open >= 2),
    'one ahead of him %': share(moments, ({ isOneAhead }) => isOneAhead), 'somebody runs forward %': share(moments, ({ isOneRunning }) => isOneRunning) };
}

// How good a tackler he is who puts his foot in.
const TACKLERS = { 'a good tackler, 75 and more': [75, Infinity], 'one of 60 to 75': [60, 75], 'a poor one, below 60': [0, 60] };
const isWon = ({ result }) => result === 'won', SECONDS_A_MINUTE = 60;

function tackleRow(tackles, matches) {
  const aMatch = result => rounded(tackles.filter(tackle => tackle.result === result).length / matches);
  return { 'a match': rounded(tackles.length / matches), won: aMatch('won'), loose: aMatch('loose'), missed: aMatch('missed'), 'won %': share(tackles, isWon) };
}

// `facing` has the tackling of every man who stood before the ball, once a second.
function tacklerRow([from, to], { tackles, facing, matches }) {
  const his = tackles.filter(({ skill }) => isWithin(skill, [from, to])), minutes = facing.filter(skill => isWithin(skill, [from, to])).length / SECONDS_A_MINUTE;
  return { ...tackleRow(his, matches), 'a minute before the ball': rounded(his.length / minutes), 'won a minute before the ball': rounded(his.filter(isWon).length / minutes) };
}

function tackleRows(matches) {
  const [tackles, facing] = ['tackles', 'facing'].map(name => matches.flatMap(match => match[name])), kinds = ['standing', 'sliding'].map(kind => [kind, tackleRow(tackles.filter(tackle => tackle.kind === kind), matches.length)]);
  const tacklers = Object.entries(TACKLERS).map(([name, range]) => [name, tacklerRow(range, { tackles, facing, matches: matches.length })]);
  return Object.fromEntries([['all', tackleRow(tackles, matches.length)], ...kinds, ...tacklers]);
}

const regainRow = regains => ({ moments: regains.length, ...Object.fromEntries(['won', 'foul', 'stopped', 'they keep it'].map(end => [`${end} %`, share(regains, regain => regain.end === end)])) });

function receptionRow(receptions) {
  const metres = receptions.map(reception => reception.metres).toSorted((left, right) => left - right);
  return { passes: metres.length, 'nearest opponent, m': rounded(metres[Math.floor(metres.length / 2)]), 'within 2.5 m %': share(receptions, reception => reception.metres <= 2.5), 'within 4 m %': share(receptions, reception => reception.metres <= 4) };
}

function summarizeDefence(matches) {
  return { 'the tackles of both teams': tackleRows(matches),
    'eight seconds after the other team has it': { 'every second': regainRow(matches.flatMap(({ regains }) => regains)) },
    'when a pass comes to its man': { 'the first touch': receptionRow(matches.flatMap(({ receptions }) => receptions)) } };
}

function summarizeAttacks(matches) {
  const attacks = matches.flatMap(match => match.attacks), shots = matches.flatMap(match => match.shots), alone = shots.filter(({ isAlone }) => isAlone), through = shots.filter(({ isThrough }) => isThrough);
  const reaches = Object.entries(REACHES).map(([name, range]) => [name, reachRow(attacks.filter(({ nearest }) => isWithin(nearest, range)), matches.length)]);
  const distances = Object.entries(DISTANCES).map(([name, range]) => [name, shotRow(shots.filter(({ metres }) => isWithin(metres, range)), matches.length)]);
  return { 'how far the attacks get': Object.fromEntries([...reaches, ['all', reachRow(attacks, matches.length)]]),
    'the shots of open play': Object.fromEntries([...distances, ['all', shotRow(shots, matches.length)], ['nobody but the keeper before him', shotRow(alone, matches.length)], ['one against one', shotRow(through, matches.length)]]),
    'whoever has somebody on him': { 'every half second': helperRow(matches.flatMap(({ pressed }) => pressed), matches.length) },
    ...summarizeDefence(matches),
    'a match, both teams': Object.fromEntries(Object.keys(matches[0].counts).map(name => [name, mean(matches.map(({ counts }) => counts[name]))])) };
}

module.exports = { summarizeAttacks };
