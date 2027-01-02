/* How often a foot or a knee twitches, that is leaps for one picture and goes on as before: of the man with the ball and of
   everybody else, live and in the goal replay, at 1.0 and in matches that are played faster.
     npm run sim:twitch-report -- [output.json] [--seconds=30] [--speeds=1.25,1.75] [--view=<another checkout>]
   `--view` draws the same stretches as another version does, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { loadStrikeGame } = require('./strike-report/game-bundle.cjs');
const { recordStretch } = require('./foot-report/match-stretch.cjs');
const { readTwice } = require('./twitch-report/stretch-twitches.cjs');
const { STRETCHES, SECONDS } = require('./twitch-report/stretches.cjs');

const option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];

async function report() {
  const api = await loadStrikeGame(), view = path.resolve(option('view') ?? path.join(__dirname, '..')), seconds = Number(option('seconds') ?? SECONDS), speeds = [1, ...(option('speeds') ?? '1.25').split(',').filter(Boolean).map(Number)], output = {};
  for (const [name, stretches] of Object.entries(STRETCHES)) {
    const recorded = stretches.map(stretch => recordStretch(api, { ...stretch, seconds }));
    for (const speed of speeds) {
      const { live, again } = await readTwice(recorded, { view, speed });
      Object.assign(output, { [`${name}, ${speed}x live`]: live, [`${name}, ${speed}x goal replay`]: again });
    }
  }
  for (const who of ['carrier', 'others']) {
    console.log(`\n${who}`);
    console.table(Object.fromEntries(Object.entries(output).map(([name, summary]) => [name, summary[who]])));
  }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
