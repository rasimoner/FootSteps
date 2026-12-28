/* How the player's man runs with the ball: from moments of career matches he turns sharply, takes a pass the way the stick shows, and runs
   at a defender with one of his moves.
     npm run sim:dribble-report -- [output.json] [--fixtures=8] [--first=0] [--kinds=turns,touches,moves] [--view=<another checkout>] [--played=<another checkout>] [--runs]
   `--view` asks another version, for a before and after; with `--played` it plays on from the moments of that version's matches. `--runs`
   writes every single run down as well. Every match has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarize } = require('./dribble-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'dribble-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), played = path.resolve(option('played', view)), kinds = option('kinds', 'turns,touches,moves').split(',');
  const first = Number(option('first', '0')), fixtures = Number(option('fixtures', '8'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view, played, kinds })));
  const runs = Object.fromEntries(kinds.map(kind => [kind, halves.flatMap(half => half[kind])])), summary = summarize(runs);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary, ...(process.argv.includes('--runs') ? { runs } : {}) }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
