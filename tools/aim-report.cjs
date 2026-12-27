/* Where the player's own shots go when he points at the goal, and what comes of them: from the same moments of career matches, with
   the thumb on the left, the middle and the right of the goal and off the stick, and with a short, a middling and a long press of
   the real shot button.
     npm run sim:aim-report -- [output.json] [--fixtures=12] [--first=0] [--view=<another checkout>] [--played=<another checkout>] [--shots]
   `--view` asks another version, for a before and after. Two versions play a match differently: with `--played` both shoot from the
   moments of one version's matches. `--shots` writes every single shot down as well. Every match has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeAim } = require('./aim-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'aim-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), played = path.resolve(option('played', view));
  const first = Number(option('first', '0')), fixtures = Number(option('fixtures', '12'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view, played })));
  const shots = halves.flat(), summary = summarizeAim(shots);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary, ...(process.argv.includes('--shots') ? { shots } : {}) }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
