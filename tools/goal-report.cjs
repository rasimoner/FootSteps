/* What is shown after a goal, from the ball in the net to the end of the replay: for how long, whether the scorer, the pass and the ball were
   to be seen, and how everybody moved. Plays the real show over the goals of many matches of both modes.
     npm run sim:goal-report -- <folder for the goals> [output.json] [--matches=40] [--size=844x390]
   Goals that are in the folder already are not played again. */
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { celebrations, summarizeGoals, summarizeShots } = require('./goal-report/summary.cjs');

const run = promisify(execFile), MEASURE = path.join(__dirname, 'goal-report/measure.cjs'), LARGEST_OUTPUT = 1e8, PARTS = 16;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const [folder, destination] = process.argv.slice(2).filter(argument => !argument.startsWith('--')), [width, height] = option('size', '844x390').split('x').map(Number);
  if (!folder) throw new Error('say in which folder the goals are, or are to be kept');
  if (!fs.existsSync(folder)) await measureAll(['manager', 'player'].flatMap(mode => Array.from({ length: Number(option('matches', '40')) }, (_, index) => ({ job: 'record', folder, mode, seed: index + 1 }))));
  const goals = (await measureAll(Array.from({ length: PARTS }, (_, part) => ({ job: 'show', folder, part, parts: PARTS, size: { width, height } })))).flat();
  const output = { all: summarizeGoals(goals), shots: summarizeShots(goals), celebrations: celebrations(goals.filter(({ conceded }) => !conceded)), theirCelebrations: celebrations(goals.filter(({ conceded }) => conceded)) };
  for (const table of Object.values(output)) console.table(table);
  if (destination) fs.writeFileSync(destination, JSON.stringify({ ...output, goals }, null, 1) + '\n');
}

async function measureAll(jobs) {
  const waiting = [...jobs], results = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) results.push(await measure(waiting.shift())); }));
  return results;
}

async function measure(job) {
  const { stdout } = await run(process.execPath, [...process.execArgv, MEASURE, JSON.stringify(job)], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

report().catch(error => { console.error(error); process.exitCode = 1; });
