/* How the player defends with the man in his hand: from moments of career matches in which the opponent has the ball he plays on by the real
   stick and buttons, the way a beginner does and the way somebody does who watches the ball.
     npm run sim:player-defence-report -- [output.json] [--fixtures=8] [--first=0] [--kinds=duels,fingers,hands-off,loose-balls,tackles,slides,passes,wins,halves,matches] [--view=<another checkout>] [--played=<another checkout>] [--runs]
   `duels`: eight seconds against the man with the ball, by habit. `fingers`: the same by people who press when they see the ring, on time, late and a little off, or all the time. `hands-off`: the same while he
   lets go of the stick or leads somebody else. `loose-balls`: he steers at a ball that nobody has. `tackles`: one press from wherever a team-mate is within reach, in time or not.
   `slides`: one press of the slide, at the man, at a ball he has pushed ahead and at his pass. `passes`: whom he has in his hand a moment after
   their pass. `wins`: how soon the first pass and the first run leave after the ball is his. `halves`: whole first halves with the second man
   called never, always and now and then; only versions with a button that stays lit play them, so it has to be asked for. `matches`:
   whole matches defended by a person, by nobody and by the computer, and what they concede; to be asked for as well. `--view` asks another version, for a before and after; with `--played` it plays on
   from the moments of that version's matches. `--runs` writes every single run down as well. Every match has a process of its own. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizePlayerDefence } = require('./player-defence-report/summary.cjs');

const PLAY_HALF = path.join(__dirname, 'player-defence-report/play-half.cjs');
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), played = path.resolve(option('played', view)), kinds = option('kinds', 'duels,fingers,hands-off,loose-balls,tackles,slides,passes,wins').split(',');
  const first = Number(option('first', '0')), fixtures = Number(option('fixtures', '8'));
  const halves = await measureInProcesses(PLAY_HALF, Array.from({ length: fixtures }, (_, index) => ({ fixture: first + index, view, played, kinds })));
  const runs = Object.fromEntries(kinds.map(kind => [kind, halves.flatMap(half => half[kind])])), summary = summarizePlayerDefence(runs);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, fixtures, ...summary, ...(process.argv.includes('--runs') ? { runs } : {}) }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
