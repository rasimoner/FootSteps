import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { isPushedAhead } from './ball-taking.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { pointDistance, projectOntoSegment } from './geometry.js';
import { ownGoal } from './own-goal.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import { activeStrike } from './strike-process.js';
import { momentIn } from './tackle-moment.js';
import { foreseeCarrier } from './tackle-start.js';

const { clock: { stepSeconds }, duels, attributes: { maximum } } = MATCH_SIM_DATA, { challenge: settings, challenge: { slide } } = DEFENCE_DATA, { moment } = PLAYER_DEFENCE;

/* How somebody whom nobody steers goes for the ball of the man before him now: with his foot (`standing`), with a slide (`sliding`), or, most of the time, not at
   all. Then he only stands in his way. */
export function chosenChallenge(simulation, defender, victim) {
  if (!isPushedAhead(simulation, victim) && hasSeenBallFree(simulation, defender)) return 'standing';
  return slideGetsBall(simulation, defender, victim) ? 'sliding' : null;
}

/* He waits until he sees the ball lie free, and then for as long as it takes him to be sure. A poor defender needs longer for that, and takes a ball for free
   that is not: he puts his foot in more often, and gets it less often. */
function hasSeenBallFree(simulation, defender) {
  const { duel } = defender, { tick } = simulation, clumsiness = 1 - challengeSkill(defender);
  if (isGoneBefore(simulation, duels.standingSeconds) || momentIn(simulation, defender, whatHeTakesForFree(simulation, defender, clumsiness)) !== 'open') {
    delete duel.freeSinceTick;
    return false;
  }
  duel.freeSinceTick ??= tick;
  return (tick - duel.freeSinceTick) * stepSeconds >= settings.seesAfterSeconds + settings.seesClumsySeconds * clumsiness;
}

// A second yellow card or a penalty would cost his team more than the ball is worth: then he takes a little more room.
function whatHeTakesForFree({ teams, ball }, { yellowCards, teamId }, clumsiness) {
  const isCostly = yellowCards > 0 || simulationPenaltyAreaContains(teams.find(({ id }) => id === teamId), ball.position), spareMetres = settings.spareMetres + (isCostly ? settings.costlyMetres : 0);
  return { seconds: 0, legsMetres: moment.legsMetres + spareMetres - settings.misjudgesLegsMetres * clumsiness, openMetres: moment.openMetres - settings.nearerMetres + settings.misjudgesReachMetres * clumsiness };
}

// The leg is drawn back already: the ball will be struck before his own foot gets there.
function isGoneBefore({ ball, time }, seconds) {
  const { contactAt } = activeStrike(ball) ?? {};
  return contactAt != null && contactAt <= time + seconds;
}

/* A slide is the last thing left to him: at a ball too far away for his foot, and only when his leg gets there whether he is quick or slow about it, well clear of
   the other man's. Where that one is through on goal, or about to shoot, he takes less room for it. */
function slideGetsBall(simulation, defender, victim) {
  const metres = pointDistance(defender.position, simulation.ball.position);
  if (metres <= slide.fromMetres || metres > duels.slidingReach || isGoneBefore(simulation, Math.max(...slide.seconds)) || rollsToHim(simulation, defender, victim)) return false;
  const legsMetres = threatensGoal(simulation, defender, victim) ? slide.dangerLegsMetres : slide.legsMetres;
  return slide.seconds.every(seconds => legGetsThere(simulation, defender, { victim, seconds, legsMetres }));
}

// A ball knocked on so far that it comes to his feet: he stays on them and takes it.
function rollsToHim(simulation, { position }, victim) {
  return isPushedAhead(simulation, victim) && slide.seconds.some(seconds => pointDistance(foreseeCarrier(simulation, victim, seconds).ball, position) <= duels.standingReach);
}

function threatensGoal({ teams, ball }, { teamId, position }, victim) {
  const goal = ownGoal(teams.find(({ id }) => id === teamId)), metres = pointDistance(victim.position, goal);
  return metres <= slide.dangerMetres && (activeStrike(ball)?.action === 'shot' || pointDistance(position, goal) > metres);
}

function legGetsThere(simulation, defender, { victim, seconds, legsMetres }) {
  const { legs, ball } = foreseeCarrier(simulation, victim, seconds);
  const { position: from, heading } = predictSimulationPlayerPosition({ ...defender, target: ball, gait: 'sprint', motionMode: 'tackling' }, seconds);
  if (pointDistance(from, ball) > duels.slidingContactReach || Math.cos(Math.atan2(ball.y - from.y, ball.x - from.x) - heading) < slide.facingCosine) return false;
  return pointDistance(projectOntoSegment(legs, from, ball), legs) >= legsMetres;
}

export function challengeSkill(player) {
  return (effectiveCareerSkill(player, 'tackling') + effectiveCareerSkill(player, 'positioning') + effectiveCareerSkill(player, 'composure')) / (3 * maximum);
}
