/* How bodies and boots meet in career matches: how often two men come closer than their bodies let them, and whether a
   boot is on the ball when it goes to the other team.
     npm run sim:body-report -- [output.json] [--fixtures=6] [--first=0] [--draw=40] [--view=<another checkout>]
   `--view` asks the same first halves of another version, for a before and after; `--draw` is how many changes of hands
   are drawn. */
const fs = require('node:fs');
const path = require('node:path');
const { playFirstHalf } = require('./body-report/career-half.cjs');
const { createMeetings, summarizeMeetings } = require('./body-report/meetings.cjs');
const { createChangedHands } = require('./body-report/changed-hands.cjs');
const { readBoots, summarizeBoots } = require('./body-report/boot-on-ball.cjs');

const option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];
const FIXTURES = 6, DRAWN = 40;

function playHalf({ fixture, view }) {
  const bodies = createMeetings();
  let hands = null;
  playFirstHalf({ fixture, view }, (simulation, api) => {
    hands ??= createChangedHands(api.captureSimulationFrame);
    bodies.observe(simulation);
    hands.observe(simulation);
  });
  return { meetings: bodies.meetings, seconds: bodies.seconds, changes: hands.changes };
}

async function report() {
  const view = path.resolve(option('view') ?? path.join(__dirname, '..')), first = Number(option('first') ?? 0), fixtures = Number(option('fixtures') ?? FIXTURES);
  const halves = Array.from({ length: fixtures }, (_, index) => playHalf({ fixture: first + index, view })), changes = halves.flatMap(half => half.changes);
  const bodies = summarizeMeetings(halves.flatMap(half => half.meetings), halves.reduce((sum, half) => sum + half.seconds, 0));
  const drawn = await readBoots(changes.slice(0, Number(option('draw') ?? DRAWN)), { view }), boots = { changesPerHalf: changes.length / fixtures, ...summarizeBoots(drawn) };
  console.table({ bodies });
  console.table({ boots });
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ bodies, boots, drawn }, null, 2) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
