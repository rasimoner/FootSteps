import { careerAgeFactor } from './career-attributes.js';
import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import STRIKE_DATA from '../../data/match-sim-strikes.json';
import WATCHING from '../../data/match-sim-watching.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { unsteadySpeedRatio } from './unsteady.js';
import { isKeeperDown, slideToLanding } from './keeper-fall.js';
import { accelerate, accelerateInsidePitch, courseInsidePitch, limitTurnAtBoundary } from './pitch-movement.js';
import { turnPowers, turnsSharply, turnStep } from './sharp-turn.js';

// Bind once: hot steps also run in an isolated VM for deterministic acceptance tests.
const { ceil, max, min, atan2, cos, sin, sqrt, SQRT2 } = Math;

export function playerMovementLimits(attributes) {
  const movement = MATCH_SIM_DATA.movement;
  const scale = MATCH_SIM_DATA.attributes.maximum;
  const fitness = movement.minimumFitnessFactor + movement.fitnessFactorRange * attributes.fitness / scale;
  const decisions = MATCH_SIM_DATA.decisions;
  const reaction = decisions.maximumSeconds - (decisions.maximumSeconds - decisions.minimumSeconds) * attributes.reactions / scale;
  const reactionTicks = ceil((reaction - MATCH_SIM_DATA.clock.epsilon) / MATCH_SIM_DATA.clock.stepSeconds);
  const maxSpeed = (movement.baseSpeed + movement.paceSpeed * attributes.pace * careerAgeFactor(attributes, 'pace') / scale) * fitness;
  const acceleration = (movement.baseAcceleration + movement.attributeAcceleration * attributes.acceleration * careerAgeFactor(attributes, 'acceleration') / scale) * fitness;
  return {
    maxSpeed, acceleration,
    boundaryClearance: maxSpeed * maxSpeed / (2 * acceleration / SQRT2) + maxSpeed * MATCH_SIM_DATA.clock.stepSeconds,
    turnRate: movement.turnRate,
    reactionTicks, reactionSeconds: reactionTicks * MATCH_SIM_DATA.clock.stepSeconds,
  };
}

export function movementGait(role, distance) {
  const movement = MATCH_SIM_DATA.movement;
  if (role === 'press' || distance >= movement.sprintDistance) return 'sprint';
  if (distance < movement.walkDistance) return 'walk';
  return distance < movement.jogDistance ? 'jog' : 'run';
}

// Reserve maximum acceleration for sprinting, without reducing braking or turn authority.
function easeManualRun(player, desired, control) {
  if (!control?.derby || control.playerId !== player.id || player.gait !== 'run' || player.duel.tackle) return;
  const speed = Math.hypot(desired.x, desired.y);
  const gain = player.limits.acceleration * MATCH_SIM_DATA.clock.stepSeconds * SANTRA_DATA.derby.runAcceleration;
  const limit = Math.hypot(player.velocity.x, player.velocity.y) + gain;
  if (speed <= limit) return;
  desired.x *= limit / speed;
  desired.y *= limit / speed;
}

function isTouchDefense(player, control) {
  return control?.touchSteering && control.career && control.playerId === player.id
    && player.motionMode === 'manualSteering' && !control.action && !player.duel.tackle;
}

/* `aim` is the point he runs at on his way to the target: another man may stand in between. `brake` is how hard he can stop,
   and `followsLine` says that the line turns him aside while he has the ball. */
export function integrateSimPlayer(player, control, { aim, brake, followsLine, mayLeavePitch } = {}) {
  runTowards(player, control, { aim: aim ?? player.target, brake, followsLine, mayLeavePitch });
}

function runTowards(player, control, { aim, brake, followsLine, mayLeavePitch }) {
  if (isKeeperDown(player)) { slideToLanding(player); return; }
  if (player.motionMode === 'leap') { flyOn(player); return; }
  if (player.motionMode === 'sharpTurn' && !hasArrived(player)) { turnSharply(player, aim); return; }
  const turning = isTouchDefense(player, control);
  const desired = desiredPlayerVelocity(player, { turning, aim, followsLine });
  if (!desired.x && !desired.y && !player.velocity.x && !player.velocity.y) return;
  easeManualRun(player, desired, control);
  const next = accelerationFor(mayLeavePitch)(player, desired, brake);
  moveOn(player, turning ? turnDefensiveRun(player, desired, next) : next);
}

const accelerationFor = mayLeavePitch => mayLeavePitch ? accelerate : accelerateInsidePitch;

