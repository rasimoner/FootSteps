/* What the joints of the drawn legs do: in how many pictures a hip, a knee or an ankle is bent further than a man's, for how
   long at a stretch, and how often a leg is flung round between two pictures.
     npm run sim:joint-report -- [output.json] [--seconds=60] [--only=turning,tricks] [--view=<another checkout>]
   `--view` draws the same stretches as another version does, for a before and after. */
const fs = require('node:fs');
const path = require('node:path');
const { loadStrikeGame } = require('./strike-report/game-bundle.cjs');
const { seededRandom } = require('./strike-report/seeded-random.cjs');
const { recordStretch } = require('./foot-report/match-stretch.cjs');
const { recordDribble, turningStick, straightStick, stoppingStick } = require('./ball-report/dribble-run.cjs');
const { recordTricks } = require('./joint-report/tricks.cjs');
const { drawLegs, drawLegsAgain } = require('./joint-report/drawn-legs.cjs');
const { createJointLog } = require('./joint-report/joint-log.cjs');

const SECONDS = 60, option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];

// Each says whose legs are looked at: the man with the ball, or everybody else.
const STRETCHES = {
  turning: { carries: true, record: (api, seconds) => [recordDribble(api, { seconds, stick: turningStick(seededRandom(4)) })] },
  straight: { carries: true, record: (api, seconds) => [recordDribble(api, { seconds, stick: straightStick() })] },
  walking: { carries: true, record: (api, seconds) => [recordDribble(api, { seconds, stick: straightStick({ strength: 0.35 }) })] },
  sprinting: { carries: true, record: (api, seconds) => [recordDribble(api, { seconds, stick: straightStick({ run: true }) })] },
  stopping: { carries: true, record: (api, seconds) => [recordDribble(api, { seconds, stick: stoppingStick() })] },
  matchWithBall: { carries: true, record: matches },
  matchWithoutBall: { carries: false, record: matches },
  tricks: { carries: true, record: recordTricks },
  slowMotion: { carries: true, again: true, record: (api, seconds) => [recordDribble(api, { seconds: seconds / 4, stick: turningStick(seededRandom(4)) }), ...matches(api, seconds / 2)] },
};

function matches(api, seconds) {
  return [{ mode: 'manager', seed: 1 }, { mode: 'player', seed: 3 }].map(match => recordStretch(api, { ...match, skipSeconds: 20, seconds: seconds / 2 }));
}

async function report() {
  const api = await loadStrikeGame(), view = path.resolve(option('view') ?? path.join(__dirname, '..')), seconds = Number(option('seconds') ?? SECONDS), output = {};
  for (const name of option('only')?.split(',') ?? Object.keys(STRETCHES)) output[name] = await readStretch(STRETCHES[name], { api, view, seconds });
  console.table(output);
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

async function readStretch({ carries, again, record }, { api, view, seconds }) {
  const log = createJointLog(), draw = again ? drawLegsAgain : drawLegs;
  for (const [index, frames] of record(api, seconds).entries()) await draw(frames, { view, see: man => man.carries === carries && log.add(`${index} ${man.id}`, man) });
  return log.read();
}

report().catch(error => { console.error(error); process.exitCode = 1; });
