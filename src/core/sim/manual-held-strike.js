import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { activeStrike, beginStrike, commitStrike, standOverBall, strikeStepStart } from './strike-process.js';
import { continueStrike } from './strike-release.js';

/* The player's strike: pressing the button starts the wind-up, letting go fixes the contact. A tap does both in
   one step, and after the longest wind-up the leg comes down by itself. Returns whether a strike has the body this
   step; the caller has already read the stick. */
export function prepareManualStrike(simulation, owner, control) {
  if (!usesCareerGameplayRules(simulation)) return false;
  if (strikeCommitted(simulation)) return swingThrough(simulation, owner);
  const strike = activeStrike(simulation.ball);
  const command = strikeCommand(control);
  if (!command || !ballAtFoot(simulation, owner)) { delete simulation.ball.strike; return false; }
  const intent = strikeIntent(command);
  const swing = strike ? Object.assign(strike, intent) : beginStrike(simulation, owner, intent);
  if (control.action || fullyWoundUp(simulation, swing)) commitStrike(simulation, swing);
  continueStrike(simulation, owner);
  return true;
}

function swingThrough(simulation, owner) {
  if (simulation.ball.strike.pass) standOverBall(owner);
  continueStrike(simulation, owner);
  return true;
}

export const strikeCommitted = simulation => activeStrike(simulation.ball)?.contactAt != null;

const strikeCommand = control => ['pass', 'shot'].includes(control.action) ? control : control.preparing;

// From the press to the contact, also while he is still running after the ball.
export function strikeAsked(simulation, control) {
  return usesCareerGameplayRules(simulation) && (strikeCommitted(simulation) || !!strikeCommand(control));
}

function strikeIntent({ action, request, receiver, crossTarget }) {
  return { action, request: { ...request }, receiverId: receiver?.id ?? null, crossTarget: crossTarget ? { ...crossTarget } : null };
}

function ballAtFoot(simulation, owner) {
  const { ball } = simulation;
  if (ball.ownerId === owner.id) return !(ball.control && ball.height > 0);
  reclaimOwnTouch(simulation, owner);
  return false;
}

// His last touch is still within a stride: a strike he prepares need not wait for the next touch.
function reclaimOwnTouch({ ball, tick }, owner) {
  if (ball.carry?.playerId !== owner.id || ball.carry.skill || pointDistance(ball.position, owner.position) > STRIKE_DATA.reclaimMetres) return;
  ball.controlAfterTick = Math.min(ball.controlAfterTick, tick);
}

// A runner cannot keep the ball stuck to a raised foot, however long the button is down.
const fullyWoundUp = (simulation, { beganAt }) => strikeStepStart(simulation) - beganAt >= STRIKE_DATA.maximumHoldSeconds;
