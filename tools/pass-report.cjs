/* What becomes of the player's own passes: from moments of career matches, with the thumb on a team-mate he sees on the phone, upright and
   sideways, and a short and a longer press of the real pass button; and of the passes the team gives by itself from the same moments.
     npm run sim:pass-report -- [output.json] [--fixtures=8] [--first=0] [--kinds=pass,through,cross] [--tremble=0] [--view=<another checkout>] [--played=<another checkout>] [--passes]
   `--view` asks another version, for a before and after; with `--played` it passes from the moments of that version's matches. `--tremble`
   has the thumb so many degrees beside the team-mate. `--passes` writes every single pass down as well. Every match has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarize } = require('./pass-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'pass-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), played = path.resolve(option('played', view)), kinds = option('kinds', 'pass').split(',');
  const first = Number(option('first', '0')), fixtures = Number(option('fixtures', '8')), tremble = Number(option('tremble', '0'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view, played, kinds, tremble })));
  const passes = halves.flat(), summary = summarize(passes);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, tremble, ...summary, ...(process.argv.includes('--passes') ? { passes } : {}) }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
