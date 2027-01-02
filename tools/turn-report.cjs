/* Whether the ball turns with the man who has it: how long it is drawn behind him when he runs off after a rest, turns
   round on the run, or does so in a match nobody steers, and whether a foot sends it every new way it goes.
     npm run sim:turn-report -- [output.json] [--of=rests,turns,manager] [--saves=<of the preview page>] [--paces=walk,sprint]
       [--rests=0.5,1.3] [--fixtures=24] [--speeds=1,1.25,1.75] [--view=<another checkout>]
   `--speeds` are how many seconds of the match pass in one on the clock. `--view` draws the same runs as another version does, for a before and after. Every save and every match is measured in
   a process of its own, a few at a time. */
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { summarizeRuns } = require('./turn-report/left-behind.cjs');

const run = promisify(execFile), MEASURE = path.join(__dirname, 'turn-report/measure.cjs'), LARGEST_OUTPUT = 1e8, DEGREES = 180 / Math.PI;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual, listed = (name, usual) => option(name, usual).split(',');

const saves = () => listed('saves', 'turn-with-ball,under-pressure,shield-the-ball,run-stop-turn,shot,heel-pass,running-pass,shoulder-to-shoulder');

const JOBS = {
  rests: () => saves().map(save => ({ save, paces: listed('paces', 'walk,jog,sprint'), rests: listed('rests', '0.5,1.3').map(Number) })),
  turns: () => saves().map(save => ({ save, paces: listed('paces', 'jog,sprint') })),
  manager: () => Array.from({ length: Number(option('fixtures', '24')) }, (_, fixture) => ({ fixture })),
};

const speeds = () => listed('speeds', '1').map(Number);

const between = (least, most) => ({ turn }) => turn * DEGREES >= least && turn * DEGREES < most, atPace = wanted => ({ pace }) => pace === wanted, all = () => true;
const GROUPS = {
  rests: { all, walk: atPace('walk'), jog: atPace('jog'), sprint: atPace('sprint'), 'below 60 degrees': between(0, 60), '60 to 120': between(60, 120), 'above 120': between(120, 181) },
  turns: { all, jog: atPace('jog'), sprint: atPace('sprint'), '90 degrees': between(0, 100), 'above 90': between(100, 181), 'from under-pressure': ({ save }) => save === 'under-pressure' },
  manager: { all, 'an opponent at him': ({ isPressed }) => isPressed },
};

const eachSpeed = () => Object.fromEntries(speeds().map(wanted => [`played at ${wanted}`, ({ speed }) => speed === wanted]));

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), output = {};
  for (const of of listed('of', 'rests,turns,manager')) {
    const runs = await measureAll(speeds().flatMap(speed => JOBS[of]().map(job => ({ of, view, speed, ...job }))));
    output[of] = { groups: Object.fromEntries(Object.entries({ ...GROUPS[of], ...eachSpeed() }).map(([name, belongs]) => [name, summarizeRuns(runs.filter(belongs))])), runs };
    console.log(`\n${of}`);
    console.table(output[of].groups);
  }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

async function measureAll(jobs) {
  const waiting = [...jobs], runs = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) runs.push(...await measure(waiting.shift())); }));
  return runs;
}

async function measure(job) {
  const { stdout } = await run(process.execPath, [...process.execArgv, MEASURE, JSON.stringify(job)], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

report().catch(error => { console.error(error); process.exitCode = 1; });
