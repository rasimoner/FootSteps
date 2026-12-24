const { angleTable } = require('./angles.cjs');

const LARGE_TURN_DEGREES = 60;
const NOT_KICKED = ['keeperThrow'], NOT_TIMED = ['kickoff', 'keeperThrow', 'keeperPunt'];

function quantile(values, share) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted.length ? Number(sorted[Math.floor((sorted.length - 1) * share)].toFixed(3)) : null;
}

const spread = values => ({ count: values.length, p10: quantile(values, 0.1), median: quantile(values, 0.5), p90: quantile(values, 0.9), maximum: quantile(values, 1) });

/* Release to contact, on the picture's clock. Strikes that need a large turn first are listed on their own. */
function releaseTable(strikes) {
  const table = {};
  for (const type of ['pass', 'shot']) {
    const chosen = strikes.filter(strike => strike.type === type && strike.releaseSeconds != null && !NOT_TIMED.includes(strike.group));
    const large = strike => (strike.turnDegrees ?? strike.degrees) > LARGE_TURN_DEGREES;
    table[type] = spread(chosen.filter(strike => !large(strike)).map(strike => strike.releaseSeconds));
    table[`${type}, large turn`] = spread(chosen.filter(large).map(strike => strike.releaseSeconds));
  }
  return table;
}

function pictureTable(strikes) {
  const table = {};
  for (const type of ['pass', 'shot']) {
    const pictures = strikes.filter(strike => strike.type === type && strike.picture && !NOT_KICKED.includes(strike.group)).map(strike => strike.picture);
    table[`${type}: boot to ball at contact (m)`] = spread(pictures.map(picture => picture.distance));
    table[`${type}: boot drawn back behind the ball (m)`] = spread(pictures.map(picture => picture.swing));
    table[`${type}: boot movement in the last picture (m)`] = spread(pictures.map(picture => picture.jump));
  }
  return table;
}

module.exports = { angleTable, releaseTable, pictureTable };
