import MATCH_SIM_DATA from '../../data/match-sim.json';
import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { faceSimulationPlayer } from './player-movement.js';
import { simulationRuntime } from './simulation-runtime.js';
import { chooseStrikeTechnique, isTechniqueFor, strikeReaches, strikeTurn } from './strike-technique.js';

/* A strike is a process the motor owns: wind-up, a contact time known beforehand, release. `ball.strike` lives
   from the first step of the wind-up to the contact; `committedAt` and `contactAt` are null while a button is
   still held. The record is plain data, so a match saved in the middle of it goes on with the same swing. */
const RADIANS = Math.PI / 180;
const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;

export function activeStrike(ball) {
  return ball.strike && ball.heldBy == null && ball.strike.playerId === ball.ownerId ? ball.strike : null;
}

export function strikeDue(simulation) {
  const strike = activeStrike(simulation.ball);
  return strike?.contactAt != null && strike.contactAt <= simulation.time + epsilon;
}

export const strikeStepStart = simulation => simulation.time - stepSeconds;

export function beginStrike(simulation, owner, intent) {
  simulation.ball.strike = { playerId: owner.id, beganAt: strikeStepStart(simulation), committedAt: null, contactAt: null, technique: null, foot: null, ...intent };
  return simulation.ball.strike;
}

/* The earliest contact: the leg needs its downswing from now and its whole wind-up from the start. */
export function commitStrike(simulation, strike, earliest = 0) {
  const { windupSeconds, downswingSeconds } = STRIKE_DATA[strike.action];
  strike.committedAt = Math.max(strikeStepStart(simulation), strike.beganAt);
  strike.contactAt = Math.max(earliest, strikeStepStart(simulation) + downswingSeconds, strike.beganAt + windupSeconds);
}

// He brakes over the ball instead of running on through his own swing.
export function standOverBall(owner) {
  owner.role = 'holder';
  owner.gait = 'walk';
  owner.target = { ...owner.position };
}

/* One step of preparation: pick the boot, turn the body towards a bearing that boot covers, and move the
   contact back when the turn needs longer than the swing. */
export function prepareStrike(simulation, owner, aim) {
  const { ball } = simulation, { strike } = ball;
  simulationRuntime(simulation).strikeStart = { position: { ...owner.position }, heading: owner.heading, ball: { ...ball.position } };
  owner.motionMode = 'strike';
  const bearing = bearingFrom(owner.heading, ball.position, aim.target);
  const request = { action: strike.action, lofted: aim.lofted, distance: pointDistance(ball.position, aim.target), bearing };
  const { technique, foot, seconds } = strikingLeg({ owner, strike, request, ballSide: ballSide(owner, ball.position), start: strikeStepStart(simulation) });
  Object.assign(strike, { technique, foot, lofted: aim.lofted, style: aim.style, target: { ...aim.target } });
  if (strike.contactAt != null) strike.contactAt = Math.max(strike.contactAt, strikeStepStart(simulation) + seconds);
  turnTowardsStrike(owner, strike, { ...request, technique, foot });
}

/* The boot he strikes with and the time it still needs. Once the strike is decided on, one leg is drawn back: he
   keeps it unless the turn it asks for would delay the contact more than bringing the other leg round. */
function strikingLeg({ owner, strike, request, ballSide, start }) {
  const best = chooseStrikeTechnique({ ...request, ballSide, current: strike }), turnSeconds = leg => Math.abs(leg.turn) / owner.limits.turnRate;
  if (strike.committedAt == null || !isTechniqueFor(request, strike.technique)) return { ...best, seconds: turnSeconds(best) };
  const { technique, foot } = strike, drawn = { technique, foot, turn: strikeTurn({ ...request, technique, foot }) };
  const kept = turnSeconds(drawn), changed = Math.max(turnSeconds(best), isSameSwing(drawn, best) ? 0 : STRIKE_DATA[strike.action].legChangeSeconds);
  return kept <= Math.max(changed, strike.contactAt - start) ? { ...drawn, seconds: kept } : { ...best, seconds: changed };
}

