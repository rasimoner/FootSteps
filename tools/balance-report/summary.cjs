const PERCENT = 100, WORTH_EXPLAINING_PERCENT = 10, SURE_WITHIN_ERRORS = 1.96;
const rounded = (value, digits) => Number(value.toFixed(digits));

// The mean of a match and its standard error, for every number the matches were asked for.
function summarizeBalance(matches) {
  return withTackleSuccess(Object.fromEntries(Object.keys(matches[0]).map(name => {
    const values = matches.map(match => match[name]), mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const spread = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length - 1);
    return [name, { mean, error: Math.sqrt(spread / values.length) }];
  })));
}

// What share of all the tackles wins the ball. Files written before it was asked for have the two numbers it takes.
function withTackleSuccess(summary) {
  const { tackles, tacklesWon } = summary;
  if (!tackles?.mean || !tacklesWon) return summary;
  const mean = tacklesWon.mean / tackles.mean * PERCENT;
  return { ...summary, 'tacklesWon %': { mean, error: mean * Math.hypot(tackles.error / tackles.mean, tacklesWon.error / (tacklesWon.mean || 1)) } };
}

// Moved: more than a tenth, and surely not by chance.
function compareBalance(earlier, later) {
  const [before, after] = [earlier, later].map(withTackleSuccess);
  return Object.fromEntries(Object.keys(after).map(name => {
    const { mean: was, error: wasError } = before[name], { mean, error } = after[name];
    const change = (mean - was) / was * PERCENT, uncertainty = Math.hypot(error, wasError) * SURE_WITHIN_ERRORS / was * PERCENT;
    return [name, { before: rounded(was, 2), after: rounded(mean, 2), 'change %': rounded(change, 1), '±': rounded(uncertainty, 1),
      moved: Math.abs(change) > WORTH_EXPLAINING_PERCENT && Math.abs(change) > uncertainty ? 'yes' : '' }];
  }));
}

module.exports = { summarizeBalance, compareBalance };
