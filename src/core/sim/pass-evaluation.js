import { effectiveCareerSkill } from './career-attributes.js';
import { isOnHisFeet, simulationPlayerAvailable } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { planningDistance, clampSimValue } from './geometry.js';
import { placeAlong, secondsAlong, wayOfBall } from './ball-physics.js';
import { deliveryContact, knownLob, simulationDeliveryFlight, simulationCrossCandidate } from './cross-delivery.js';
import { knownWay, lineBetween } from './known-lobs.js';
import { simulationPlayerArrival, simulationOpponentArrival } from './player-arrival.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationRuntime } from './simulation-runtime.js';
import { instructedPassBonus } from './individual-tactics.js';
import { tacticalPassBonus } from './tactical-approach.js';
import { groundPassRun } from './pass-pace.js';
import { judgesByRoom, passesThoughtOf, routeByRoom } from './pass-room.js';

const { min, max, abs } = Math, STEP = MATCH_SIM_DATA.passing.evaluationStepSeconds, CLOSE_LOOK = 0.5, LOW_STEPS = 2;

export function evaluateSimulationPass(simulation, request, prepared) {
  const context = prepared ?? preparePassEvaluation(simulation, request);
  const { passer, receiver, fromPos, target, distance, receiverSeconds, opponentSeconds, space } = context;
  const way = context.way ?? passWay(simulation, passer, { ...request, target, distance }), { ballSeconds } = way;
  const reachable = isInTime(request, { ballSeconds, receiverSeconds });
  const route = reachable ? context.judge(way, context) : { interceptingId: null, interceptionSeconds: null, minimumMargin: -Infinity };
  const option = { fromId: passer.id, toId: receiver.id, fromPos, target, lofted: !!request.lofted, distance, ballSeconds, receiverSeconds,
    opponentSeconds, space, reachable, safe: reachable && route.interceptingId === null && !route.isShut, ...route };
  option.score = scoreSimulationPass(context, option);
  return option;
}

// Whether the man it is meant for is there before it has gone by.
export const isInTime = ({ waitSeconds = 0 }, { ballSeconds, receiverSeconds }) => receiverSeconds <= ballSeconds + MATCH_SIM_DATA.passing.arrivalGraceSeconds + waitSeconds;

/* The same pass as it will stand in a moment, everyone having run on the way he runs now and the ball rolled to where he
   strikes it: a boot that has yet to come down meets that lane, not the one the passer is looking at. */
export function evaluateSimulationPassAhead(simulation, request, seconds) {
  const scope = createPassEvaluationScope(simulation, request), later = player => runOn(player, seconds);
  const receiver = later(simulationRuntime(simulation).byId.get(request.toId)), fromPos = struckFrom(scope.owner, request.target ?? receiver.position);
  return evaluateSimulationPass(simulation, request, preparePassEvaluation(simulation, request, { ...scope, receiver, fromPos, opponents: scope.opponents.map(later) }));
}

function struckFrom({ position }, target) {
  const direction = Math.atan2(target.y - position.y, target.x - position.x), { forward } = STRIKE_DATA.ballSpot;
  return { x: position.x + Math.cos(direction) * forward, y: position.y + Math.sin(direction) * forward };
}

const runOn = (player, seconds) => ({ ...player,
  position: { x: player.position.x + player.velocity.x * seconds, y: player.position.y + player.velocity.y * seconds } });

// What there is to know about a pass before the way of the ball: who is at the place it goes to, and when.
export function preparePassEvaluation(simulation, request, scope) {
  const { owner: passer, team, opponents, fromPos } = scope ?? createPassEvaluationScope(simulation, request);
  const receiver = scope?.receiver ?? simulationRuntime(simulation).byId.get(request.toId);
  validatePassParticipants(passer, receiver);
  const target = { ...(request.target ?? receiver.position) };
  return { passer, receiver, team, opponents, judge: judgesByRoom(simulation, request) ? routeByRoom : evaluatePassRoute, target, fromPos, isUnderway: !!request.isUnderway, distance: planningDistance(fromPos, target),
    receiverSeconds: receiverArrival(receiver, target, request), launchChecked: scope?.launchChecked ?? false, ...evaluateTargetCompetition(opponents, target) };
}

// One whom the player calls is on his way as soon as the ball is.
const receiverArrival = (receiver, target, { called }) => simulationPlayerArrival(receiver, target) - (called ? receiver.limits.reactionSeconds : 0);

