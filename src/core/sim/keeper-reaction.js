import { effectiveCareerKeeperSkill } from './career-attributes.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationShotGoalProjection } from './shot-trajectory.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import { predictSimulationBall } from './ball-physics.js';
import { activeScorpionPlan, evaluateScorpionContact, planSimulationScorpion } from './keeper-scorpion.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { comesIntoArms, fieldSideOf, foreseeKeeperMeeting, handsPlane, isInsideHisArms, noteKeeperMeeting } from './keeper-meeting.js';
import { isKeeperDown } from './keeper-fall.js';
import { cornerOf, expectationSeconds } from './keeper-memory.js';
import { divesEarly, wrongSide } from './keeper-early-dive.js';
import { readShot } from './keeper-reading.js';
import { keeperBodyReach, keeperReachDifficulty, simulationShotKeeperReach } from './keeper-reach.js';

const settings = MATCH_SIM_DATA.goalkeeper;

export function armSimulationKeepers(simulation) {
  const shot = simulation.ball.shot;
  for (const team of simulation.teams) {
    if (team.id === shot.teamId) continue;
    const keeper = team.players.find(player => player.slot === 'GK' && !player.sentOff);
    if (keeper) armKeeper(simulation, keeper, { struckAt: simulation.events[shot.eventIndex].strike ? simulation.events[shot.eventIndex].time : simulation.time });
  }
}

/* A shot that comes off somebody on its way and still goes in: he has to see that first. Before he has moved he looks where it goes now, a little
   later than for one that comes straight; once he has thrown himself to the one side, or lies there beaten by one from right before him, he
   cannot get to the other any more. */
export function seeDeflection(simulation, struckAt) {
  const { ball } = simulation, event = simulation.events[ball.shot.eventIndex], team = simulation.teams.find(({ id }) => id !== ball.shot.teamId);
  const keeper = team.players.find(player => player.slot === 'GK' && player.keeper.shotIndex === ball.shot.eventIndex), arrival = simulationShotGoalProjection(simulation);
  // From right before the line it is in at once.
  if (!keeper || !arrival || event.keeper.scorpion) return;
  if (struckAt < keeper.keeper.reactionAt && !isKeeperDown(keeper)) { delete event.keeper; armKeeper(simulation, keeper, { struckAt, isDeflected: true }); return; }
  event.keeper.misled = (arrival.position.y - keeper.position.y) * (keeper.keeper.target.y - keeper.position.y) < 0;
}

function armKeeper(simulation, keeper, { struckAt, isDeflected = false }) {
  if (keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return;
  const { ball } = simulation, event = simulation.events[ball.shot.eventIndex], arrival = simulationShotGoalProjection(simulation) ?? ball;
  const isSet = keeper.keeper.setSeconds >= settings.setSeconds;
  const { delay, ...read } = reactionTo(simulation, keeper, { event, arrival, isSet, isDeflected }), target = read.early === 'wrong' ? wrongSide(keeper, arrival.position) : arrival.position;
  keeper.keeper = { ...keeper.keeper, shotIndex: ball.shot.eventIndex, reactionAt: struckAt + delay,
    launchPosition: { ...keeper.position }, launchMode: keeper.keeper.mode, target: { ...target, height: arrival.height }, mode: 'reacting' };
  event.keeper = { set: isSet, reactionSeconds: delay, distance: pointDistance(ball.position, keeper.position),
    lateralDistance: Math.abs(arrival.position.y - keeper.position.y), contact: false, saved: false, ...read };
  const scorpion = isDeflected ? null : planSimulationScorpion(simulation, keeper, event);
  if (scorpion) event.keeper.scorpion = scorpion;
  else foreseeKeeperMeeting(simulation, keeper, struckAt);
}

function reactionTo(simulation, keeper, { event, arrival, isSet, isDeflected }) {
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const seconds = settings.reactionMinimum + (1 - reflexes) * settings.reactionSkillSeconds + (isSet ? 0 : settings.unsetDelay);
  if (!usesCareerGameplayRules(simulation)) return { delay: seconds };
  const corner = cornerOf(arrival.position, fieldSideOf(simulation, keeper)), { seconds: readingSeconds, ...seen } = readShot(simulation, keeper, arrival), early = isDeflected ? null : divesEarly(simulation, keeper);
  const delay = seconds + expectationSeconds(simulation, { fromId: event.fromId, corner }) + caughtMovingSeconds(keeper, arrival.position) + readingSeconds + changeSeconds({ early, isDeflected });
  return { delay: Math.max(MATCH_SIM_DATA.clock.stepSeconds / 2, delay), ...seen, ...(corner ? { corner } : {}), ...(early ? { early } : {}) };
}

function changeSeconds({ early, isDeflected }) {
  if (isDeflected) return KEEPER_DECISIONS.deflected.laterSeconds;
  return early ? -KEEPER_DECISIONS.early.soonerSeconds : 0;
}

// A keeper whom the shot catches on the move has to stop himself first, the more so when the ball goes the other way.
function caughtMovingSeconds({ position, velocity }, arrival) {
  const { delaySecondsPerSpeed, maximumDelaySeconds, wrongFootedShare } = SAVES.caughtMoving, speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= settings.setSpeed) return 0;
  const isWrongFooted = velocity.y * (arrival.y - position.y) < 0;
  return Math.min(maximumDelaySeconds, delaySecondsPerSpeed * speed * (isWrongFooted ? wrongFootedShare : 1));
}

