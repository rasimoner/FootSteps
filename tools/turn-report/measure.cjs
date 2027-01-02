/* Measures the runs of one save, or the sudden turns of one career match, and writes them out as JSON: the part of the turn
   report that has a process of its own. */
const { recordBreakaway, recordTurnRound, DIRECTIONS } = require('./breakaway.cjs');
const { openCarrierView } = require('./drawn-carrier.cjs');
const { readRun } = require('./left-behind.cjs');
const { recordSuddenTurns } = require('./sudden-turns.cjs');

const RUN_SECONDS = 3.5, FIRST_SECONDS = 1.2, TURNS = [2, -3, 4]; // eighths of a full turn
const everyWay = record => Array.from({ length: DIRECTIONS }, (_, direction) => record(direction));

const RECORDS = {
  rests: ({ save, paces, rests }) => rests.flatMap(restSeconds => paces.flatMap(pace => everyWay(direction => ({ save, restSeconds, pace, direction, ...recordBreakaway(save, { restSeconds, direction, pace, runSeconds: RUN_SECONDS }) })))),
  turns: ({ save, paces }) => TURNS.flatMap(turned => paces.flatMap(pace => everyWay(direction => ({ save, pace, direction, turned, ...recordTurnRound(save, { firstSeconds: FIRST_SECONDS, direction, turned, pace, runSeconds: RUN_SECONDS }) })))),
  manager: ({ fixture }) => recordSuddenTurns(fixture).map(turn => ({ fixture, ...turn })),
};

async function measure(job) {
  const draw = await openCarrierView(job.view), runs = [];
  for (const { frames, ...run } of RECORDS[job.of](job).filter(({ turn }) => turn != null)) runs.push({ ...run, speed: job.speed, ...readRun((await draw({ frames, carrierId: run.carrierId, speed: job.speed })).filter(({ time }) => time >= run.setsOffAt), run.course) });
  return runs;
}

measure(JSON.parse(process.argv[2])).then(runs => process.stdout.write(JSON.stringify(runs)), error => { console.error(error); process.exitCode = 1; });
