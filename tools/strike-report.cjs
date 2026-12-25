/* How strikes leave the foot: the angle between body and ball, the wait between the button and the contact, the
   distance between the drawn boot and the ball, and the match totals a strike change must not disturb.
     npm run sim:strike-report -- [output.json] [--balance-matches=50]
   Each section is a process of its own, so the whole report takes as long as its slowest section. */
const fs = require('node:fs');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { loadStrikeGame } = require('./strike-report/game-bundle.cjs');
const { playAutomaticMatch, balanceOf } = require('./strike-report/automatic-matches.cjs');
const { playKeyboardMatch } = require('./strike-report/player-match.cjs');
const { drillStrikes } = require('./strike-report/keyboard-drill.cjs');
const { createContactPicture } = require('./strike-report/contact-picture.cjs');
const { angleTable, releaseTable, pictureTable } = require('./strike-report/summary.cjs');

const ANGLE_MATCHES = 20, PLAYER_MATCHES = 12, DRILL_STRIKES = 200, BALANCE_MATCHES = 50;
const seeds = count => Array.from({ length: count }, (_, index) => index + 1);
const option = name => process.argv.find(argument => argument.startsWith(`--${name}=`))?.split('=')[1];

const SECTIONS = {
  async manager(api) {
    const picture = await createContactPicture(api);
    const strikes = seeds(ANGLE_MATCHES).flatMap(seed => playAutomaticMatch(api, { seed, picture }).strikes);
    return { angles: angleTable(strikes), picture: pictureTable(strikes) };
  },
  async player(api) {
    const picture = await createContactPicture(api);
    return playerTables(seeds(PLAYER_MATCHES).flatMap(seed => playKeyboardMatch(api, { seed, picture }).strikes).filter(strike => strike.manual));
  },
  async drill(api) {
    const picture = await createContactPicture(api);
    return playerTables(['pass', 'shot'].flatMap(type => drillStrikes(api, { type, count: DRILL_STRIKES, picture })));
  },
  async balance(api) {
    const count = Number(option('balance-matches') ?? BALANCE_MATCHES);
    return { total: balanceOf(seeds(count).map(seed => playAutomaticMatch(api, { seed }))) };
  },
};

const playerTables = strikes => ({ angles: angleTable(strikes), release: releaseTable(strikes), picture: pictureTable(strikes) });

async function report() {
  const names = Object.keys(SECTIONS), results = await Promise.all(names.map(measureInOwnProcess));
  const output = Object.fromEntries(names.map((name, index) => [name, results[index]]));
  for (const [section, tables] of Object.entries(output)) {
    for (const [name, table] of Object.entries(tables)) { console.log(`\n${section}: ${name}`); console.table(table); }
  }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n');
}

async function measureInOwnProcess(name) {
  const parameters = [...process.execArgv, __filename, `--section=${name}`, ...process.argv.slice(2).filter(argument => argument.startsWith('--'))];
  const { stdout } = await promisify(execFile)(process.execPath, parameters);
  return JSON.parse(stdout);
}

async function measureSection(name) {
  process.stdout.write(JSON.stringify(await SECTIONS[name](await loadStrikeGame())));
}

if (require.main === module) {
  const section = option('section');
  (section ? measureSection(section) : report()).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { report };
