/* How the drawn feet stand on the grass in a whole match: how far a boot slides while it is down, how deep it goes, how
   often it jumps, and what drawing the 22 players costs.
     npm run sim:foot-report -- [output.json] [--seconds=75] [--view=<another checkout>]
   `--view` draws the same two matches as another version does, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { loadStrikeGame } = require('./strike-report/game-bundle.cjs');
const { recordStretch } = require('./foot-report/match-stretch.cjs');
const { drawStretch } = require('./foot-report/drawn-match.cjs');
const { readFeet } = require('./foot-report/stands.cjs');

const MATCHES = { manager: { seed: 1, skipSeconds: 20 }, player: { seed: 3, skipSeconds: 20 } }, SECONDS = 75;
const option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];

// One after the other: two at a time would slow each other down and spoil the cost.
async function report() {
  const api = await loadStrikeGame(), view = path.resolve(option('view') ?? path.join(__dirname, '..')), output = {};
  for (const [mode, match] of Object.entries(MATCHES)) {
    const frames = recordStretch(api, { mode, ...match, seconds: Number(option('seconds') ?? SECONDS) }), { pictures, millisecondsPerPicture } = await drawStretch(frames, { api, view });
    const { stands, picture } = readFeet(pictures);
    output[mode] = { stands, picture: { ...picture, millisecondsPerPicture: Number(millisecondsPerPicture.toFixed(2)) } };
    console.log(`\n${mode}`);
    console.table(stands);
    console.table(output[mode].picture);
  }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
