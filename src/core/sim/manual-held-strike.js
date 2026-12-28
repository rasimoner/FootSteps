import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { acquireSimulationBall } from './ball-possession.js';
import { simulationRuntime } from './simulation-runtime.js';
import { activeStrike, beginStrike, commitStrike, standOverBall, strikeStepStart } from './strike-process.js';
import { continueStrike } from './strike-release.js';
import { isOnTheRun } from './strike-run.js';

/* The player's strike. Standing, he draws his leg back as soon as the button goes down, and letting go fixes the
   contact. On the run he dribbles on with both feet and the whole strike is his last step: it begins when he lets go,
   or one step before the full bar lets go by itself. Returns whether a strike has the body this step; the caller has
   already read the stick. */
export function prepareManualStrike(simulation, owner, control) {
  if (!usesCareerGameplayRules(simulation)) return false;
  if (strikeCommitted(simulation)) return swingThrough(simulation, owner);
  const strike = activeStrike(simulation.ball);
  if (!beginsStrike(owner, control) || !ballAtFoot(simulation, owner)) { delete simulation.ball.strike; return false; }
  const intent = strikeIntent(strikeCommand(control));
  const swing = strike ? Object.assign(strike, intent) : beginStrike(simulation, owner, intent);
  if (control.action || fullyWoundUp(simulation, swing)) commitStrike(simulation, swing, isOnTheRun(owner) ? { windupSeconds: lastStepSeconds(simulation, swing) } : {});
  continueStrike(simulation, owner);
  return true;
}

function swingThrough(simulation, owner) {
  if (simulation.ball.strike.pass) standOverBall(owner);
  continueStrike(simulation, owner);
  return true;
}

export const strikeCommitted = simulation => activeStrike(simulation.ball)?.contactAt != null;

// What a button asks for that is not a strike: his way past a man.
export const MOVES = ['skill', 'dash'];

const strikeCommand = control => ['pass', 'shot'].includes(control.action) ? control : control.preparing;

// From the press to the contact, also while he is still running after the ball.
export function strikeAsked(simulation, control) {
  return usesCareerGameplayRules(simulation) && (strikeCommitted(simulation) || !!strikeCommand(control));
}

const beginsStrike = (owner, control) => !!strikeCommand(control) && (!!control.action || !isOnTheRun(owner) || isAlmostCharged(control.preparing.request));

// The bar is full, and the button lets go by itself, before the next step is over.
function isAlmostCharged({ power = 0 }) {
  return (1 - power) * SANTRA_DATA.derby.chargeMs / 1000 <= MATCH_SIM_DATA.clock.stepSeconds;
}

// The target is his to change for as long as the button is down; the one he lets go with stands.
function strikeIntent({ action, request, receiver }) {
  return { action, target: null, request: { ...request }, receiverId: receiver?.id ?? null };
}

const ballAtFoot = ({ ball }, owner) => ball.ownerId === owner.id && !(ball.control && ball.height > 0);

/* Whether he can strike the ball now: it is at his foot, or on its way there from his own last touch. */
export function canStrikeBall(simulation, player) {
  return !strikeCommitted(simulation) && (ballAtFoot(simulation, player) && !simulation.ball.carry?.skill || ownTouchWithinStride(simulation, player));
}

export const runsAfterOwnTouch = ({ ball }, player) => ball.ownerId == null && ball.carry?.playerId === player.id && !ball.carry.skill;

const ownTouchWithinStride = (simulation, player) => usesCareerGameplayRules(simulation) && runsAfterOwnTouch(simulation, player)
  && pointDistance(simulation.ball.position, player.position) <= STRIKE_DATA.reclaimMetres;

/* The player's finger, read before the step is played, so that the whole of it knows whose ball it is: when his last
   touch is still within a stride, a strike or a move does not wait for the next one, he meets the ball where it rolls. */
export function readyManualBall(simulation, control) {
  if (MOVES.includes(control?.action)) reclaimOwnTouch(simulation, simulationRuntime(simulation).byId.get(control.playerId));
  else if (control) readyManualStrike(simulation, control);
}

function readyManualStrike(simulation, control) {
  const command = strikeCommand(control), player = command && simulationRuntime(simulation).byId.get(command.strikerId ?? control.playerId);
  if (!player || !usesCareerGameplayRules(simulation)) return;
  holdButton(simulation, player, command);
  if (beginsStrike(player, control)) reclaimOwnTouch(simulation, player);
}

function reclaimOwnTouch(simulation, player) {
  if (player && ownTouchWithinStride(simulation, player)) acquireSimulationBall(simulation, player);
}

/* `since` is the start of the steps in a row in which he has asked for a strike, and `letGo` what he has let go for before the ball is
   his, a pass for `receiverId`. No save knows about the finger. */
function holdButton(simulation, { id }, { action, request, receiver, letGo }) {
  const runtime = simulationRuntime(simulation), { tick } = simulation, last = runtime.heldButton;
  const since = last?.playerId === id && last.tick === tick - 1 ? last.since : strikeStepStart(simulation);
  runtime.heldButton = { playerId: id, action, tick, since, letGo: letGo ? request : null, receiverId: receiver?.id ?? null };
}

/* Who runs with his strike button down, and for what, in the step just played; null once the strike itself has begun. */
export function readiedStrike(simulation) {
  const { heldButton } = simulationRuntime(simulation);
  if (heldButton?.tick !== simulation.tick || activeStrike(simulation.ball)) return null;
  return { playerId: heldButton.playerId, action: heldButton.action };
}

// A shot takes its last step from where it begins. A pass is played in the stride: the time the button was down counts.
function lastStepSeconds(simulation, { action, beganAt }) {
  const { lastStepSeconds: step, windupSeconds } = STRIKE_DATA[action];
  return step ?? simulationRuntime(simulation).heldButton.since + windupSeconds - beganAt;
}

// Nobody stands on one leg for as long as the button is down.
const fullyWoundUp = (simulation, { beganAt }) => strikeStepStart(simulation) - beganAt >= STRIKE_DATA.maximumHoldSeconds;
