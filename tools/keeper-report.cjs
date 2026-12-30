/* What the keepers do: how a man who comes at one of them alone ends up, who has the crosses, what becomes of the shots from near and far and
   of those they see late, and how they start the next attack.
     npm run sim:keeper-report -- [output.json] [--fixtures=8] [--first=0] [--view=<another checkout>]
   `--view` and `--first` are those of the defence report: another version, and matches nothing was tuned on. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeKeepers } = require('./keeper-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'keeper-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), first = Number(option('first', '0')), fixtures = Number(option('fixtures', '8'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view })));
  const summary = summarizeKeepers(Object.fromEntries(['crosses', 'deliveries', 'shots', 'duels'].map(deed => [deed, halves.flatMap(half => half[deed])])));
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
