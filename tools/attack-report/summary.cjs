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

function summarizeAttacks(matches) {
  const attacks = matches.flatMap(match => match.attacks), shots = matches.flatMap(match => match.shots), alone = shots.filter(({ isAlone }) => isAlone), through = shots.filter(({ isThrough }) => isThrough);
  const reaches = Object.entries(REACHES).map(([name, range]) => [name, reachRow(attacks.filter(({ nearest }) => isWithin(nearest, range)), matches.length)]);
  const distances = Object.entries(DISTANCES).map(([name, range]) => [name, shotRow(shots.filter(({ metres }) => isWithin(metres, range)), matches.length)]);
  return { 'how far the attacks get': Object.fromEntries([...reaches, ['all', reachRow(attacks, matches.length)]]),
    'the shots of open play': Object.fromEntries([...distances, ['all', shotRow(shots, matches.length)], ['nobody but the keeper before him', shotRow(alone, matches.length)], ['one against one', shotRow(through, matches.length)]]),
    'whoever has somebody on him': { 'every half second': helperRow(matches.flatMap(({ pressed }) => pressed), matches.length) },
    'a match, both teams': Object.fromEntries(Object.keys(matches[0].counts).map(name => [name, mean(matches.map(({ counts }) => counts[name]))])) };
}

module.exports = { summarizeAttacks };