export function keeperShotContact(simulation, motion) {
  const shot = simulation.ball.shot;
  if (!shot || shot.saved || hasThrownHimself(simulation, shot)) return null;
  const team = simulation.teams.find(candidate => candidate.id !== shot.teamId);
  const keeper = team.players.find(player => player.slot === 'GK' && !player.sentOff);
  if (!keeper || keeper.keeper.shotIndex !== shot.eventIndex) return null;
  const crossing = crossingAtKeeper(simulation, keeper, motion);
  if (!crossing) return null;
  const contact = evaluateKeeperContact(simulation, keeper, crossing), next = { touching: motion.after, time: motion.startTime + motion.seconds, position: keeper.position };
  noteArrival(simulation, keeper, crossing);
  if (meetsShots(simulation)) noteKeeperMeeting(simulation, keeper, !contact && comesIntoArms(simulation, keeper, next) ? next : crossing);
  return contact;
}

// He goes for a shot once: after that he is on his way to the grass, with the ball behind him.
const hasThrownHimself = ({ events }, { eventIndex }) => events[eventIndex].keeper?.meeting?.landing != null;

// The part of this stretch of its way after which the ball is where he meets it.
function crossingAtKeeper(simulation, keeper, motion) {
  const previous = keeperSegmentStart(simulation, keeper, motion), planes = [previous, keeper.position].map(({ x }) => activeScorpionPlan(simulation, keeper) ? x : handsPlane(simulation, keeper, x));
  const dx = motion.after.position.x - motion.before.position.x - planes[1] + planes[0];
  if (!dx) return null;
  // From between his hands and his body it is at him at once.
  const fraction = isInsideHisArms({ from: motion.before.position.x, plane: planes[0], body: previous.x }) ? 0 : (planes[0] - motion.before.position.x) / dx;
  if (fraction < 0 || fraction > 1) return null;
  const position = { x: previous.x + (keeper.position.x - previous.x) * fraction, y: previous.y + (keeper.position.y - previous.y) * fraction };
  return { touching: predictSimulationBall(motion.before, fraction * motion.seconds), time: motion.startTime + fraction * motion.seconds, fraction, position };
}

function noteArrival(simulation, keeper, { touching, time, position }) {
  const event = simulation.events[simulation.ball.shot.eventIndex], reach = simulationShotKeeperReach(simulation, keeper, { time, position });
  Object.assign(event.keeper, { arrival: true, requiredExtension: Math.max(0, Math.abs(touching.position.y - position.y) - keeperBodyReach(keeper)),
    extension: reach.horizontal - keeperBodyReach(keeper),
    availableReach: reach.horizontal, timeToKeeper: time - event.time });
}

const meetsShots = simulation => usesCareerGameplayRules(simulation) && !simulation.events[simulation.ball.shot.eventIndex].keeper.scorpion;

function evaluateKeeperContact(simulation, keeper, geometry) {
  const cue = activeScorpionPlan(simulation, keeper);
  if (cue) return evaluateScorpionContact(cue, keeper, geometry);
  if (keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return null;
  return evaluateKeeperReach(simulation, keeper, geometry);
}

function evaluateKeeperReach(simulation, keeper, { touching, time, fraction, position }) {
  const { reach, difficulty } = keeperReachDifficulty(simulation, keeper, { touching, time, position });
  if (difficulty > 1 || touching.height > reach.vertical) return null;
  return { kind: 'keeper', player: keeper, fraction: clampSimValue(fraction, 0, 1), touching, time, difficulty, keeperPosition: position, ...(reach.movementSpent == null ? {} : { movementSpent: reach.movementSpent }) };
}

function keeperSegmentStart(simulation, keeper, motion) {
  const runtime = simulationRuntime(simulation), index = runtime.players.indexOf(keeper);
  const elapsed = 1 - motion.seconds / MATCH_SIM_DATA.clock.stepSeconds;
  const x = runtime.previousPositions[index * 2], y = runtime.previousPositions[index * 2 + 1];
  return { x: x + (keeper.position.x - x) * elapsed, y: y + (keeper.position.y - y) * elapsed };
}