// A back-heel is drawn forwards, every other strike backwards: going from one to the other is a new swing too.
const isSameSwing = (one, other) => one.foot === other.foot && (one.technique === 'heel') === (other.technique === 'heel');

function turnTowardsStrike(owner, strike, request) {
  const heading = owner.heading + (strike.contactAt == null ? heldTurn(owner, preparedTurn(request)) : preparedTurn(request));
  faceSimulationPlayer(owner, { x: owner.position.x + Math.cos(heading), y: owner.position.y + Math.sin(heading) });
}

// Given time, he opens his body to the target instead of striking from the edge of the boot's range.
function preparedTurn(request) {
  const needed = strikeTurn(request, STRIKE_DATA.turnMarginDegrees);
  if (request.technique === 'heel') return needed;
  const comfortable = Math.sign(request.bearing) * Math.max(0, Math.abs(request.bearing) - STRIKE_DATA.comfortableDegrees * RADIANS);
  return Math.abs(comfortable) > Math.abs(needed) ? comfortable : needed;
}

// With the button still down a runner opens up only as far as he can go on running.
function heldTurn(owner, turn) {
  if (Math.hypot(owner.velocity.x, owner.velocity.y) < STRIKE_DATA.heldTurnSpeed) return turn;
  const offPath = wrap(owner.heading + turn - Math.atan2(owner.velocity.y, owner.velocity.x)), limit = STRIKE_DATA.heldTurnDegrees * RADIANS;
  return turn - offPath + clampSimValue(offPath, -limit, limit);
}

/* The contact inside this step, or null when the body or the ball is not there yet: the strike then goes on. */
export function strikeContact(simulation, owner, aim) {
  const { ball } = simulation, { strike } = ball, start = simulationRuntime(simulation).strikeStart;
  const planned = clampSimValue((strike.contactAt - strikeStepStart(simulation)) / stepSeconds, 0, 1);
  const fraction = Math.max(planned, alignedFraction({ owner, start, strike, ball, aim }));
  const position = pointBetween(start.ball, ball.position, Math.min(1, fraction));
  if (fraction > 1 || pointDistance(position, pointBetween(start.position, owner.position, fraction)) > STRIKE_DATA.reachMetres) {
    strike.contactAt = simulation.time + Math.max(0, fraction - 1) * stepSeconds;
    return null;
  }
  return { time: strikeStepStart(simulation) + fraction * stepSeconds, position };
}

// The part of the step after which the boot reaches the ball's path; above 1 when that is a later step.
function alignedFraction({ owner, start, strike, ball, aim }) {
  const request = { ...strike, lofted: aim.lofted, distance: 0 };
  const excess = heading => {
    const turned = { ...request, bearing: bearingFrom(heading, ball.position, aim.target) };
    return strikeReaches(turned) ? 0 : Math.abs(strikeTurn(turned));
  };
  const before = excess(start.heading), after = excess(owner.heading);
  if (!before) return 0;
  if (after) return 1 + after / (owner.limits.turnRate * stepSeconds);
  return clampSimValue(before / Math.max(epsilon, Math.abs(wrap(owner.heading - start.heading))), 0, 1);
}

/* While he winds up the foot rolls the ball to the spot it is struck from, no faster than any dribble touch. */
export function strikeBallSpot(owner, strike) {
  const { forward, side, leadSeconds } = STRIKE_DATA.ballSpot, across = strike.foot === 'Left' ? -side : side;
  const cosine = Math.cos(owner.heading), sine = Math.sin(owner.heading);
  return { x: owner.position.x + cosine * forward - sine * across + owner.velocity.x * leadSeconds,
    y: owner.position.y + sine * forward + cosine * across + owner.velocity.y * leadSeconds };
}

function ballSide(owner, ball) {
  return (ball.y - owner.position.y) * Math.cos(owner.heading) - (ball.x - owner.position.x) * Math.sin(owner.heading);
}

const bearingFrom = (heading, from, to) => wrap(Math.atan2(to.y - from.y, to.x - from.x) - heading);
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const pointBetween = (from, to, fraction) => ({ x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction });
