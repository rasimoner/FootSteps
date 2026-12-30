/* How long a match stands still at a restart: until the taker is at the ball and until it is in play again, by the kind of restart, when the
   computer takes it and when the player does.
     npm run sim:restart-report -- [output.json] [--fixtures=24] [--first=0] [--view=<another checkout>] [--played=<another checkout>]
   `--view` asks another version, for a before and after; with `--played` the player takes the restarts of that version's matches. Every match
   has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeRestarts } = require('./restart-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'restart-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), played = path.resolve(option('played', view)), first = Number(option('first', '0')), fixtures = Number(option('fixtures', '24'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view, played })));
  const summary = summarizeRestarts({ automatic: halves.flatMap(({ automatic }) => automatic), byHand: halves.flatMap(({ byHand }) => byHand) });
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
