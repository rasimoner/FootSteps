const { pitch } = require('../../src/data/match-sim.json');

const FREE_METRES = 3, ALONE_METRES = 5, CROWD = 3, COVER_METRES = 12, BEFORE_THE_BOX_METRES = 30, SOON_SECONDS = 2, PERCENT = 100;
const DEPTHS = {
  all: () => true,
  'ball in the box depth': ({ ballDepth }) => ballDepth <= pitch.penaltyDepth,
  'ball before the box': ({ ballDepth }) => ballDepth > pitch.penaltyDepth && ballDepth <= BEFORE_THE_BOX_METRES,
  'ball farther': ({ ballDepth }) => ballDepth > BEFORE_THE_BOX_METRES,
};

const rounded = (value, digits = 1) => Number(value.toFixed(digits));
const share = (rows, holds) => rows.length ? rounded(rows.filter(holds).length / rows.length * PERCENT) : null;

function quantile(values, at) {
  if (values.length === 0) return null;
  const sorted = values.toSorted((left, right) => left - right), place = (sorted.length - 1) * at, below = Math.floor(place);
  return rounded(sorted[below] + ((sorted[below + 1] ?? sorted[below]) - sorted[below]) * (place - below), 2);
}

const depths = values => ({ 'spread median m': quantile(values, 0.5), 'spread worst tenth m': quantile(values, 0.9) });
const lineRow = moments => ({ moments: moments.length, ...depths(moments.map(({ spread }) => spread)) });

// Right after a loss a defender may still be on his way back, and who goes to the ball has left the line on purpose.
function lineInOrderRow(moments) {
  const settled = moments.filter(({ phase }) => phase !== 'counterpress');
  return { 'once the ball is theirs': lineRow(settled), 'and without the man at the ball': { moments: settled.length, ...depths(settled.map(({ spreadWithoutPresser }) => spreadWithoutPresser)) } };
}

function boxAndBallRow(moments) {
  const inTheBox = moments.flatMap(({ boxGaps }) => boxGaps), withCarrier = moments.filter(({ carrierGap }) => carrierGap != null);
  return { 'attackers in the box': inTheBox.length, 'free in the box %': share(inTheBox, gap => gap > FREE_METRES),
    'nobody at the carrier %': share(withCarrier, ({ carrierGap }) => carrierGap > ALONE_METRES), 'three or more at the carrier %': share(withCarrier, ({ atTheBall }) => atTheBall >= CROWD),
    'nobody behind the presser %': share(withCarrier, ({ coverGap }) => coverGap == null || coverGap > COVER_METRES) };
}

function crossRow(crosses) {
  const isManned = gap => gap <= FREE_METRES;
  return { moments: crosses.length, 'near post %': share(crosses, ({ near }) => isManned(near)), 'penalty spot %': share(crosses, ({ spot }) => isManned(spot)), 'far post %': share(crosses, ({ far }) => isManned(far)),
    'all three %': share(crosses, ({ near, spot, far }) => [near, spot, far].every(isManned)) };
}

// How a team is told to press, and the ones that play on the counter whatever they were told.
const STYLES = { all: () => true, 'presses high': ({ press }) => press === 'Yüksek', 'presses as usual': ({ press }) => press === 'Normal', 'waits deep': ({ press }) => press === 'Düşük', 'plays on the counter': ({ approach }) => approach === 'Kontra' };

function lossRow(losses) {
  const lasted = losses.filter(({ behindBall }) => behindBall != null);
  return { losses: losses.length, 'somebody at him within two seconds %': share(losses, ({ atHim }) => atHim != null && atHim <= SOON_SECONDS), 'won back %': share(losses, ({ wonBack }) => wonBack),
    'men behind the ball after four seconds': lasted.length ? rounded(lasted.reduce((sum, { behindBall }) => sum + behindBall, 0) / lasted.length) : null };
}

const byDepth = (moments, row) => Object.fromEntries(Object.entries(DEPTHS).map(([name, holds]) => [name, row(moments.filter(holds))]));

function summarizeDefence({ shape, crosses, losses }) {
  return { 'back line': byDepth(shape, lineRow), 'back line in order': lineInOrderRow(shape), 'box and ball': byDepth(shape, boxAndBallRow), 'ball where a cross comes from': { all: crossRow(crosses) },
    'after losing the ball': Object.fromEntries(Object.entries(STYLES).map(([name, holds]) => [name, lossRow(losses.filter(holds))])) };
}

module.exports = { summarizeDefence };
