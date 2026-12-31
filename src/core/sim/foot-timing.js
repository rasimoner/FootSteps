import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { isInShoulderRun, isOnHisFeet } from './duel-state.js';
import { simulationRuntime } from './simulation-runtime.js';
import { stillGetsBall, momentIn, tackleMoment } from './tackle-moment.js';
import { loseBalance } from './unsteady.js';

const { stepSeconds } = MATCH_SIM_DATA.clock, settings = PLAYER_DEFENCE.timing, inTicks = seconds => Math.round(seconds / stepSeconds);
const EARLY_TICKS = inTicks(settings.earlySeconds), LATE_TICKS = inTicks(settings.lateSeconds), PROMISED_TICKS = inTicks(settings.promisedSeconds);
const AGAIN_TICKS = inTicks(settings.againAfterSeconds), HAMMER_TICKS = inTicks(settings.hammersWithinSeconds), LETS_BE_TICKS = inTicks(settings.letsBeSeconds), COOLDOWN_TICKS = inTicks(PLAYER_DEFENCE.tackle.cooldownSeconds);
const EARLY_STEPS = Array.from({ length: EARLY_TICKS }, (_, index) => ({ seconds: (index + 1) * stepSeconds }));

/* Somebody who plays on a screen sees the ball lie free, and has his finger down a third of a second later: by then it may be over. So the match says it a
   little beforehand, and a press that comes a moment too early or too late still counts. `defending.finger` keeps what that takes for the man in his hand:
   when the ball last lay free before him, when the player was last told so, how long the foot he has asked for waits, and when he has pressed. */

/* After every step: does the ball lie free before him, or is it about to? What the player sees now is what a press finds. */
export function watchOpening(simulation, playerId) {
  const player = simulationRuntime(simulation).byId.get(playerId), { tick } = simulation;
  if (!player) return;
  const finger = fingerOn(simulation, player);
  if (!mayPutFootIn(simulation, player) || isHammering(finger, tick)) return;
  const moment = tackleMoment(simulation, player);
  if (moment === 'open') finger.openTick = finger.toldTick = tick;
  else if (moment && opensIn(simulation, player, settings.foresees)) finger.toldTick = tick;
}

export const showsOpening = ({ defending: { finger }, tick }, playerId) => finger?.playerId === playerId && finger.toldTick === tick;

/* What becomes of the button in this step: `asked` as it is to be carried out. */
export function timeFoot(simulation, player, asked) {
  const finger = fingerOn(simulation, player), request = withoutRepeats(finger, asked, simulation.tick), isPress = request.action === 'tackle';
  if (isPress && isHammering(finger, simulation.tick)) {
    swingAtAir(simulation, player);
    return settle(finger, { ...request, action: null });
  }
  const isAsked = isPress || !request.action && finger.waitsUntilTick != null;
  return isAsked && mayPutFootIn(simulation, player) ? putFootIn(simulation, player, { finger, request, isPress }) : settle(finger, request);
}

function putFootIn(simulation, player, { finger, request, isPress }) {
  const nothing = { ...request, action: null };
  if (isInTime(simulation, player, finger)) return settle(finger, { ...request, action: 'tackle', footOnly: true, isInTime: true });
  if (waits(simulation, player, finger)) return nothing;
  if (isPress && !wasTold(simulation, finger, PROMISED_TICKS)) return settle(finger, request);
  drawBack(simulation, player);
  return settle(finger, nothing);
}

function settle(finger, request) {
  delete finger.waitsUntilTick;
  return request;
}

// The ball lay free when the player last saw it, lies free now, or did a moment ago and can still be had without the other man's legs.
function isInTime(simulation, player, finger) {
  if (finger.openTick === simulation.tick - 1 || tackleMoment(simulation, player) === 'open') return true;
  return wasTold(simulation, finger, LATE_TICKS) && stillGetsBall(simulation, player);
}

// Too early he keeps his foot back for the moment, if there is one coming, or if the player has been told so.
function waits(simulation, player, finger) {
  if (finger.waitsUntilTick == null && (wasTold(simulation, finger, PROMISED_TICKS) || opensIn(simulation, player, EARLY_STEPS))) finger.waitsUntilTick = simulation.tick + EARLY_TICKS;
  return simulation.tick < finger.waitsUntilTick;
}

const wasTold = ({ tick }, { toldTick }, ticks) => tick - 1 - toldTick <= ticks;
const opensIn = (simulation, player, moments) => moments.some(ahead => momentIn(simulation, player, ahead) === 'open');
const mayPutFootIn = (simulation, player) => isOnHisFeet(player) && !player.duel.tackle && player.duel.nextTackleTick <= simulation.tick && !isInShoulderRun(simulation, player);

// The opening he was told of has not come, or is gone: he does not swing at the other man's legs for it, but it was his go all the same.
function drawBack({ tick }, { duel }) {
  duel.nextTackleTick = tick + COOLDOWN_TICKS;
}

// Whoever keeps hammering the button has his man kick at nothing, and stumble as after any other miss: anew with every press.
function swingAtAir(simulation, player) {
  const { duel } = player, stumbles = duel.unsteady?.kind === 'lunge';
  if (!stumbles && !isOnHisFeet(player) || duel.tackle || !tackleMoment(simulation, player)) return;
  drawBack(simulation, player);
  if (stumbles) delete duel.unsteady;
  loseBalance(simulation, player, { kind: 'lunge', thrown: { ...player.velocity } });
}

function fingerOn({ defending }, { id }) {
  const { finger } = defending;
  if (finger?.playerId !== id) defending.finger = { playerId: id, presses: finger?.presses ?? [], ...(finger?.hammersUntilTick ? { hammersUntilTick: finger.hammersUntilTick } : {}) };
  return defending.finger;
}

// Nobody means two feet half a second apart: the second press is a finger that bounces, and neither helps nor harms.
function withoutRepeats(finger, request, tick) {
  if (request.action !== 'tackle') return request;
  const isRepeat = tick - finger.presses.at(-1) < AGAIN_TICKS;
  notePress(finger, tick);
  return isRepeat && !isHammering(finger, tick) ? { ...request, action: null } : request;
}

// With so many presses in so short a time he hammers the button, until he has let it be for a while.
function notePress(finger, tick) {
  const before = tick - finger.presses.at(-1) < LETS_BE_TICKS ? finger.presses : [];
  finger.presses = [...before, tick].slice(-settings.hammersFrom);
  const isSeries = finger.presses.length === settings.hammersFrom && tick - finger.presses[0] <= HAMMER_TICKS;
  if (isSeries || isHammering(finger, tick)) finger.hammersUntilTick = tick + LETS_BE_TICKS;
}

const isHammering = ({ hammersUntilTick }, tick) => tick < hammersUntilTick;
