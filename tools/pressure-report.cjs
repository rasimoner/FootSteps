/* What becomes of a user who stands on the ball and touches nothing: how long it stays his, and how near the opponents
   come to him meanwhile.
     npm run sim:pressure-report -- [output.json] [--starts=30] [--first=0] [--seconds=20] [--view=<another checkout>]
   `--starts` moments of career matches are watched, from match `--first` on; `--view` asks the same moments of another
   version, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { watchStandingCarriers } = require('./pressure-report/standing-carrier.cjs');

const option = (name, otherwise) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const NEAR_METRES = 1.5, WANTED = { from: 3, to: 6 }, OUTCOMES = ['lost', 'fouled', 'fouls', 'stopped', 'kept'];

const percent = (part, whole) => Math.round(100 * part / whole);
const quantile = (values, share) => values.toSorted((left, right) => left - right)[Math.floor(share * (values.length - 1))];

function summarize(watched) {
  const seconds = watched.map(start => start.seconds), pictures = watched.flatMap(({ near }) => near);
  return { starts: watched.length, ...Object.fromEntries(OUTCOMES.map(outcome => [outcome, watched.filter(start => start.outcome === outcome).length])),
    medianSeconds: Number(quantile(seconds, 0.5).toFixed(1)), [`${WANTED.from}-${WANTED.to} s %`]: percent(seconds.filter(value => value >= WANTED.from && value <= WANTED.to).length, seconds.length),
    'one at him %': percent(pictures.filter(([first]) => first <= NEAR_METRES).length, pictures.length), 'two at him %': percent(pictures.filter(([, second]) => second <= NEAR_METRES).length, pictures.length) };
}

const watched = watchStandingCarriers({ starts: Number(option('starts', 30)), first: Number(option('first', 0)), seconds: Number(option('seconds', 20)), view: path.resolve(option('view', path.join(__dirname, '..'))) });
console.table({ 'idle stick': summarize(watched) });
const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
if (destination) fs.writeFileSync(destination, JSON.stringify(watched, null, 2) + '\n');
