/* How the teams defend: how level the back line is, who looks after the men in the box, who is at the man with the ball and behind the
   one who presses him, whether the posts and the penalty spot are manned when a cross may come, and what a team does when it has lost
   the ball.
     npm run sim:defence-report -- [output.json] [--fixtures=8] [--first=0] [--view=<another checkout>]
   `--view` asks another version about the same matches, for a before and after; `--first` starts at another match, to ask about matches
   nothing was tuned on. Every match has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeDefence } = require('./defence-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'defence-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), first = Number(option('first', '0')), fixtures = Number(option('fixtures', '8'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view })));
  const summary = summarizeDefence({ shape: halves.flatMap(({ shape }) => shape), crosses: halves.flatMap(({ crosses }) => crosses), losses: halves.flatMap(({ losses }) => losses) });
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
