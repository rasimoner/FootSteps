/* What both keepers do in one first half, as JSON: the part of the keeper report that has a process of its own. */
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { crossesOf, deliveriesOf, shotsOf } = require('./deeds.cjs');
const { duelWatcher } = require('./duels.cjs');

const { fixture, view } = JSON.parse(process.argv[2]), duels = duelWatcher();
let last;
playFirstHalf({ fixture, view }, simulation => { duels.watch(simulation); last = simulation; });
process.stdout.write(JSON.stringify({ crosses: crossesOf(last), deliveries: deliveriesOf(last), shots: shotsOf(last), duels: duels.duels }));