function createPassEvaluationScope(simulation, request) {
  const owner = simulationRuntime(simulation).byId.get(request.fromId ?? simulation.ball.ownerId);
  if (!owner) throw new TypeError('Pass requires an owner and a different teammate.');
  const team = simulation.teams.find(candidate => candidate.id === owner.teamId);
  const opponents = simulation.teams.find(candidate => candidate.id !== team.id).players.filter(simulationPlayerAvailable);
  return { owner, team, opponents, fromPos: { ...request.strikeFrom ?? simulation.ball.position } };
}

function validatePassParticipants(passer, receiver) {
  if (!receiver || passer.id === receiver.id || passer.teamId !== receiver.teamId) throw new TypeError('Pass requires an owner and a different teammate.');
}

function evaluateTargetCompetition(opponents, target) {
  let opponentSeconds = Infinity, space = MATCH_SIM_DATA.passing.spaceCap;
  for (const player of opponents) {
    const distance = planningDistance(player.position, target);
    space = min(space, distance);
    const maximumReach = MATCH_SIM_DATA.ball.controlRadius + player.limits.maxSpeed * opponentSeconds + MATCH_SIM_DATA.clock.epsilon;
    if (distance <= maximumReach) opponentSeconds = min(opponentSeconds, simulationOpponentArrival(player, target, distance));
  }
  return { opponentSeconds, space };
}

/* How long the ball is on its way, and where it is after a while. A lob is over everybody's head from one moment until another. */
export function passWay(simulation, passer, option) {
  const line = lineBetween(option.strikeFrom ?? simulation.ball.position, option.target), lob = knownLob(simulation, passer, option);
  if (lob) return { ...knownWay(line, lob), isCross: lob.arrivalHeight > 0 };
  if (option.lofted) return wayThroughAir(simulationDeliveryFlight(simulation, passer, option), option.distance);
  return wayAlongGround(line, groundPassRun(simulation, option, { distance: line.distance, contact: deliveryContact(simulation, passer, option) }));
}

function wayAlongGround({ start, distance, cosine, sine }, run) {
  return { isStraight: true, ballSeconds: run.secondsTo(distance), placeAfter(seconds) {
    const metres = run.metresAfter(seconds);
    return { x: start.x + cosine * metres, y: start.y + sine * metres, height: 0 };
  } };
}

function wayThroughAir(flight, distance) {
  const way = wayOfBall(flight);
  return { ballSeconds: secondsAlong(way, distance), placeAfter: seconds => placeAlong(way, seconds) };
}

/* The ball is low and fast when it leaves, so its first moments are looked at twice as closely: it would be past an opponent beside the
   passer from one look to the next. Nobody is near enough to stop it at the very start when that has been looked at before. */
function evaluatePassRoute(way, { opponents, launchChecked }) {
  const route = { interceptingId: null, interceptionSeconds: null, minimumMargin: Infinity };
  for (let step = launchChecked ? CLOSE_LOOK : 0; step < way.ballSeconds / STEP + 1 && route.interceptingId === null; step = stepAfter(step, way)) {
    const time = min(step * STEP, way.ballSeconds), place = way.placeAfter(time);
    if (place.height <= MATCH_SIM_DATA.ball.reachableHeight) inspectPassSample(route, opponents, { x: place.x, y: place.y, time });
  }
  return route;
}

function stepAfter(step, { highFrom = Infinity, highUntil = 0 }) {
  const next = step < LOW_STEPS ? step + CLOSE_LOOK : step + 1, isHigh = next * STEP > highFrom && next * STEP < highUntil;
  return isHigh ? max(next, Math.floor(highUntil / STEP)) : next;
}

function inspectPassSample(route, opponents, sample) {
  for (const opponent of opponents) {
    const offsetX = opponent.position.x - sample.x, offsetY = opponent.position.y - sample.y;
    const reach = MATCH_SIM_DATA.ball.controlRadius + opponent.limits.maxSpeed * sample.time;
    if (offsetX * offsetX + offsetY * offsetY > reach * reach) continue;
    const arrival = simulationOpponentArrival(opponent, sample);
    route.minimumMargin = min(route.minimumMargin, arrival - sample.time);
    if (arrival <= sample.time && route.interceptionSeconds === null) {
      route.interceptingId = opponent.id;
      route.interceptionSeconds = sample.time;
      return;
    }
  }
}

