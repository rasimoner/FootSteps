import KEEPER_ANIMATION_DATA from '../../data/match-sim-keeper-animation.json';
import KEEPER_VIEW from '../../data/match-sim-keeper-view.json';
import SCORPION from '../../data/match-sim-scorpion.json';
import SIM_VIEW_DATA from '../../data/match-sim-view.json';
import { foreseeKeeperCross } from '../sim/keeper-cross.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';

// This is a detached drawing copy of observed events, never a new checkpoint or a football decision.
export function captureKeeperPresentation(simulation, player) {
  if (player.slot !== 'GK') return null;
  const attempts = usesCareerGameplayRules(simulation) ? { attempts: [...recentAttempts(simulation, player), ...comingAttempt(simulation, player)] } : null;
  return player.keeper.reactionAt == null ? attempts : { ...observedReaction(simulation, player), ...attempts };
}

// The cross he is about to have: he has to leave the grass before he gets to it.
function comingAttempt(simulation, player) {
  const coming = foreseeKeeperCross(simulation, player);
  return coming ? [{ ...coming, gathered: true, foreseen: true }] : [];
}

/* The last things he did to get at the ball, each with the moment and the place he met it: the shots he saw coming, the men at whose feet he
   threw himself, the crosses he went up for and the balls he simply took. */
const MET_BEFORE_CLAIM = ['save', 'oneOnOne'];

function recentAttempts({ events, physicsTime }, { id }) {
  const found = [];
  for (let index = events.length - 1; index >= 0 && found.length < KEEPER_VIEW.attempts && physicsTime - events[index].time <= KEEPER_VIEW.historySeconds; index--) {
    const attempt = attemptOf(events[index], id);
    if (attempt) found.unshift(attempt);
  }
  return found;
}

function attemptOf({ type, kind, fromId, time, keeper, fromPos, toPos, height, keeperPosition }, id) {
  if (keeper?.meeting?.keeperId === id) return { ...structuredClone(keeper.meeting), struckAt: time, saved: keeper.contact };
  if (type === 'keeperClaim' && fromId === id && !MET_BEFORE_CLAIM.includes(kind) && keeperPosition) return { gathered: true, foreseen: kind === 'cross', time, point: { ...fromPos }, height, from: { ...keeperPosition } };
  if (type === 'keeperPunch' && fromId === id) return { gathered: true, foreseen: true, time, point: { ...toPos }, height, from: { ...fromPos } };
  return null;
}

function observedReaction(simulation, player) {
  const recent = simulation.events.slice(-SIM_VIEW_DATA.contacts.maximum)
    .filter(event => simulation.physicsTime - event.time <= KEEPER_ANIMATION_DATA.historySeconds);
  const previous = recent.findLast(event => event.type === 'save' && event.kind !== 'scorpion' && event.fromId === player.id && event.reactionAt < player.keeper.reactionAt);
  const shot = recent.findLast(event => event.type === 'shot' && event.teamId !== player.teamId && event.time <= player.keeper.reactionAt);
  const stopped = recent.findLast(event => event.time < player.keeper.reactionAt
    && shot && event.time >= shot.time
    && ['save', 'block', 'goal', 'wide', 'ballOut'].includes(event.type));
  const scorpion = observedScorpion(simulation, recent, player);
  return { previousSave: previous ? copyKeeperSave(previous, recent) : null, stoppedAt: stopped?.time ?? null, ...(scorpion ? { scorpion: { ...scorpion } } : {}) };
}

function copyKeeperSave(event, recent) {
  const shot = recent.findLast(candidate => candidate.type === 'shot' && candidate.keeper
    && candidate.time + candidate.keeper.reactionSeconds === event.reactionAt);
  return { time: event.time, reactionAt: event.reactionAt, height: event.height,
    launchLateralDistance: shot?.keeper.lateralDistance,
    fromPos: { ...event.fromPos }, toPos: { ...event.toPos } };
}

function observedScorpion(simulation, recent, player) {
  const attempt = recent.findLast(event => event.keeper?.scorpion?.keeperId === player.id);
  const cue = attempt?.keeper?.scorpion;
  if (cue?.committed) return scorpionRecovering(simulation, cue) ? cue : null;
  return simulation.ball.shot && !simulation.ball.shot.rebound && !simulation.ball.shot.saved && simulation.events[simulation.ball.shot.eventIndex] === attempt ? cue : null;
}

function scorpionRecovering(simulation, cue) {
  const { land, settle, kneel, stand, release } = SCORPION.timing;
  return simulation.physicsTime <= cue.contactTime + land + settle + kneel + stand + release && simulation.match.phase === 'playing';
}
