import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance, subtractPoints } from './geometry.js';
import { accelerateInsidePitch } from './pitch-movement.js';

// Bind once: hot steps also run in an isolated VM for deterministic acceptance tests.
const { ceil, max, min, atan2, cos, sin, sqrt, SQRT2 } = Math;

export function playerMovementLimits(attributes) {
  const movement = MATCH_SIM_DATA.movement;
  const scale = MATCH_SIM_DATA.attributes.maximum;
  const fitness = movement.minimumFitnessFactor + movement.fitnessFactorRange * attributes.fitness / scale;
  const decisions = MATCH_SIM_DATA.decisions;
  const reaction = decisions.maximumSeconds - (decisions.maximumSeconds - decisions.minimumSeconds) * attributes.reactions / scale;
  const reactionTicks = ceil((reaction - MATCH_SIM_DATA.clock.epsilon) / MATCH_SIM_DATA.clock.stepSeconds);
  const maxSpeed = (movement.baseSpeed + movement.paceSpeed * attributes.pace / scale) * fitness;
  const acceleration = (movement.baseAcceleration + movement.attributeAcceleration * attributes.acceleration / scale) * fitness;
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

export function integrateSimPlayer(player, control) {
  const seconds = MATCH_SIM_DATA.clock.stepSeconds;
  const heading = player.heading;
  const desired = desiredPlayerVelocity(player);
  if (!desired.x && !desired.y && !player.velocity.x && !player.velocity.y) return;
  easeManualRun(player, desired, control);
  const steering = control?.career && control.playerId === player.id && player.motionMode === 'manualSteering' && !player.duel.tackle;
  if (steering) steerOffBall(player, desired, heading);
  else player.velocity = accelerateInsidePitch(player, desired);
  player.position.x += player.velocity.x * seconds;
  player.position.y += player.velocity.y * seconds;
}

function desiredPlayerVelocity(player) {
  if (player.sentOff || player.duel?.state === 'grounded') return { x: 0, y: 0 };
  const offset = subtractPoints(player.target, player.position);
  const distance = pointDistance(player.target, player.position);
  const movement = MATCH_SIM_DATA.movement;
  if (distance <= movement.arrivalRadius) return { x: 0, y: 0 };
  const targetHeading = atan2(offset.y, offset.x);
  const jockey = player.motionMode === 'jockey';
  const facing = jockey ? atan2(player.facingTarget.y - player.position.y, player.facingTarget.x - player.position.x) : targetHeading;
  turnPlayerTowards(player, facing);
  const arrivalSpeed = sqrt(2 * player.limits.acceleration * max(0, distance - movement.arrivalRadius));
  const desiredSpeed = min(player.limits.maxSpeed * movement.gaits[player.gait] * playerMotionSpeedRatio(player), arrivalSpeed);
  // The facing limit also steers travel; a target switch cannot rotate a sprint instantly.
  const directSteering = jockey || player.motionMode === 'manualSteering';
  const alignment = directSteering ? 1 : max(0, cos(player.heading - targetHeading));
  const speed = desiredSpeed * alignment;
  const travelHeading = directSteering ? targetHeading : player.heading;
  return { x: cos(travelHeading) * speed, y: sin(travelHeading) * speed };
}

function turnPlayerTowards(player, targetHeading) {
  const difference = atan2(sin(targetHeading - player.heading), cos(targetHeading - player.heading));
  const turnRatio = player.motionMode === 'dribble' ? MATCH_SIM_DATA.dribbling.turnRatio : 1;
  const maximum = player.limits.turnRate * turnRatio * MATCH_SIM_DATA.clock.stepSeconds;
  player.heading += clampSimValue(difference, -maximum, maximum);
  // Keep long headless runs numerically stable without changing the direction.
  player.heading = atan2(sin(player.heading), cos(player.heading));
}

export function faceSimulationPlayer(player, point) {
  turnPlayerTowards(player, atan2(point.y - player.position.y, point.x - player.position.x));
}


function playerMotionSpeedRatio(player) {
  let ratio = 1;
  if (player.motionMode === 'dribble') ratio = player.carrySpeedRatio;
  if (player.motionMode === 'shield') ratio = MATCH_SIM_DATA.dribbling.shieldSpeedRatio;
  if (player.motionMode === 'jockey') ratio = MATCH_SIM_DATA.duels.jockeySpeedRatio;
  return ratio * (player.shoulderSpeedRatio ?? 1);
}

// Spend extra grip on braking and changing course, never on a faster sprint start.
function steerOffBall(player, desired, heading) {
  const { velocity, limits } = player, settings = SANTRA_DATA.derby;
  const speed = Math.hypot(velocity.x,velocity.y);
  const target = Math.hypot(desired.x,desired.y);
  const dot = velocity.x * desired.x + velocity.y * desired.y;
  const alignment = target && speed ? dot / (speed * target) : 1;
  const grip = 1 + (settings.turnAcceleration - 1) * min(1, 2 * (1 - alignment));
  const next = accelerateInsidePitch(player,desired,grip);
  const gain = limits.acceleration * MATCH_SIM_DATA.clock.stepSeconds;
  const scale = min(1,(speed + gain) / (Math.hypot(next.x,next.y) || 1));
  player.velocity = { x:next.x * scale, y:next.y * scale };
  if (Math.hypot(next.x,next.y) < settings.turnPivotSpeed) return;
  player.heading = heading;
  turnPlayerTowards(player, atan2(next.y,next.x));
}
