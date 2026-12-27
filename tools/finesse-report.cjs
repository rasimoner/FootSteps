/* What comes of a placed shot at each corner in the scenes of the preview in which only the keeper stands before the player, beside an
   ordinary one: from many moments of the run, with three presses and many throws of the dice.
   Only shots from inside the box count.
     npm run sim:finesse-report -- [output.json] [--seeds=20] [--first=0] [--view=<another checkout>]
   `--first` starts the dice elsewhere, to ask the same about throws nobody has tuned anything on. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { summarizeFinesse } = require('./finesse-report/summary.cjs');

const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1] ?? usual;
const SCENES = ['one-on-one', 'choose-your-corner'], MOMENTS_SECONDS = [0.2, 0.5, 0.8, 1.1, 1.4, 1.7, 2, 2.3, 2.6, 2.9, 3.2];

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), seeds = Number(option('seeds', '20')), first = Number(option('first', '0'));
  const jobs = SCENES.flatMap(scene => MOMENTS_SECONDS.map(afterSeconds => ({ view, scene, afterSeconds, seeds, first })));
  const shots = (await measureInProcesses(path.join(__dirname, 'finesse-report/shoot.cjs'), jobs)).flat(), rows = summarizeFinesse(shots);
  for (const table of Object.values(rows)) console.table(table);
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ seeds, first, rows }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
