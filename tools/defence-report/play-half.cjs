/* How the teams defend in one first half, as JSON: the part of the defence report that has a process of its own. */
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { crossWatcher } = require('./crosses.cjs');
const { lossWatcher } = require('./losses.cjs');
const { shapeWatcher } = require('./shape.cjs');

const { fixture, view } = JSON.parse(process.argv[2]), shape = shapeWatcher(), crosses = crossWatcher(), losses = lossWatcher();
playFirstHalf({ fixture, view }, simulation => { shape.watch(simulation); crosses.watch(simulation); losses.watch(simulation); });
process.stdout.write(JSON.stringify({ shape: shape.moments.map(moment => ({ fixture, ...moment })), crosses: crosses.crosses, losses: losses.losses }));
