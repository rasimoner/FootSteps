/* The flights of one first half as JSON: the part of the flight report that has a process of its own. */
const { playFirstHalf } = require('../body-report/career-half.cjs');
const { createFlightRecorder } = require('./flights.cjs');

const recorder = createFlightRecorder();
let seconds = 0;
playFirstHalf(JSON.parse(process.argv[2]), simulation => { recorder.observe(simulation); seconds = simulation.time; });
recorder.close();
process.stdout.write(JSON.stringify({ seconds, landings: recorder.landings, airPace: recorder.airPace }));
