import PLAYER_DEFENCE from '../../data/player-defence.json';
import { leavesBallToReceiver, simulationInterceptPlan } from './ball-chasing.js';
import { pointDistance } from './geometry.js';
import { goalSidePlace, jockey } from './jockeying.js';
import { goalSideOf } from './own-goal.js';
import { movementGait } from './player-movement.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = PLAYER_DEFENCE.shadow;

/* What the man in the player's hand does while the stick is let go: he stays between the ball and his goal and stands up to whoever has it,
   but the ball is the player's to win. `meets` says that he has just been given the man for a pass that is on its way: then he goes for it, too.
   `helped` says that a team-mate is at the ball: he stays behind that one. */
export function shadowBall(simulation, player, { meets, helped }) {
  const { ball } = simulation, { byId } = simulationRuntime(simulation), team = simulation.teams.find(({ id }) => id === player.teamId);
  const rival = byId.get(ball.ownerId ?? ball.carry?.playerId ?? ball.flight?.toId);
  if (isHisToFetch(simulation, player, { rival, meets })) return runTo(player, simulationInterceptPlan(player, ball).target);
  if (!rival || rival.teamId === player.teamId || rival.slot === 'GK') return keepPlace(player, { target: player.target, ball });
  if (helped) return keepPlace(player, { target: goalSideOf(rival.position, settings.behindHelperMetres, team), ball });
  return jockey(player, rival, goalSidePlace(rival, settings.standOffMetres, team));
}

// A ball that is nobody's, or, for one who has been sent to meet it, a pass that he is at before the man it is for.
function isHisToFetch(simulation, player, { rival, meets }) {
  const { ball } = simulation;
  if (ball.ownerId != null || ball.carry || ball.heldBy != null || ball.shot) return false;
  return !rival || meets && rival.teamId !== player.teamId && !leavesBallToReceiver(simulation, player, rival);
}

const runTo = (player, target) => Object.assign(player, { motionMode: null, gait: 'sprint', target });

// Without a man of his own he goes where his team wants him, and keeps an eye on the ball as long as it is not far.
function keepPlace(player, { target, ball }) {
  const metres = pointDistance(player.position, target), isNear = metres < settings.watchesWithinMetres;
  Object.assign(player, { motionMode: isNear ? 'watch' : null, facingTarget: ball.position, target, gait: movementGait(player.role, metres) });
}
