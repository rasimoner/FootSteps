import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';
import { slideAtFreeBall } from './slide-at-ball.js';
import { tackleMoment } from './tackle-moment.js';
import { drawSimulationRandom } from './simulation-runtime.js';
import { beginSimulationTackle, tickAfter } from './tackle-start.js';

const { duels } = MATCH_SIM_DATA, KINDS = { slide: { kind: 'sliding', reach: duels.slidingReach }, tackle: { kind: 'standing', reach: duels.standingReach } };

/* The player presses the button, whether it is a good moment or not. Whatever his man meets then he meets by the same rules as any other. */
export function tryManualTackle(simulation, player, request) {
  const { victim, action, career } = request;
  if (player.duel.nextTackleTick > simulation.tick || career && action === 'slide' && slideAtFreeBall(simulation, player)) return;
  if (!victim || victim.teamId === player.teamId) return;
  const { kind, reach } = KINDS[action] ?? KINDS.tackle;
  if (pointDistance(player.position, simulation.ball.position) > reach) return;
  beginSimulationTackle(simulation, player, { victim, kind, manual: true });
  if (career) useMoment(simulation, player, request);
}

function useMoment(simulation, player, { isInTime = tackleMoment(simulation, player) === 'open' }) {
  const { tackle } = player.duel;
  tackle.manual = true;
  if (!isInTime) swingAtIt(simulation, tackle);
  else if (tackle.kind === 'standing') footToBall(simulation, tackle);
  else tackle.pastAim = PLAYER_DEFENCE.slide.pastBallMetres;
}

// In time he only has to put his foot on the ball: he does not swing at it, and does not go on into the other man's legs.
function footToBall(simulation, tackle) {
  Object.assign(tackle, { aimError: 0, pastAim: PLAYER_DEFENCE.moment.pastBallMetres, contactTick: tickAfter(simulation, duels.standingSeconds) });
}

// Once he has gone for it he goes through with it, wherever the stick and his team would have him by now.
export function keepsAtTackle(player) {
  const tackle = player?.duel.tackle;
  if (!tackle?.manual) return false;
  Object.assign(player, { target: { ...tackle.aim }, gait: 'sprint', motionMode: 'tackling' });
  return true;
}

// Too late or from the back he cannot see the ball for the other man, and swings his leg at where he thinks it is.
function swingAtIt(simulation, tackle) {
  const { least, most } = PLAYER_DEFENCE.tackle.blindError, drawn = drawSimulationRandom(simulation) * 2 - 1;
  tackle.aimError += Math.sign(drawn) * least + drawn * (most - least);
}
