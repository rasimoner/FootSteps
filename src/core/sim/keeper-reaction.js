import { effectiveCareerKeeperSkill } from './career-attributes.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationShotGoalProjection } from './shot-trajectory.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { predictSimulationBall } from './ball-physics.js';
import { activeScorpionPlan, evaluateScorpionContact, planSimulationScorpion } from './keeper-scorpion.js';
import { clampSimValue } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { comesIntoArms, fieldSideOf, foreseeKeeperMeeting, handsPlane, isInsideHisArms, noteKeeperMeeting } from './keeper-meeting.js';
import { cornerOf, expectationSeconds } from './keeper-memory.js';
import { keeperBodyReach, keeperReachDifficulty, simulationShotKeeperReach } from './keeper-reach.js';

export function armSimulationKeepers(simulation) {
  const shot = simulation.ball.shot;
  for (const team of simulation.teams) {
    if (team.id === shot.teamId) continue;
    const keeper = team.players.find(player => player.slot === 'GK' && !player.sentOff);
    if (keeper) armKeeper(simulation, keeper);
  }
}

function armKeeper(simulation, keeper) {
  if (keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return;
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const ball = simulation.ball;
  const arrival = simulationShotGoalProjection(simulation) ?? ball, event = simulation.events[ball.shot.eventIndex], corner = usesCareerGameplayRules(simulation) ? cornerOf(arrival.position, fieldSideOf(simulation, keeper)) : null;
  const delay = settings.reactionMinimum + (1 - reflexes) * settings.reactionSkillSeconds + expectationSeconds(simulation, { fromId: event.fromId, corner })
    + (keeper.keeper.setSeconds >= settings.setSeconds ? 0 : settings.unsetDelay) + caughtMovingSeconds(simulation, keeper, arrival.position);
  const struckAt = event.strike ? event.time : simulation.time;
  keeper.keeper = { ...keeper.keeper, shotIndex: ball.shot.eventIndex, reactionAt: struckAt + delay,
    launchPosition: { ...keeper.position }, launchMode: keeper.keeper.mode, target: { ...arrival.position, height: arrival.height }, mode: 'reacting' };
  event.keeper = { set: keeper.keeper.setSeconds >= settings.setSeconds, reactionSeconds: delay,
    distance: Math.hypot(ball.position.x - keeper.position.x, ball.position.y - keeper.position.y),
    lateralDistance: Math.abs(arrival.position.y - keeper.position.y), contact: false, saved: false, ...(corner ? { corner } : {}) };
  const scorpion = planSimulationScorpion(simulation, keeper, event);
  if (scorpion) event.keeper.scorpion = scorpion;
  else foreseeKeeperMeeting(simulation, keeper, struckAt);
}

// A keeper whom the shot catches on the move has to stop himself first, the more so when the ball goes the other way.
function caughtMovingSeconds(simulation, { position, velocity }, arrival) {
  if (!usesCareerGameplayRules(simulation)) return 0;
  const { delaySecondsPerSpeed, maximumDelaySeconds, wrongFootedShare } = SAVES.caughtMoving, speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= MATCH_SIM_DATA.goalkeeper.setSpeed) return 0;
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
