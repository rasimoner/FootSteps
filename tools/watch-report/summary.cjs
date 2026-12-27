const LIMITS = [45, 90], TOUCHING_METRES = 0.03, NECK_DEGREES = 80;

function summarizeLooks(looks) {
  const still = looks.filter(({ stands }) => stands), row = list => Object.fromEntries(LIMITS.map(limit => [`over${limit}Percent`, percent(list.filter(({ degrees }) => degrees > limit).length, list.length)]));
  return { looks: looks.length, ...row(looks), standingOver90Percent: percent(still.filter(({ degrees }) => degrees > 90).length, still.length) };
}

function summarizeShots(shots) {
  const seen = shots.filter(({ degrees, isDead }) => degrees != null && !isDead);
  return { shots: seen.length, over45: seen.filter(({ degrees }) => degrees > 45).length, over90: seen.filter(({ degrees }) => degrees > 90).length, set: seen.filter(({ set }) => set).length };
}

function summarizeStretches(lengths) {
  const sorted = lengths.toSorted((left, right) => left - right), share = part => sorted.length ? round(sorted[Math.floor((sorted.length - 1) * part)]) : 0;
  return { stretches: sorted.length, medianSeconds: share(0.5), longestTenthSeconds: share(0.9), longestSeconds: share(1) };
}

// What a phone shows of the keeper when the ball is struck.
function summarizeDrawnShots(shots) {
  const looks = shots.map(({ atShot }) => atShot).filter(Boolean), over = (name, limit) => looks.filter(look => look[name] > limit).length;
  return { shots: looks.length, chestOver45: over('chest', 45), chestOver90: over('chest', 90), headOver45: over('head', 45), neckOver80: over('neck', NECK_DEGREES) };
}

function summarizeSaves(shots) {
  const gaps = shots.filter(({ gapMetres }) => gapMetres != null).map(({ gapMetres }) => gapMetres).toSorted((left, right) => left - right);
  return { saves: gaps.length, touching: gaps.filter(gap => gap <= TOUCHING_METRES).length, medianGapMetres: round(gaps[Math.floor(gaps.length / 2)] ?? 0), largestGapMetres: round(gaps.at(-1) ?? 0) };
}

// The defenders within 20 metres of the ball, picture by picture.
function summarizeDrawnLooks(looks) {
  const share = (list, name, limit) => percent(list.filter(look => look[name] > limit).length, list.length), still = looks.filter(({ stands }) => stands);
  return { looks: looks.length, headOver45Percent: share(looks, 'head', 45), headOver90Percent: share(looks, 'head', 90), standingChestOver90Percent: share(still, 'chest', 90), standingHeadOver90Percent: share(still, 'head', 90), neckOver80Percent: share(looks, 'neck', NECK_DEGREES) };
}

const round = value => Math.round(value * 100) / 100, percent = (part, whole) => whole ? round(100 * part / whole) : 0;

module.exports = { summarizeLooks, summarizeShots, summarizeStretches, summarizeDrawnShots, summarizeSaves, summarizeDrawnLooks };
