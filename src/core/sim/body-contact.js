import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { limitTurnAtBoundary } from './pitch-movement.js';
import { simulationRuntime } from './simulation-runtime.js';
import { hasDeliveryStance } from './keeper-positioning.js';
import { holdAgainst } from './body-hold.js';
import { notePush } from './body-push.js';

// Bind once: hot steps also run in an isolated VM for deterministic acceptance tests.
const { sqrt, min, max, abs } = Math;
const settings = BODY_DATA.contact, STEP = MATCH_SIM_DATA.clock.stepSeconds;

/* Two men cannot be in one place. Everybody has just taken his step as if he were alone; whoever would run into another
   within the next moment loses that part of his speed, the one who holds his place worse the most of it, and what is left
   carries him round the other. The speeds change, never the places: nobody jumps. */
export function separateSimulationBodies(simulation) {
  if (!usesCareerGameplayRules(simulation)) return;
  const bodies = simulationRuntime(simulation).players.filter(hasSolidBody).map(player => startOfStep(simulation, player)), pairs = closePairs(bodies);
  if (!pairs.length) return;
  for (let pass = 0; pass < settings.passes; pass++) for (const pair of pairs) keepApart(pair, pass === 0);
  for (const body of bodies) if (body.push.x || body.push.y) finishStep(simulation, body);
}

// Whoever lies on the grass or slides along it is met by the feet, not by the body. A man on one knee is still in the way.
export function hasSolidBody({ sentOff, duel }) {
  const lies = duel.state === 'grounded' && duel.unsteady?.kind !== 'knee';
  return !sentOff && !lies && duel.tackle?.kind !== 'sliding';
}

function startOfStep(simulation, player) {
  const { position, velocity } = player;
  return { player, x: position.x - velocity.x * STEP, y: position.y - velocity.y * STEP, velocity: { ...velocity }, push: { x: 0, y: 0 }, blow: 0, by: null, planted: player.slot === 'GK' && hasDeliveryStance(simulation, player), hasBallInTheAir: isToHaveIt(simulation, player) };
}

// He is off the ground and nobody has beaten him to it, until the ball is there.
function isToHaveIt({ time }, { duel: { leap } }) {
  return !!leap && !leap.kind && !leap.isLost && time > leap.takeoffAt && time - STEP <= leap.contactAt;
}

function closePairs(bodies) {
  const pairs = [];
  for (let index = 0; index < bodies.length; index++) for (let other = index + 1; other < bodies.length; other++) {
    const left = bodies[index], right = bodies[other], x = left.x - right.x, y = left.y - right.y;
    if (x * x + y * y > settings.lookMetres ** 2) continue;
    pairs.push({ left, right, x, y, leftShare: shareOfPush(left, right) });
  }
  return pairs;
}

// Who holds his place worse gives way the more. A keeper who has a boot up for his punt stands where he stands, and whoever is to have the ball up there has his place under it.
function shareOfPush(left, right) {
  if (left.planted || right.planted) return left.planted ? 0 : 1;
  if (left.hasBallInTheAir !== right.hasBallInTheAir) return left.hasBallInTheAir ? 0 : 1;
  const leftHold = holdAgainst(left.player, right.player), rightHold = holdAgainst(right.player, left.player);
  return rightHold / (leftHold + rightHold);
}

function keepApart(pair, first) {
  const { left, right, leftShare } = pair, meeting = meetingOf(pair);
  if (!meeting) return;
  const { normal, excess, sideways } = meeting;
  if (first) feelBlow(pair, normal);
  const slip = first ? settings.slip * excess * sideways : 0;
  const x = normal.x * excess - normal.y * slip, y = normal.y * excess + normal.x * slip;
  shove(left, right, { x: x * leftShare, y: y * leftShare });
  shove(right, left, { x: -x * (1 - leftShare), y: -y * (1 - leftShare) });
}

// How hard each of them is hit: by the speed the other one brings with him. Whoever runs into a man who stands only runs into him.
function feelBlow({ left, right, leftShare }, { x, y }) {
  left.blow = max(left.blow, (right.velocity.x * x + right.velocity.y * y) * leftShare);
  right.blow = max(right.blow, -(left.velocity.x * x + left.velocity.y * y) * (1 - leftShare));
}

/* Where the two would touch if both went on as they do, and how much faster they close in on each other there than they may:
   the nearer the touch, the slower, so that a run ends in a lean and not at a wall. */
function meetingOf({ left, right, x, y }) {
  const core = settings.coreMetres, dx = left.velocity.x - right.velocity.x, dy = left.velocity.y - right.velocity.y;
  const distance = sqrt(x * x + y * y), inside = distance < core;
  const seconds = inside ? 0 : secondsToTouch({ x, y, dx, dy, core });
  if (seconds >= settings.settleSeconds) return null;
  const normal = distance ? directionOf(x + dx * seconds, y + dy * seconds) : { x: 0, y: 1 };
  const closing = -(dx * normal.x + dy * normal.y);
  const allowed = inside ? -min(settings.separationSpeed, (core - distance) / settings.settleSeconds) : closing * seconds / settings.settleSeconds;
  const excess = closing - allowed;
  return excess > 0 ? { normal, excess, sideways: slipOf(dy * normal.x - dx * normal.y) } : null;
}

// Even a man who runs straight at another slips off to one side of him, so that nobody is held up.
function slipOf(speed) {
  return (speed < 0 ? -1 : 1) * min(1, max(settings.minimumSlip, abs(speed)));
}

function secondsToTouch({ x, y, dx, dy, core }) {
  const squared = dx * dx + dy * dy, product = x * dx + y * dy;
  if (product >= 0) return Infinity;
  const discriminant = product * product - squared * (x * x + y * y - core * core);
  return discriminant <= 0 ? Infinity : (-product - sqrt(discriminant)) / squared;
}

function directionOf(x, y) {
  const length = sqrt(x * x + y * y);
  return { x: x / length, y: y / length };
}

function shove(body, other, change) {
  body.velocity.x += change.x;
  body.velocity.y += change.y;
  body.push.x += change.x;
  body.push.y += change.y;
  body.by = other.player;
}

function finishStep(simulation, { player, x, y, velocity, push, by, blow }) {
  player.position = { x, y };
  player.velocity = limitTurnAtBoundary(player, velocity);
  player.position.x += player.velocity.x * STEP;
  player.position.y += player.velocity.y * STEP;
  if (Math.hypot(push.x, push.y) >= settings.minimumPush) notePush(simulation, player, { push, by, blow });
}
