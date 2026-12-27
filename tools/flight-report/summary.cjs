const BOUNCED_METRES = 0.03, HIGH_FALL_METRES = 1, HARD_METRES_PER_SECOND = 15;

const percent = (part, whole) => whole ? Number((100 * part / whole).toFixed(1)) : null;
const middle = values => values.length ? Number([...values].sort((left, right) => left - right)[Math.floor(values.length / 2)].toFixed(3)) : null;
const mean = values => values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(4)) : null;

/* What the turf did to the balls that came down on it. */
function summarizeLandings(landings) {
  const bounced = landings.filter(({ apex }) => apex > BOUNCED_METRES);
  return { landings: landings.length, 'bounced %': percent(bounced.length, landings.length), 'median fall m': middle(landings.map(({ fallMetres }) => fallMetres)),
    'median m/s downwards': middle(landings.map(({ downwards }) => downwards)), 'median rebound m': middle(landings.map(({ apex }) => apex)),
    'rebound / fall': middle(landings.map(({ apex, fallMetres }) => apex / fallMetres)), 'pace kept': middle(landings.map(({ speedBefore, speedAfter }) => speedAfter / speedBefore)) };
}

const summarizeFlights = ({ landings, airPace }) => ({
  landings: { all: summarizeLandings(landings), 'from above 1 m': summarizeLandings(landings.filter(({ fallMetres }) => fallMetres > HIGH_FALL_METRES)) },
  'pace kept in the air each step': {
    all: { steps: airPace.length, kept: mean(airPace.map(({ share }) => share)) },
    'above 15 m/s': (fast => ({ steps: fast.length, kept: mean(fast.map(({ share }) => share)) }))(airPace.filter(({ speed }) => speed > HARD_METRES_PER_SECOND)),
  },
});

module.exports = { summarizeFlights };
