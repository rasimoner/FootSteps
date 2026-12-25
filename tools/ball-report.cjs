/* How the drawn ball and the legs near it go together: how often and how deep a leg goes into the ball while somebody has
   it at his feet, and whether a foot is on it when it turns.
     npm run sim:ball-report -- [output.json] [--seconds=75] [--view=<another checkout>]
   `--view` draws the same stretches as another version does, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { loadStrikeGame } = require('./strike-report/game-bundle.cjs');
const { seededRandom } = require('./strike-report/seeded-random.cjs');
const { recordStretch } = require('./foot-report/match-stretch.cjs');
const { recordDribble, turningStick, straightStick } = require('./ball-report/dribble-run.cjs');
const { drawBall, drawBallAgain } = require('./ball-report/drawn-ball.cjs');
const { readTouches } = require('./ball-report/touches.cjs');

const SECONDS = 75, SHOWN_AGAIN = 'turning', AGAIN_EVERY_SECONDS = 10, option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];

const STRETCHES = {
  turning: (api, seconds) => recordDribble(api, { seconds, stick: turningStick(seededRandom(4)) }),
  straight: (api, seconds) => recordDribble(api, { seconds, stick: straightStick() }),
  walking: (api, seconds) => recordDribble(api, { seconds, stick: straightStick({ strength: 0.35 }) }),
  sprinting: (api, seconds) => recordDribble(api, { seconds, stick: straightStick({ run: true }) }),
  manager: (api, seconds) => recordStretch(api, { mode: 'manager', seed: 1, skipSeconds: 20, seconds }),
  player: (api, seconds) => recordStretch(api, { mode: 'player', seed: 3, skipSeconds: 20, seconds }),
};

async function report() {
  const api = await loadStrikeGame(), view = path.resolve(option('view') ?? path.join(__dirname, '..')), seconds = Number(option('seconds') ?? SECONDS), output = {};
  for (const [name, record] of Object.entries(STRETCHES)) output[name] = readTouches(await drawBall(record(api, seconds), { api, view }));
  const ends = Array.from({ length: Math.floor(seconds / AGAIN_EVERY_SECONDS) }, (_, index) => (index + 1) * AGAIN_EVERY_SECONDS);
  output.slowMotion = readTouches(await drawBallAgain(STRETCHES[SHOWN_AGAIN](api, seconds), { api, view, ends }));
  console.table(output);
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
