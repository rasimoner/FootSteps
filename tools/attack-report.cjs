/* What becomes of the attacks when the computer plays both teams: how far they get and what ends them, from where they shoot and what comes of it,
   and how the ones alone before the keeper do. The other way round, what becomes of the tackles, by how good a tackler it was, how often the ball is won
   back within eight seconds, and how near somebody is when a pass comes to its man.
     npm run sim:attack-report -- [output.json] [--matches=64] [--first=0] [--view=<another checkout>] [--tactics=<JSON of the user's tactics>]
   `--view` asks another version about the same matches, for a before and after; `--first` starts at another match, to ask about matches
   nothing was tuned on. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeAttacks } = require('./attack-report/summary.cjs');

const PLAY_MATCHES = path.join(__dirname, 'attack-report/play-matches.cjs'), MATCHES_A_PROCESS = 4;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + '--='.length) ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), matches = Number(option('matches', '64')), first = Number(option('first', '0')), tactics = JSON.parse(option('tactics', '{}'));
  const starts = Array.from({ length: Math.ceil(matches / MATCHES_A_PROCESS) }, (_, index) => index * MATCHES_A_PROCESS);
  const played = await measureInProcesses(PLAY_MATCHES, starts.map(start => ({ first: first + start, count: Math.min(MATCHES_A_PROCESS, matches - start), view, tactics })));
  const summary = summarizeAttacks(played.flat());
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, matches, tactics, ...summary }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
