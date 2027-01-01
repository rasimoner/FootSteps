const PERCENT = 100;
const rounded = (value, digits = 2) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : null);
const share = (rows, holds) => rounded(rows.filter(holds).length / rows.length * PERCENT, 1);

const PARTS = ['head', 'chest', 'thigh', 'foot', 'hands'], SOURCES = ['corner', 'cross', 'freeKick', 'throwIn', 'long pass', 'short lob', 'headed pass', 'clearance', 'punch', 'goalKick', 'punt'];
const DELIVERIES = ['corner', 'cross', 'freeKick'], CHEST_HEIGHT = 0.9;

function sourceRow(highBalls, matches) {
  return { 'a match': rounded(highBalls.length / matches), ...Object.fromEntries(PARTS.map(part => [`${part} %`, share(highBalls, ({ end }) => end === part)])),
    'nobody, on the grass %': share(highBalls, ({ end }) => end === 'grass'), 'out %': share(highBalls, ({ end }) => end === 'out'), 'over a head %': share(highBalls, ({ overAHead }) => overAHead) };
}

const isMet = ({ height }) => height >= CHEST_HEIGHT;
const kinds = names => ({ kind }) => names.includes(kind);

function strikeRow(strikes, matches) {
  const shots = strikes.filter(({ result }) => result === 'shot'), goals = shots.filter(({ outcome }) => outcome === 'goal');
  const aMatch = rows => rounded(rows.length / matches, 3), became = name => strikes.filter(({ result }) => result === name);
  return { 'a match': aMatch(strikes), shots: aMatch(shots), goals: aMatch(goals), passes: aMatch(became('pass')), clearances: aMatch(became('clearance')),
    'goal %': share(shots, ({ outcome }) => outcome === 'goal'), 'on target %': share(shots, ({ outcome }) => ['goal', 'save'].includes(outcome)) };
}

const STRIKES = { headers: ['header', 'divingHeader'], 'volleys and half volleys': ['volley', 'halfVolley'], 'bicycle kicks': ['bicycle'], 'scissor volleys': ['scissorVolley'], 'diving headers': ['divingHeader'] };

// Who has the first touch of a ball in the air before the goal that is played into there: what falls to the ground first is nobody's.
function boxRow(highBalls, matches) {
  const contested = highBalls.filter(ball => isMet(ball) && (ball.byTeamId === ball.teamId ? ball.inTheirBox : ball.inOwnBox)), field = contested.filter(({ byKeeper }) => !byKeeper), isDefended = ball => ball.byTeamId !== ball.teamId;
  return { 'a match': rounded(contested.length / matches), 'the defence %': share(contested, isDefended), 'the defence without its keeper %': share(field, isDefended) };
}

function mannerRows(strikes, matches) {
  const names = [...new Set(strikes.map(({ manner }) => manner).filter(Boolean))].toSorted();
  return Object.fromEntries(names.map(name => [name, strikeRow(strikes.filter(({ manner }) => manner === name), matches)]));
}

// One man alone, or men of both teams at each other's shoulder: whether a ball that somebody has left the ground for is touched by one of them.
function leapRow(balls, count) {
  const became = outcome => share(balls, ball => ball.outcome === outcome);
  return { balls: balls.length, 'a match': rounded(balls.length / count), 'one of them touches it %': became('them'), 'somebody else had it before %': became('before'), 'a whistle %': became('whistle'), 'nobody touches it': balls.filter(({ outcome }) => outcome === 'nobody').length, 'nobody touches it %': became('nobody') };
}

const isContested = ({ teams }) => teams.length > 1;
const leapRows = (balls, count) => ({ 'two rivals': leapRow(balls.filter(isContested), count), 'one man': leapRow(balls.filter(ball => !isContested(ball)), count), all: leapRow(balls, count) });

function summarizeAerials(matches) {
  const highBalls = matches.flatMap(match => match.highBalls), strikes = matches.flatMap(match => match.strikes), count = matches.length, deliveries = highBalls.filter(({ source }) => DELIVERIES.includes(source));
  const mean = values => rounded(values.reduce((sum, value) => sum + value, 0) / values.length, 3), names = rows => Object.keys(rows[0]);
  return { 'what meets a ball in the air first': Object.fromEntries([...SOURCES, 'all'].map(source => [source, sourceRow(highBalls.filter(ball => source === 'all' || ball.source === source), count)])),
    'balls struck out of the air': { ...Object.fromEntries(Object.entries(STRIKES).map(([name, those]) => [name, strikeRow(strikes.filter(kinds(those)), count)])) },
    'what a header is meant for': mannerRows(strikes.filter(kinds(STRIKES.headers)), count),
    'in the box': { 'who has it first': boxRow(highBalls, count) },
    'the keeper before his goal': Object.fromEntries([...DELIVERIES, 'all'].map(source => { const those = deliveries.filter(ball => source === 'all' || ball.source === source); return [source, { 'a match': rounded(those.length / count), 'has it first %': share(those, ({ end }) => end === 'hands') }]; })),
    'who leaves the ground for a header': leapRows(matches.flatMap(({ leaps }) => leaps), count),
    'in the air, a match': { 'both teams': Object.fromEntries(names(matches.map(({ incidents }) => incidents)).map(name => [name, mean(matches.map(({ incidents }) => incidents[name]))])) },
    'a match, both teams': Object.fromEntries(names(matches.map(({ counts }) => counts)).map(name => [name, mean(matches.map(({ counts }) => counts[name]))])) };
}

// A whistle, or the keeper's hands on it before, leaves the player nothing to strike.
const TAKEN_AWAY = ['foul', 'offside', 'keeperClaim', 'keeperPunch', 'save'];

function tapRow(crosses) {
  const tapped = crosses.filter(({ tapped }) => tapped), possible = tapped.filter(({ by }) => !TAKEN_AWAY.includes(by)), his = possible.filter(({ by }) => by === 'him');
  return { crosses: crosses.length, tapped: tapped.length, 'a whistle or the keeper': tapped.length - possible.length, 'he strikes it %': share(possible, ({ by }) => by === 'him'), 'at goal %': share(his, ({ result }) => result === 'shot'),
    'goal %': share(his, ({ isGoal }) => isGoal), 'acrobatic %': share(tapped, ({ isAcrobatic }) => isAcrobatic) };
}

// Of the crosses that he has tapped for: somebody goes up for it, and nobody touches it.
function tapLeapRow(crosses) {
  const tapped = crosses.filter(({ tapped: isTapped }) => isTapped), gone = tapped.filter(({ leaps }) => leaps.length), missed = gone.filter(({ leaps }) => leaps.some(({ outcome }) => outcome === 'nobody'));
  return { tapped: tapped.length, 'somebody goes up': gone.length, 'and nobody touches it': missed.length, 'nobody touches it %': share(tapped, cross => missed.includes(cross)) };
}

const summarizeTaps = crosses => ({ 'leaps for the crosses that he taps for': { all: tapLeapRow(crosses) }, 'one tap on Shoot for a cross': { corners: tapRow(crosses.filter(({ isCorner }) => isCorner)), 'open play': tapRow(crosses.filter(({ isCorner }) => !isCorner)), all: tapRow(crosses) } });

module.exports = { summarizeAerials, summarizeTaps };
