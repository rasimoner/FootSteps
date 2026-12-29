import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { leavesBallToReceiver, simulationInterceptPlan } from './ball-chasing.js';
import { pointDistance } from './geometry.js';
import { roundHisBody } from './defensive-stance.js';
import { goalSidePlace, jockey } from './jockeying.js';
import { tryManualTackle } from './manual-tackle.js';
import { movementGait } from './player-movement.js';
import { simulationRuntime } from './simulation-runtime.js';
import { tackleMoment } from './tackle-moment.js';

const settings = PLAYER_DEFENCE.shadow, { stepSeconds } = MATCH_SIM_DATA.clock;

// Whom the player has in his hand without steering him: the others then do not count on that one to press.
export function noteLetGo({ defending }, control) {
  const id = control?.career && control.defend && !control.stick.strength && !control.action ? control.playerId : null;
  if (id == null) delete defending.letGo;
  else if (defending.letGo?.playerId !== id) defending.letGo = { playerId: id };
}

export const isLetGo = ({ defending: { letGo } }, { id }) => letGo?.playerId === id;

/* What the man in the player's hand does while the stick is let go: he stays between the ball and his goal and stands up to whoever has it. He puts
   his foot in only when the ball lies open before him, and cuts a pass that comes by; more than that is the player's to do. `meets` says that he
   has just been given the man for a pass that is on its way: then he goes for it from farther off. With a team-mate at the ball he shuts the way
   more tightly. */
export function shadowBall(simulation, player, { meets, helperId }) {
  const { ball } = simulation, rival = whoGetsIt(simulation);
  if (isHisToFetch(simulation, player, { rival, meets })) return runTo(player, simulationInterceptPlan(player, ball).target);
  if (!rival || rival.teamId === player.teamId || rival.slot === 'GK') return keepPlace(player, ball);
  if (hasSeenOpening(simulation, player)) tryManualTackle(simulation, player, { victim: rival, action: 'tackle', career: true });
  if (!player.duel.tackle) standBefore(simulation, player, { rival, metres: helperId == null ? settings.standOffMetres : settings.blocksAtMetres });
}

const whoGetsIt = simulation => simulationRuntime(simulation).byId.get(simulation.ball.ownerId ?? simulation.ball.carry?.playerId ?? simulation.ball.flight?.toId);

// From behind he runs round the man to get there, not into his back.
function standBefore({ teams }, player, { rival, metres }) {
  const place = goalSidePlace(rival, metres, teams.find(({ id }) => id === player.teamId));
  jockey(player, rival, roundHisBody(player, place, { victim: rival, keepsOffMetres: settings.keepsOffMetres }));
}

// A ball that is nobody's, or a pass that he is at before the man it is for: any, for one who has been sent to meet it, and else one that comes by.
function isHisToFetch(simulation, player, { rival, meets }) {
  const { ball } = simulation;
  if (ball.ownerId != null || ball.carry || ball.heldBy != null || ball.shot) return false;
  if (!rival) return true;
  return rival.teamId !== player.teamId && (meets || comesBy(player, ball)) && !leavesBallToReceiver(simulation, player, rival);
}

function comesBy(player, ball) {
  const { reachable, target } = simulationInterceptPlan(player, ball);
  return reachable && pointDistance(player.position, target) <= settings.cutsWithinMetres;
}

// He takes longer to see it than the player, who can so always be there before him.
function hasSeenOpening(simulation, player) {
  const { defending: { letGo }, tick } = simulation;
  if (!isLetGo(simulation, player)) return false;
  if (tackleMoment(simulation, player) !== 'open') { delete letGo.openSinceTick; return false; }
  letGo.openSinceTick ??= tick;
  return (tick - letGo.openSinceTick) * stepSeconds >= settings.footInAfterSeconds;
}

const runTo = (player, target) => Object.assign(player, { motionMode: null, gait: 'sprint', target });

// Without a man of his own he goes where his team wants him, and keeps an eye on the ball as long as it is not far.
function keepPlace(player, ball) {
  const metres = pointDistance(player.position, player.target), isNear = metres < settings.watchesWithinMetres;
  Object.assign(player, { motionMode: isNear ? 'watch' : null, facingTarget: ball.position, gait: movementGait(player.role, metres) });
}