function scoreSimulationPass({ passer, team }, option) {
  const settings = MATCH_SIM_DATA.passing;
  const style = settings.styles[team.tactics.passingStyle ?? settings.defaultStyle];
  const visionRange = settings.minimumVisionDistance + effectiveCareerSkill(passer, 'vision') / MATCH_SIM_DATA.attributes.maximum * settings.visionDistanceRange;
  const progress = (option.target.x - option.fromPos.x) * team.direction;
  option.visible = option.distance <= visionRange;
  const distanceCost = abs(option.distance - style.preferredDistance) * style.distanceWeight;
  const safety = clampSimValue(option.minimumMargin, -settings.chaseHorizonSeconds, settings.chaseHorizonSeconds) * settings.safetyWeight;
  return tacticalDecisionBonus(team, passer, { target: option.target, progress }) + progress * style.progressWeight + option.space * style.spaceWeight + safety - distanceCost - (option.lofted ? settings.lobPenalty : 0);
}

function tacticalDecisionBonus(team, passer, { target, progress }) {
  const approach = team.tactics.approach;
  const teamBonus = approach && approach !== 'Dengeli' ? tacticalPassBonus(team, target, progress) : 0;
  return teamBonus + (passer.instruction === 'riskPass' ? instructedPassBonus(passer, progress) : 0);
}

export function evaluateSimulationPassOptions(simulation) {
  const owner = simulationRuntime(simulation).byId.get(simulation.ball.ownerId);
  if (!owner) return [];
  const team = simulation.teams.find(candidate => candidate.id === owner.teamId);
  const opponents = simulation.teams.find(candidate => candidate.id !== team.id).players.filter(simulationPlayerAvailable);
  if (!usesCareerGameplayRules(simulation) && isPassLaunchBlocked(simulation, opponents)) return [];
  const options = [];
  const context = { simulation, owner, options, team, opponents, fromPos: { ...simulation.ball.position }, launchChecked: true };
  for (const receiver of team.players) {
    if (receiver.id === owner.id || !simulationPlayerAvailable(receiver)) continue;
    appendReceiverOptions(context, receiver, team.direction);
  }
  return options;
}

function appendReceiverOptions(context, receiver, direction) {
  const lead = simulationLeadTarget(receiver, direction);
  const moving = simulationMovingReceiverTarget(receiver);
  for (const target of [moving, lead]) {
    const request = { fromId: context.owner.id, toId: receiver.id, target };
    const prepared = preparePassEvaluation(context.simulation, request, context), thinksOf = passesThoughtOf(context.simulation, prepared);
    if (prepared.distance < MATCH_SIM_DATA.passing.minimumDistance) continue;
    const ground = thinksOf.ground ? evaluateSimulationPass(context.simulation, request, prepared) : null;
    if (ground) context.options.push(ground);
    // A lob is an alternative to a blocked route, rather than a bonus for every clear short pass.
    if (thinksOf.lob && !ground?.safe || simulationCrossCandidate(context.simulation, context.owner, { ...request, lofted: true })) {
      context.options.push(evaluateSimulationPass(context.simulation, { ...request, lofted: true }, prepared));
    }
  }
}

function simulationLeadTarget(receiver, direction) {
  const settings = MATCH_SIM_DATA.passing, pitch = MATCH_SIM_DATA.pitch;
  return {
    x: clampSimValue(receiver.position.x + direction * settings.leadDistance + receiver.velocity.x * settings.leadVelocitySeconds, -pitch.length / 2 + pitch.targetMargin, pitch.length / 2 - pitch.targetMargin),
    y: clampSimValue(receiver.position.y + receiver.velocity.y * settings.leadVelocitySeconds, -pitch.width / 2 + pitch.targetMargin, pitch.width / 2 - pitch.targetMargin),
  };
}

export function simulationOwnerPressure(simulation, owner) {
  const opponents = simulation.teams.find(team => team.id !== owner.teamId).players;
  let distance = Infinity;
  for (const player of opponents) if (isOnHisFeet(player)) distance = min(distance, planningDistance(player.position, owner.position));
  return max(0, 1 - distance / MATCH_SIM_DATA.passing.pressureDistance);
}

function simulationMovingReceiverTarget(receiver) {
  const seconds = MATCH_SIM_DATA.passing.receiverMotionSeconds, pitch = MATCH_SIM_DATA.pitch;
  return { x: clampSimValue(receiver.position.x + receiver.velocity.x * seconds, -pitch.length / 2 + pitch.targetMargin, pitch.length / 2 - pitch.targetMargin),
    y: clampSimValue(receiver.position.y + receiver.velocity.y * seconds, -pitch.width / 2 + pitch.targetMargin, pitch.width / 2 - pitch.targetMargin) };
}

function isPassLaunchBlocked(simulation, opponents) {
  return opponents.some(player => simulationPlayerAvailable(player) && planningDistance(player.position, simulation.ball.position) <= MATCH_SIM_DATA.ball.controlRadius);
}