// What he has set off with carries him: in the air he only turns his body.
function flyOn(player) {
  faceSimulationPlayer(player, player.facingTarget);
  moveOn(player, limitTurnAtBoundary(player, player.velocity));
}

function moveOn(player, velocity) {
  const seconds = MATCH_SIM_DATA.clock.stepSeconds;
  player.velocity = velocity;
  player.position.x += velocity.x * seconds;
  player.position.y += velocity.y * seconds;
}

const hasArrived = player => distanceLeft(player) <= MATCH_SIM_DATA.movement.arrivalRadius;
const wayTo = ({ position }, point) => atan2(point.y - position.y, point.x - position.x);

// The man with the ball has planted a foot to go another way: see sharp-turn.js.
function turnSharply(player, aim) {
  const { velocity, heading } = turnStep(player, { ...courseWithBall(player, aim), powers: turnPowers(player) }, MATCH_SIM_DATA.clock.stepSeconds);
  player.heading = heading;
  moveOn(player, limitTurnAtBoundary(player, velocity));
}

// Says so of a carrier who wants to go quite another way than he runs; `turning` if he has done so in the last step as well.
export function plantForTurn(player, turning) {
  if (player.motionMode !== 'dribble' || hasArrived(player)) return;
  const wanted = { ...courseWithBall(player, player.target), turning };
  if (turnsSharply({ velocity: player.velocity, heading: player.heading, powers: turnPowers(player) }, wanted)) player.motionMode = 'sharpTurn';
}

// Which way he goes for `aim` and how fast, so far from his target.
const courseTo = (player, aim, distance) => ({ way: wayTo(player, aim), pace: paceTowards(player, distance) });

const courseWithBall = (player, aim, distance = distanceLeft(player)) => courseInsidePitch(player, courseTo(player, aim, distance));

const distanceLeft = ({ target, position }) => pointDistance(target, position);

// Preserve normal acceleration and braking. A running player can also push
// across the stride, so a reversal need not wait for a complete stop.
function turnDefensiveRun(player, desired, next) {
  const settings = SANTRA_DATA.careerDefensiveTurn;
  const speed = Math.hypot(player.velocity.x, player.velocity.y);
  if (!desired.x && !desired.y) return next;
  const request = atan2(desired.y, desired.x);
  if (speed < settings.minimumSpeed) {
    turnPlayerTowards(player, request);
    return next;
  }
  const travel = atan2(player.velocity.y, player.velocity.x);
  const difference = atan2(sin(request - travel), cos(request - travel));
  const rate = min(settings.maximumRate, settings.lateralAcceleration / speed);
  const limit = rate * MATCH_SIM_DATA.clock.stepSeconds;
  const bearing = travel + clampSimValue(difference, -limit, limit);
  const pace = Math.hypot(next.x, next.y);
  const safe = limitTurnAtBoundary(player, { x: pace * cos(bearing), y: pace * sin(bearing) });
  turnPlayerTowards(player, atan2(safe.y, safe.x));
  return safe;
}

const isOutOfIt = ({ sentOff, duel }) => sentOff || duel?.state === 'grounded';

function desiredPlayerVelocity(player, { turning, aim, followsLine }) {
  if (isOutOfIt(player)) return { x: 0, y: 0 };
  const distance = distanceLeft(player);
  if (distance <= MATCH_SIM_DATA.movement.arrivalRadius) {
    if (player.motionMode === 'watch') faceSimulationPlayer(player, player.facingTarget);
    return { x: 0, y: 0 };
  }
  const { way: targetHeading, pace } = (followsLine && isDribbling(player) ? courseWithBall : courseTo)(player, aim, distance);
  if (!turning) turnMovingBody(player, targetHeading);
  // The facing limit also steers travel; a target switch cannot rotate a sprint instantly.
  const directSteering = steersDirectly(player);
  const alignment = travelAlignment(player, targetHeading, directSteering);
  const speed = min(pace * alignment, player.motionMode === 'watch' ? speedOfNextStep(player, targetHeading - player.heading) : Infinity);
  const travelHeading = directSteering ? targetHeading : player.heading;
  return { x: cos(travelHeading) * speed, y: sin(travelHeading) * speed };
}

const steersDirectly = ({ motionMode }) => ['jockey', 'strike', 'manualSteering', 'shoulderRun', 'watch'].includes(motionMode);

