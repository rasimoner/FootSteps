import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { tackleMoment } from './tackle-moment.js';

const { stepSeconds } = MATCH_SIM_DATA.clock, settings = PLAYER_DEFENCE.secondMan;

/* The team-mate whom the player has called to the ball presses for as long as he is called, and everybody sees at once that he has been called
   or sent back. Then the man in the player's hand takes the ball over from him, if he is near enough. */
export function followCall(simulation, control) {
  const { defending, tick } = simulation, calledId = control?.helperId ?? null, before = defending.called;
  if (calledId === (before?.playerId ?? null)) return;
  for (const id of [calledId, before?.playerId]) { const player = simulationRuntime(simulation).byId.get(id); if (player) player.nextDecisionTick = tick; }
  if (calledId != null) { defending.called = { playerId: calledId }; delete defending.sentBackTick; return; }
  delete defending.called;
  defending.sentBackTick = tick;
}

export const calledMan = ({ defending }) => defending.called?.playerId ?? null;

export const hasCalledMan = ({ defending: { called } }, { players }) => !!called && players.some(({ id }) => id === called.playerId);

// He and the one who shuts a pass for him run themselves out: whoever has them do it all the time has a tired team.
export const calledMovementScale = ({ defending: { called } }, { id, coveringId }) => called && [id, coveringId].includes(called.playerId) ? settings.workload : 1;

// He goes for the ball as the player himself would: once it lies free before him, and he has had the time to see it.
export function calledManGoesForBall(simulation, player) {
  const { defending: { called }, tick } = simulation;
  if (called?.playerId !== player.id) return false;
  if (tackleMoment(simulation, player) !== 'open') { delete called.openSinceTick; return false; }
  called.openSinceTick ??= tick;
  return tick - called.openSinceTick >= player.limits.reactionTicks && tick >= player.duel.nextTackleTick;
}

export function takesOver({ defending: { sentBackTick }, ball, tick }, { position }) {
  return sentBackTick != null && (tick - sentBackTick) * stepSeconds < settings.takesOverSeconds && pointDistance(position, ball.position) <= settings.takesOverWithinMetres;
}
