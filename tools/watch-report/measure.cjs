/* Follows the first half of one career match, draws the shots and a stretch of it, and writes both out as JSON: the part of the watch
   report that has a process of its own. */
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { createWatchers } = require('./facing.cjs');
const { createShotRecorder } = require('./recorded-shots.cjs');
const { openWatcherView } = require('./drawn-watchers.cjs');

const STRETCH = { fromSeconds: 30, toSeconds: 70 };

async function measure({ fixture, view }) {
  const watchers = createWatchers(), recorder = createShotRecorder(fixture), stretch = [];
  playFirstHalf({ fixture, view }, (simulation, api) => {
    watchers.observe(simulation);
    recorder.observe(simulation, api);
    if (simulation.time >= STRETCH.fromSeconds && simulation.time < STRETCH.toSeconds) stretch.push(JSON.parse(JSON.stringify(api.captureSimulationFrame(simulation))));
  });
  const drawn = await openWatcherView(view);
  return { seconds: watchers.seconds, kept: watchers.kept, shots: watchers.shots, away: watchers.away, drawnShots: recorder.shots.map(shot => ({ fixture, time: shot.shot.time, ...drawn.readShot(shot) })), drawnLooks: drawn.readStretch(stretch) };
}

measure(JSON.parse(process.argv[2])).then(result => process.stdout.write(JSON.stringify(result)), error => { console.error(error); process.exitCode = 1; });
