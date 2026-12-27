/* Whether keepers and defenders watch the ball: how far they are turned away from it while the other team has it and when a shot is
   struck, in the engine and as they are drawn, how far a neck is turned, and whether a glove or a boot is at the ball when it is saved.
     npm run sim:watch-report -- [output.json] [--fixtures=6] [--first=0] [--view=<another checkout>]
   `--view` asks another version about the same matches, for a before and after. Every match has a process of its own, a few at a
   time. */
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { summarizeDrawnLooks, summarizeDrawnShots, summarizeLooks, summarizeSaves, summarizeShots, summarizeStretches } = require('./watch-report/summary.cjs');

const run = promisify(execFile), MEASURE = path.join(__dirname, 'watch-report/measure.cjs'), LARGEST_OUTPUT = 1e9, SECONDS_PER_MINUTE = 60;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), first = Number(option('first', '0'));
  const halves = await measureAll(Array.from({ length: Number(option('fixtures', '6')) }, (_, index) => ({ fixture: first + index, view })));
  const all = name => halves.flatMap(half => half[name]), looks = role => halves.flatMap(({ kept }) => kept[role]);
  const output = {
    minutes: halves.reduce((sum, { seconds }) => sum + seconds, 0) / SECONDS_PER_MINUTE,
    engine: Object.fromEntries(['keeper', 'marker', 'near'].map(role => [role, summarizeLooks(looks(role))])),
    keeperTurnedAway: summarizeStretches(all('away')), shots: summarizeShots(all('shots')),
    drawnShots: summarizeDrawnShots(all('drawnShots')), drawnSaves: summarizeSaves(all('drawnShots')), drawnDefenders: summarizeDrawnLooks(all('drawnLooks')), saves: all('drawnShots').filter(({ gapMetres }) => gapMetres != null),
  };
  console.log(`${output.minutes.toFixed(1)} minutes of open play`);
  for (const name of ['engine', 'keeperTurnedAway', 'shots', 'drawnShots', 'drawnSaves', 'drawnDefenders']) { console.log(`\n${name}`); console.table(output[name]); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

async function measureAll(jobs) {
  const waiting = [...jobs], halves = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) halves.push(await measure(waiting.shift())); }));
  return halves;
}

async function measure(job) {
  const { stdout } = await run(process.execPath, [...process.execArgv, MEASURE, JSON.stringify(job)], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

report().catch(error => { console.error(error); process.exitCode = 1; });
