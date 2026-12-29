import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance, projectOntoSegment } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { foreseeCarrier } from './tackle-start.js';

const { duels: { standingSeconds, footRadius } } = MATCH_SIM_DATA, settings = PLAYER_DEFENCE.moment;

/* What the man the player steers would find if he put his foot in now: `open`, the ball lies free before him and near enough; `covered`, the
   other man's legs are in the way; `behind`, he would come from the back; `far`, he does not get there. Null when nobody he could take it off is
   near. The foot needs a moment to get there, so it is where the ball will be by then that counts. */
export function tackleMoment(simulation, defender) {
  const { ball } = simulation, victim = rivalOnBall(simulation, defender), metres = pointDistance(defender.position, ball.position);
  if (!victim || metres > settings.seenMetres) return null;
  const from = moved(defender, standingSeconds), { legs, ball: at } = foreseeCarrier(simulation, victim, standingSeconds);
  if (Math.cos(Math.atan2(from.y - legs.y, from.x - legs.x) - victim.heading) < settings.behindCosine) return 'behind';
  if (metres > settings.openMetres || ball.height > footRadius) return 'far';
  return clearOfLegs(from, legs, at) && clearOfLegs(defender.position, victim.position, ball.position) ? 'open' : 'covered';
}

function rivalOnBall(simulation, { teamId }) {
  const { ownerId, carry, heldBy } = simulation.ball, carrier = simulationRuntime(simulation).byId.get(ownerId ?? carry?.playerId);
  return carrier && carrier.teamId !== teamId && heldBy == null ? carrier : null;
}

const moved = ({ position, velocity }, seconds) => ({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds });
const clearOfLegs = (from, legs, ball) => pointDistance(projectOntoSegment(legs, from, ball), legs) >= settings.legsMetres;