function paceTowards(player, distance) {
  const { gaits, arrivalRadius } = MATCH_SIM_DATA.movement, arrivalSpeed = sqrt(2 * player.limits.acceleration * max(0, distance - arrivalRadius));
  return min(player.limits.maxSpeed * gaits[player.gait] * playerMotionSpeedRatio(player), arrivalSpeed);
}

/* What he is about to do of himself: which way he wants to go and how fast, and how quickly he speeds up and turns for
   that. Once he is where he wants to be he comes to a stand as he looks now. `plants` says that he plants a foot for a sharp
   turn and follows the line, as whoever has the ball does in a career match. */
export function playerCourse(player, { plants = false } = {}) {
  const goes = !hasArrived(player), runsWithBall = plants && goes && isDribbling(player), { way, pace } = goes ? (runsWithBall ? courseWithBall : courseTo)(player, player.target, distanceLeft(player) + lengthOfStride(player)) : { way: player.heading, pace: 0 };
  return { heading: way, speed: pace,
    acceleration: player.limits.acceleration, turnRate: turnRateOf(player), steersDirectly: steersDirectly(player), powers: runsWithBall ? turnPowers(player) : null, turning: player.motionMode === 'sharpTurn' };
}

// He has chosen his pace before the last step: a stick sets the target anew from wherever he is.
const lengthOfStride = ({ velocity }) => Math.hypot(velocity.x, velocity.y) * MATCH_SIM_DATA.clock.stepSeconds;

/* How fast a man gets on with his feet when he goes at an angle to the way he looks: a run straight ahead, a shuffle to
   the side, steps backwards. */
export function footworkSpeed({ limits }, angle) {
  const { sideShare, backShare } = WATCHING.footwork, ahead = cos(angle);
  return limits.maxSpeed * (sideShare + (ahead > 0 ? 1 - sideShare : sideShare - backShare) * ahead);
}

// Sideways and backwards he does not get away as quickly as straight ahead either; he stops as well as ever.
function speedOfNextStep(player, angle) {
  const { velocity, limits } = player, push = 1 - (1 - WATCHING.footwork.pushShare) * (1 - max(0, cos(angle)));
  return min(footworkSpeed(player, angle), Math.hypot(velocity.x, velocity.y) + push * limits.acceleration * MATCH_SIM_DATA.clock.stepSeconds);
}

// He keeps his eyes on the man he jockeys, on the ball he watches, and on the way ahead while another leans on him.
const looksElsewhere = ({ motionMode }) => ['jockey', 'shoulderRun', 'watch'].includes(motionMode);

// A strike has already turned the body to the ball's path; the legs carry it on along the run.
function turnMovingBody(player, targetHeading) {
  if (player.motionMode === 'strike') return;
  if (looksElsewhere(player)) faceSimulationPlayer(player, player.facingTarget);
  else turnPlayerTowards(player, targetHeading);
}

function travelAlignment(player, targetHeading, directSteering) {
  const forward = cos(player.heading - targetHeading);
  if (player.motionMode === 'strike') return max(STRIKE_DATA.minimumStride, forward);
  return directSteering ? 1 : max(0, forward);
}

function turnPlayerTowards(player, targetHeading) {
  const difference = atan2(sin(targetHeading - player.heading), cos(targetHeading - player.heading));
  const maximum = turnRateOf(player) * MATCH_SIM_DATA.clock.stepSeconds;
  player.heading += clampSimValue(difference, -maximum, maximum);
  // Keep long headless runs numerically stable without changing the direction.
  player.heading = atan2(sin(player.heading), cos(player.heading));
}

// He runs with the ball at his feet, straight on or round a planted foot.
export const isDribbling = ({ motionMode }) => motionMode === 'dribble' || motionMode === 'sharpTurn';

const turnRateOf = player => player.limits.turnRate * (isDribbling(player) ? MATCH_SIM_DATA.dribbling.turnRatio : 1);

export function faceSimulationPlayer(player, point) {
  turnPlayerTowards(player, wayTo(player, point));
}

function playerMotionSpeedRatio(player) {
  let ratio = 1;
  if (isDribbling(player) || player.motionMode === 'strike') ratio = player.carrySpeedRatio;
  if (player.motionMode === 'shield') ratio = MATCH_SIM_DATA.dribbling.shieldSpeedRatio;
  if (player.motionMode === 'jockey') ratio = MATCH_SIM_DATA.duels.jockeySpeedRatio;
  return ratio * (player.shoulderSpeedRatio ?? 1) * unsteadySpeedRatio(player);
}
