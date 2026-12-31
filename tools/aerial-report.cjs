/* What becomes of the balls in the air when the computer plays both teams: what meets them first, by how they were sent, what is struck as it comes
   and what comes of it, who wins them in the box, and how often the keeper comes for them.
     npm run sim:aerial-report -- [output.json] [--matches=64] [--first=0] [--view=<another checkout>] [--tactics=<JSON of the user's tactics>]
     npm run sim:aerial-report -- --player [output.json] [--matches=64] [--first=0] [--off=0.1]
   `--view` asks another version about the same matches, for a before and after; `--first` starts at another match, to ask about matches
   nothing was tuned on. `--player` tells instead what comes of the player's own taps: of one for every cross of his team, at most `--off` seconds from the
   right moment, and of two for balls that suit a strike with the whole body. The file of the matches also holds what `sim:balance-report` says about them, for
   its `--before`: the same matches need not be played twice. */
const fs = require('node:fs');
const path = require('node:path');
const { measureInProcesses } = require('./match-processes.cjs');
const { doubleTaps } = require('./aerial-report/player-doubles.cjs');
const { summarizeAerials, summarizeTaps } = require('./aerial-report/summary.cjs');
const { summarizeBalance } = require('./balance-report/summary.cjs');

const PLAY_MATCHES = path.join(__dirname, 'aerial-report/play-matches.cjs'), PLAYER_TAPS = path.join(__dirname, 'aerial-report/player-taps.cjs'), MATCHES_A_PROCESS = 4, DOUBLE_TAPS = 40;
const option = (name, usual) => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + '--='.length) ?? usual;

async function report() {
  const view = path.resolve(option('view', path.join(__dirname, '..'))), matches = Number(option('matches', '64')), first = Number(option('first', '0')), tactics = JSON.parse(option('tactics', '{}'));
  const starts = Array.from({ length: Math.ceil(matches / MATCHES_A_PROCESS) }, (_, index) => index * MATCHES_A_PROCESS);
  const jobs = starts.map(start => ({ first: first + start, count: Math.min(MATCHES_A_PROCESS, matches - start), view, tactics, offSeconds: Number(option('off', '0.1')) })), isPlayers = process.argv.includes('--player');
  const played = (await measureInProcesses(isPlayers ? PLAYER_TAPS : PLAY_MATCHES, jobs)).flat(), summary = isPlayers ? { ...summarizeTaps(played), 'two taps for a ball that suits it': doubleTaps(DOUBLE_TAPS) } : summarizeAerials(played);
  for (const [name, rows] of Object.entries(summary)) { console.log(`\n${name}`); console.table(rows); }
  const destination = process.argv.slice(2).find(argument => !argument.startsWith('--'));
  if (destination) fs.writeFileSync(destination, JSON.stringify({ first, matches, tactics, ...summary, ...(!isPlayers && { summary: summarizeBalance(played.map(({ counts }) => counts)) }) }, null, 1) + '\n');
}

report().catch(error => { console.error(error); process.exitCode = 1; });
