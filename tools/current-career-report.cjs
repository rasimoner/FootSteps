const { playCurrentCareer } = require('./current-career-report/driver.cjs');
const { summarizeCareer, summarizeTeam } = require('./current-career-report/metrics.cjs');
const { reportArms, auditCombination } = require('./current-career-report/arms.cjs');

const defaults = { audit: 100, squad: 34, attributes: 30, tactics: 12 };

function runReport(mode, options = {}) {
  if (!Object.hasOwn(defaults, mode)) throw new RangeError('Unknown report mode.');
  const count = options.count ?? defaults[mode], first = options.first ?? 0;
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(first) || first < 0) throw new RangeError('Invalid match count or first fixture.');
  const arms = reportArms(mode).filter(arm => !options.arm || arm.label === options.arm);
  if (!arms.length) throw new RangeError('Unknown report arm.');
  return { engine: 'V2 career', mode, sampling: 'Current career entry and real substitutions; shape samples every 10 physical seconds. Role attribution uses recorded players and their final tactical slots.',
    units: 'Metres, actual match seconds, per-match averages. No V1 probability or coordinate thresholds.',
    arms: arms.map(arm => measureArm(arm, { ...options, count, first, mode })) };
}

function measureArm(arm, options) {
  const runs = [];
  for (let i = 0; i < options.count; i++) {
    const fixture = options.first + i, seed = 301 + fixture * 43;
    const selected = options.combos && options.mode === 'audit' ? auditCombination(i) : arm;
    const input = { ...selected, fixture, seed, minutes: options.minutes };
    runs.push(summarizeCareer(playCurrentCareer(input), input));
  }
  return { label: arm.label, matches: runs.length, user: summarizeTeam(runs, 'user'), opponent: summarizeTeam(runs, 'opponent'), runs };
}

function runCli(mode, args = process.argv.slice(2)) {
  const positional = args.filter(arg => !arg.startsWith('--'));
  const duration = args.find(arg => arg.startsWith('--minutes='));
  const arm = args.find(arg => arg.startsWith('--arm='));
  const options = { count: positional[0] == null ? undefined : Number(positional[0]), first: positional[1] == null ? 0 : Number(positional[1]),
    combos: args.includes('--combos'), arm: arm?.slice('--arm='.length), minutes: duration ? Number(duration.split('=')[1]) : undefined };
  console.log(JSON.stringify(runReport(mode, options), null, args.includes('--json') ? 0 : 2));
}

if (require.main === module) runCli(process.argv[2], process.argv.slice(3));
module.exports = { runReport, runCli };
