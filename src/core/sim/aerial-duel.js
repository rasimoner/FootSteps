import AERIAL from '../../data/aerial-play.json';
import { emitSimulationEvent } from './ball-events.js';
import { predictSimulationBall } from './ball-physics.js';
import { pointDistance, subtractPoints, vectorLength } from './geometry.js';
import { aerialSkill } from './leap-body.js';
import { foreseeLeaper } from './leap-foresight.js';
import { headHeightAt, isLeaping, shareOfReach } from './leap.js';
import { pressTiming } from './press-timing.js';
import { recordSimulationFoul } from './refereeing.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { airRequestOf } from './steered-man.js';

const { duel: settings, quality } = AERIAL;

/* Settled a moment before the ball is there, so that he who will not have it is seen to come up short instead of having his head where the other has his. */
export function foreseeAerialDuel(simulation, now) {
  const heads = simulationRuntime(simulation).players.filter(isUpForIt).filter(({ duel }) => !duel.leap.beats), first = heads.reduce((soonest, next) => !soonest || next.duel.leap.contactAt < soonest.duel.leap.contactAt ? next : soonest, null);
  if (!first || first.duel.leap.contactAt - now > settings.knownSeconds) return;
  const { contactAt: time } = first.duel.leap, contact = contactAt(simulation, { touching: predictSimulationBall(simulation.ball, Math.max(0, time - now)), time });
  const there = heads.map(player => foreseeLeaper(player, { now })), duel = forWhoeverIsThere(drawAerialDuel(simulation, there.find(({ id }) => id === first.id), { contact, heads: there }));
  if (!duel.loser) return;
  duel.loser.duel.leap.isLost = true;
  duel.winner.duel.leap.beats = { id: duel.loser.id, contested: duel.contested };
}

// Nobody wins a ball that he does not get to when the other one does.
const forWhoeverIsThere = ({ winner, loser, contested }) => loser && !isUnderIt(winner) && isUnderIt(loser) ? { winner: loser, loser: winner, contested } : { winner, loser, contested };
const isUnderIt = seen => shareOfReach(seen, seen.position, seen.duel.leap.place) <= 1;

/* Whose head it is when men of both teams are up for the same ball. `first` is the one whom it comes to first; one who was seen to win it before has it.
   The others come down without it, and one who has come into the back of his man may have pushed him. */
export function settleAerialDuel(simulation, first, { touching, time }) {
  const { players } = simulationRuntime(simulation), contact = contactAt(simulation, { touching, time }), beats = first.duel.leap?.beats;
  const duel = beats ? { winner: first, loser: players.find(({ id }) => id === beats.id), contested: beats.contested } : drawAerialDuel(simulation, first, { contact, heads: players.filter(isUpForIt) });
  const { winner, loser } = duel;
  if (!loser) return duel;
  emitSimulationEvent(simulation, { type: 'aerialDuel', time, fromId: winner.id, toId: loser.id, teamId: winner.teamId, fromPos: { ...touching.position }, height: touching.height, success: true });
  if (isLeaping(loser)) loser.duel.leap.isLost = true;
  return duel;
}

// The man whom the player plays goes up with more in his legs when the press has come at the right moment.
function contactAt(simulation, { touching, time }) {
  const helped = simulationRuntime(simulation).players.find(player => airRequestOf(simulation, player));
  return { touching, time, timed: helped ? { id: helped.id, timing: pressTiming(airRequestOf(simulation, helped), time) } : null };
}

const isUpForIt = player => isLeaping(player) && !player.duel.leap.kind && !player.duel.leap.isLost;

/* The one who has the better place, has timed it better, gets higher and is the better header of a ball wins it more often. Whoever faces it has it easier
   than one who has his back to it. */
function drawAerialDuel(simulation, first, { contact, heads }) {
  const { touching, time } = contact, isInIt = ({ teamId, position, duel }) => teamId !== first.teamId && Math.abs(duel.leap.contactAt - time) <= settings.withinSeconds && pointDistance(position, touching.position) <= settings.withinMetres;
  const rival = strongest(heads.filter(isInIt), contact);
  if (!rival) return { winner: first, contested: 0 };
  const lead = strengthOf(first, contact) - strengthOf(rival, contact), isFirsts = drawSimulationRandom(simulation) < 1 / (1 + Math.exp(-lead)), contested = 1 - Math.min(1, Math.abs(lead) / settings.clearLead);
  return isFirsts ? { winner: first, loser: rival, contested } : { winner: rival, loser: first, contested };
}

const strongest = (players, contact) => players.reduce((best, next) => !best || strengthOf(next, contact) > strengthOf(best, contact) ? next : best, null);

// How far from the height of his leap the ball is there. Whoever stands under it gets nothing into it from his legs.
const mistimedSeconds = ({ duel: { leap } }) => leap ? Math.abs(leap.apexAt - leap.contactAt) : quality.standingSeconds;

function strengthOf(player, { touching, time, timed }) {
  const toFace = subtractPoints(touching.position, player.position), facesIt = Math.cos(Math.atan2(-touching.velocity.y, -touching.velocity.x) - player.heading);
  return aerialSkill(player) * settings.skillWeight + (headHeightAt(player, time) - touching.height) * settings.heightWeight - vectorLength(toFace) * settings.placeWeight
    - mistimedSeconds(player) * settings.mistimedWeight + facesIt * settings.facingItWeight + (timed?.id === player.id ? timed.timing * settings.timedWeight : 0);
}

// The one who has lost it may have brought the other out of his leap. Says whether the referee has stopped the match for it.
export function punishAerialPush(simulation, { winner, loser }) {
  if (!loser) return false;
  const from = subtractPoints(loser.position, winner.position), behind = (from.x * Math.cos(winner.heading) + from.y * Math.sin(winner.heading)) / (vectorLength(from) || 1);
  if (drawSimulationRandom(simulation) >= (behind <= settings.behindCosine ? settings.foulFromBehindShare : settings.foulShare)) return false;
  recordSimulationFoul(simulation, loser, { victim: winner, kind: 'push', speed: vectorLength(loser.velocity), inTheAir: true });
  return !!simulation.referee.stoppage;
}

/* How well he meets it, from 0 to 1: at the height of his leap and in the middle of his forehead he hits it best, and worse with somebody at his shoulder.
   A good header of a ball makes the most of either. */
export function qualityOfHeader(player, { touching, contested }) {
  const mistimed = Math.min(1, mistimedSeconds(player) / quality.mistimedSeconds);
  const aside = Math.min(1, pointDistance(player.position, touching.position) / quality.asideMetres), costs = mistimed * quality.mistimedCost + aside * quality.asideCost + contested * quality.contestedCost;
  return Math.max(quality.least, Math.min(1, 1 - quality.skillShare * (1 - aerialSkill(player)) - costs));
}
