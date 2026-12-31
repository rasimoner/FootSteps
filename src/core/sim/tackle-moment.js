import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance, projectOntoSegment } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationTackleContact } from './tackle-contact.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import { foreseeCarrier } from './tackle-start.js';

const { duels: { standingSeconds, footRadius } } = MATCH_SIM_DATA, settings = PLAYER_DEFENCE.moment;

/* What the man the player steers would find if he put his foot in now: `open`, the ball lies free before him and near enough; `covered`, the
   other man's legs are in the way; `behind`, he would come from the back; `far`, he does not get there. Null when nobody he could take it off is
   near. The foot needs a moment to get there, so it is where the ball will be by then that counts. */
export const tackleMoment = (simulation, defender) => momentIn(simulation, defender, { seconds: 0 });

/* The same for a foot that he puts in so many seconds from now, if both go on as they do. */
export function momentIn(simulation, defender, { seconds, legsMetres = settings.legsMetres, openMetres = settings.openMetres }) {
  const victim = rivalOnBall(simulation, defender);
  if (!victim) return null;
  const start = standingIn(simulation, defender, { victim, seconds }), contact = standingIn(simulation, defender, { victim, seconds: seconds + standingSeconds }), metres = pointDistance(start.from, start.ball);
  if (metres > settings.seenMetres) return null;
  if (Math.cos(Math.atan2(contact.from.y - contact.legs.y, contact.from.x - contact.legs.x) - start.heading) < settings.behindCosine) return 'behind';
  if (metres > openMetres || simulation.ball.height > footRadius) return 'far';
  return clearOfLegs(contact, legsMetres) && clearOfLegs(start, legsMetres) ? 'open' : 'covered';
}

/* Whether a foot that he puts in now still gets the ball cleanly, though the moment is over: he meets the ball before anything else, and the other man's legs are not in
   between, on whichever side of him he stands. */
export function stillGetsBall(simulation, defender) {
  const victim = rivalOnBall(simulation, defender);
  if (!victim) return false;
  const { legs, ball } = foreseeCarrier(simulation, victim, standingSeconds), { position: from } = predictSimulationPlayerPosition({ ...defender, target: ball, gait: 'sprint', motionMode: 'tackling' }, standingSeconds);
  const away = pointDistance(from, ball) || 1, share = Math.min(settings.lateMetres, away + settings.pastBallMetres) / away, to = { x: from.x + (ball.x - from.x) * share, y: from.y + (ball.y - from.y) * share };
  const { contact, bodyFraction } = simulationTackleContact({ from, to, ball: { position: ball, height: simulation.ball.height }, victim: { position: legs } });
  return contact === 'ball' && (bodyFraction === Infinity || clearOfLegs({ from, legs, ball }, settings.legsMetres));
}

function rivalOnBall(simulation, { teamId }) {
  const { ownerId, carry, heldBy } = simulation.ball, carrier = simulationRuntime(simulation).byId.get(ownerId ?? carry?.playerId);
  return carrier && carrier.teamId !== teamId && heldBy == null ? carrier : null;
}

function standingIn(simulation, defender, { victim, seconds }) {
  if (!seconds) return { from: defender.position, legs: victim.position, heading: victim.heading, ball: simulation.ball.position };
  return { from: moved(defender, seconds), ...foreseeCarrier(simulation, victim, seconds) };
}

const moved = ({ position, velocity }, seconds) => ({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds });
const clearOfLegs = ({ from, legs, ball }, metres) => pointDistance(projectOntoSegment(legs, from, ball), legs) >= metres;
