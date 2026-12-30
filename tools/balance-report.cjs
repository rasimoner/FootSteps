/* What happens in a career match on average, both teams together, and what changed since another version.
     npm run sim:balance-report -- [output.json] [--matches=1200] [--first=10000] [--view=<another checkout>] [--before=<an earlier output.json>] [--tactics=<JSON of the user's tactics>]
   A match takes two seconds or so; every process plays a handful of them. With `--before` the two are set side by side: what moved by
   more than a tenth, and surely not by chance, is marked. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { compareBalance, summarizeBalance } = require('./balance-report/summary.cjs');

const PLAY_MATCHES = path.join(__dirname, 'balance-report/play-matches.cjs'), MATCHES_A_PROCESS = 10;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + '--='.length) ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), matches = Number(option('matches', '1200')), first = Number(option('first', '10000')), tactics = JSON.parse(option('tactics', '{}'));
  const starts = Array.from({ length: Math.ceil(matches / MATCHES_A_PROCESS) }, (_, index) => index * MATCHES_A_PROCESS);
  const jobs = starts.map(start => ({ first: first + start, count: Math.min(MATCHES_A_PROCESS, matches - start), view, tactics }));
  const summary = summarizeBalance((await measureInProcesses(PLAY_MATCHES, jobs)).flat()), before = option('before');
  console.table(before ? compareBalance(JSON.parse(fs.readFileSync(before, 'utf8')).summary, summary) : summary);
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, matches, tactics, summary }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
