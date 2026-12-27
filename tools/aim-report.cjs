/* Where the player's own shots go when he points at the goal, and what comes of them: from the same moments of career matches, with
   the thumb on the left, the middle and the right of the goal and off the stick, and with a short, a middling and a long press of
   the real shot button.
     npm run sim:aim-report -- [output.json] [--fixtures=12] [--first=0] [--view=<another checkout>] [--shots]
   `--view` asks another version about the same matches, for a before and after; `--shots` writes every single shot down as well. Every
   match has a process of its own. */
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { summarizeAim } = require('./aim-report/summary.cjs');

const run = promisify(execFile), PLAY_HALF = path.join(__dirname, 'aim-report/play-half.cjs'), LARGEST_OUTPUT = 1e8;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), first = Number(option('first', '0')), fixtures = Number(option('fixtures', '12'));
  const shots = await shootFromAll(Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view }))), summary = summarizeAim(shots);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary, ...(process.argv.includes('--shots') ? { shots } : {}) }, null, 1) + '\n');
}

async function shootFromAll(jobs) {
  const waiting = [...jobs], halves = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) halves.push(await playHalf(waiting.shift())); }));
  return halves.flat();
}

async function playHalf(job) {
  const { stdout } = await run(process.execPath, [...process.execArgv, PLAY_HALF, JSON.stringify(job)], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

report().catch(error => { console.error(error); process.exitCode = 1; });
