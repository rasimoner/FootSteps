/* What comes of the player's taps for a ball in the air, as JSON: the part of the player's report that has a process of its own. The computer plays the match,
   and whenever the user's team has sent a cross the player has it: he touches nothing until the ball is as far off as a person would press at, then taps
   Shoot and shows a corner. */
const path = require('node:path');
const { clock } = require('../../src/data/match-sim.json');
const { asked: { timing } } = require('../../src/data/aerial-play.json');
const { loadGame } = require('../../tests/support/game.cjs');
const { configureCareer, resumeCareer } = require('../current-career-report/driver.cjs');
const { leapWatcher } = require('./leaps.cjs');
const { seededRandom } = require('../strike-report/seeded-random.cjs');

const SHOWN_EVERY_STEPS = Math.round(10 / clock.stepSeconds), LONGEST_STEPS = Math.round(4 / clock.stepSeconds), CORNER_AHEAD = 0.3;
const FIRST_TOUCHES = ['aerialContact', 'firstTouch', 'block', 'foul', 'save', 'keeperClaim', 'keeperPunch', 'offside'];

if (require.main === module) {
  const { first, count, view, offSeconds } = JSON.parse(process.argv[2]);
  process.stdout.write(JSON.stringify(Array.from({ length: count }, (_, index) => playMatch(first + index, { view, offSeconds })).flat()));
}

/* `offSeconds` is how far a finger is from the right moment at most, too early or too late. */
function playMatch(fixture, { view, offSeconds }) {
  const { api, run } = loadGame({ quiet: true, root: path.join(view, 'src') }), random = seededRandom(fixture), crosses = [];
  configureCareer({ api, run }, { fixture, seed: fixture });
  const draws = () => ({ pressesAt: timing.leadSeconds + (random() * 2 - 1) * offSeconds, y: random() < 0.5 ? -1 : 1 });
  while (!api.M.finished) {
    resumeCareer(api);
    playOn(api, () => crosses.push(tapAtCross(api, draws())));
    const { simulation } = api.M;
    api.M.simulationPlayback = api.createSimulationPlayback(simulation);
    api.synchronizeExperimentalMatch({ time: simulation.time, frame: api.captureSimulationFrame(simulation), forcePlayers: true });
  }
  return crosses;
}

function playOn(api, answerCross) {
  const { simulation } = api.M, { match } = simulation, { half } = match;
  let answered = null;
  for (let steps = 0; steps < SHOWN_EVERY_STEPS && !simulation.paused && match.phase !== 'ended' && match.half === half; steps++) {
    const { flight } = simulation.ball;
    if (flight?.cross && flight.teamId === 'user' && answered !== flight.eventIndex) { answered = flight.eventIndex; answerCross(); }
    else api.stepSimulation(simulation);
  }
}

function tapAtCross(api, { pressesAt, y }) {
  api.setCareerControl(api.M, true);
  const { simulation: { events, ball: { flight: { crossEventIndex } } } } = api.M, session = api.careerControl(api.M), from = events.length, leaps = leapWatcher(from);
  const tapper = playCross(api, session, { pressesAt, corner: { x: CORNER_AHEAD * session.team.direction, y }, watch: leaps.watch });
  api.setCareerControl(api.M, false);
  return { isCorner: events[crossEventIndex]?.restartKind === 'corner', tapped: tapper != null, leaps: leaps.balls, ...outcomeOf(events.slice(from), tapper) };
}

// Gives the man whom his tap was for, null when nobody of his could have been there.
function playCross(api, session, { pressesAt, corner, watch }) {
  const { simulation } = api.M, { eventIndex } = simulation.ball.flight, isOn = ({ flight, shot }) => flight?.eventIndex === eventIndex || !!shot;
  let tapper = null;
  const play = input => { api.stepDerby(session, input); watch(simulation); };
  for (let step = 0; step < LONGEST_STEPS && isOn(simulation.ball); step++) {
    if (tapper != null) { play(corner); continue; }
    const taps = secondsTo(api, session.selectedId) <= pressesAt;
    play(taps ? { ...corner, tapped: { action: 'shot', count: 1, secondsAgo: 0 } } : {});
    if (taps) tapper = session.airRequest?.playerId ?? session.selectedId;
  }
  return tapper;
}

// How long until his head, or else his boot, can be at the ball. One who is up for it already has made up his mind about that.
function secondsTo(api, playerId) {
  const { simulation } = api.M, man = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === playerId), { leap } = man.duel;
  return leap ? leap.contactAt - simulation.time : (api.headMeeting(man, simulation.ball) ?? api.meetingInTheAir(simulation, man))?.seconds ?? Infinity;
}

/* What came of it: `by` is him, or whatever else has come first. */
function outcomeOf(events, tapper) {
  const touch = events.find(({ type }) => FIRST_TOUCHES.includes(type)), isAcrobatic = events.some(({ type }) => type.endsWith('Preparation'));
  if (touch?.type !== 'aerialContact' || touch.fromId !== tapper) return { by: touch?.type ?? 'nobody', isAcrobatic };
  return { by: 'him', kind: touch.kind, result: touch.result, timing: touch.timing, isGoal: events.some(({ type }) => type === 'goal'), isAcrobatic };
}

module.exports = { outcomeOf };
