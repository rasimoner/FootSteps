/* What the loose ball does in the air and when it comes down, in the first halves of career matches: how many balls bounce, how high,
   and how much of its pace the air and the turf leave it.
     npm run sim:flight-report -- [output.json] [--fixtures=6] [--first=0] [--view=<another checkout>]
   `--view` asks another version about the same matches, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeFlights } = require('./flight-report/summary.cjs');

const MEASURE = path.join(__dirname, 'flight-report/measure.cjs'), SECONDS_PER_MINUTE = 60;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), first = Number(option('first', '0')), fixtures = Number(option('fixtures', '6'));
  const halves = await measureInProcesses(MEASURE, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view })));
  const all = name => halves.flatMap(half => half[name]), minutes = halves.reduce((sum, { seconds }) => sum + seconds, 0) / SECONDS_PER_MINUTE;
  const output = { first, fixtures, minutes: Number(minutes.toFixed(1)), ...summarizeFlights({ landings: all('landings'), airPace: all('airPace') }) };
  console.log(`${output.minutes} minutes`);
  for (const name of ['landings', 'pace kept in the air each step']) { console.log(`\n${name}`); console.table(output[name]); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ ...output, landingList: all('landings') }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
