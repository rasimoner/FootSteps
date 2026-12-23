import { effectiveCareerSkill } from './career-attributes.js';
import { multiAirBallFree } from './multi-air-contact.js';
import { receivingTurnBallFree } from './receiving-turn.js';
import SANTRA_DATA from '../../data/santra.json';
import { faceSimulationPlayer } from './player-movement.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime, drawSimulationRandom } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { simulationDurationTicks, simulationPlayerAvailable, recoverSimulationDefender } from './duel-state.js';
import { predictSimulationBall } from './ball-physics.js';
import { resolveSimulationTackle } from './tackle-resolution.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { simulationSkillDefenderTarget } from './ground-skills.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { prepareOwnedBallShoulder } from './owned-ball-shoulder.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';

export function prepareSimulationDefenders(simulation, control) {
  const runtime = simulationRuntime(simulation);
  const victim = simulationDuelVictim(simulation.ball, runtime);
  const manualId = control?.playerId;
  const direct = defendingManualRunner(control, victim);
  for (const player of runtime.players) {
    player.motionMode = null;
    recoverSimulationDefender(simulation, player);
    if (simulation.ball.heldBy != null) { player.duel.tackle = null; continue; }
    if (!defenderAvailable(player, victim, manualId)) continue;
    if (player.duel.tackle) { player.motionMode = 'tackling'; continue; }
    if (!['press', 'cover'].includes(player.role)) { player.duel.state = 'idle'; continue; }
    planDefenderMovement(simulation, player, { victim, direct });
  }
}

function simulationDuelVictim(ball, runtime) {
  return receivingTurnBallFree(ball) || multiAirBallFree(ball) ? null : runtime.byId.get(ball.ownerId ?? ball.carry?.playerId);
}

function defenderAvailable(player, victim, manualId) {
  return player.id !== manualId && victim && victim.teamId !== player.teamId && simulationPlayerAvailable(player);
}

function defendingManualRunner(control, victim) {
  return control?.derby && control.playerId === victim?.id;
}

function needsPursuit(defender, victim) {
  const dx = victim.position.x - defender.position.x, dy = victim.position.y - defender.position.y;
  const velocity = victim.velocity;
  return Math.hypot(velocity.x,velocity.y) >= SANTRA_DATA.derby.pursuitSpeed
    && dx * velocity.x + dy * velocity.y > 0;
}

// A fast runner can cross the entire standing reach between two tactical plans.
function planDefenderMovement(simulation, defender, { victim, direct }) {
  const distance = planningDistance(defender.position, victim.position);
  if (distance > MATCH_SIM_DATA.duels.jockeyRange) { defender.duel.state = 'idle'; return; }
  const chasing = direct && needsPursuit(defender, victim);
  defender.motionMode = chasing ? null : 'jockey';
  defender.facingTarget = victim.position;
  if (!direct && simulation.tick < defender.duel.nextPlanTick) return;
  defender.duel.nextPlanTick = simulation.tick + defender.limits.reactionTicks;
  defender.duel.state = chasing ? 'idle' : 'jockey';
  defender.target = simulationSkillDefenderTarget(simulation, defender, jockeyTarget(simulation, defender, victim));
  defender.gait = 'sprint';
  checkChallenge(simulation, defender, { victim, chasing, direct });
}

function checkChallenge(simulation, defender, { victim, chasing, direct }) {
  if (simulation.tick < defender.duel.nextTackleTick) return;
  if (usesCareerGameplayRules(simulation) && prepareOwnedBallShoulder(simulation, defender, victim)) return;
  if (chasing && !canReachUnshieldedBall(simulation, defender, victim)) return;
  considerDefenderTackle(simulation, defender, victim);
  if (direct && defender.duel.tackle) defender.duel.tackle.interactive = true;
}

function jockeyTarget(simulation, defender, victim) {
  const team = simulation.teams.find(candidate => candidate.id === defender.teamId);
  const goal = { x: -team.direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  const distance = planningDistance(goal, victim.position) || 1;
  const lead = defender.limits.reactionSeconds;
  const standOff = MATCH_SIM_DATA.duels.jockeyDistance * (defender.role === 'cover' ? MATCH_SIM_DATA.duels.coverJockeyFactor : 1);
  return fitCarryTarget({ x: victim.position.x + victim.velocity.x * lead + (goal.x - victim.position.x) / distance * standOff,
    y: victim.position.y + victim.velocity.y * lead + (goal.y - victim.position.y) / distance * standOff });
}

function considerDefenderTackle(simulation, defender, victim) {
  const settings = MATCH_SIM_DATA.duels, scale = MATCH_SIM_DATA.attributes.maximum;
  const team = simulation.teams.find(candidate => candidate.id === defender.teamId);
  const aggression = settings.pressAggression[team.tactics.press];
  const skill = (effectiveCareerSkill(defender, 'tackling') + effectiveCareerSkill(defender, 'positioning') + effectiveCareerSkill(defender, 'composure')) / (3 * scale);
  const exposed = planningDistance(victim.position, simulation.ball.position);
  const threshold = settings.opportunityDistance - skill * settings.opportunitySkillReduction - aggression * settings.opportunityPressureReduction
    + Number(defender.yellowCards > 0) * settings.bookedOpportunityAddition;
  if (exposed < threshold && !canReachUnshieldedBall(simulation, defender, victim)) return;
  if (blocksRiskyBoxChallenge(simulation, defender, { victim, team })) return;
  const distance = planningDistance(defender.position, simulation.ball.position);
  defender.duel.state = 'ready';
  if (distance <= settings.standingReach) beginSimulationTackle(simulation, defender, { victim, kind: 'standing' });
  else if (distance <= settings.slidingReach && exposed > threshold + settings.opportunitySkillReduction) beginSimulationTackle(simulation, defender, { victim, kind: 'sliding' });
}

// In the box, do not commit an autonomous rear challenge through the carrier's legs.
// This is a decision guard, not a change to the physical tackle or referee.
function blocksRiskyBoxChallenge(simulation, defender, { victim, team }) {
  if (!usesCareerGameplayRules(simulation) || !simulationPenaltyAreaContains(team, victim.position)) return false;
  const dx = defender.position.x - victim.position.x, dy = defender.position.y - victim.position.y;
  if (dx * Math.cos(victim.heading) + dy * Math.sin(victim.heading) >= 0) return false;
  return !canReachUnshieldedBall(simulation, defender, victim);
}

export function beginSimulationTackle(simulation, defender, { victim, kind, manual = false }) {
  const settings = MATCH_SIM_DATA.duels;
  const error = 1 - effectiveCareerSkill(defender, 'tackling') / MATCH_SIM_DATA.attributes.maximum;
  const slide = usesCareerGameplayRules(simulation) || manual ? settings.controlledSlideSeconds : settings.slidingSeconds;
  const duration = (kind === 'sliding' ? slide : settings.standingSeconds)
    + drawSimulationRandom(simulation) * settings.timingErrorSeconds * error;
  const contactTick = simulation.tick + simulationDurationTicks(duration);
  const preparation = (contactTick - simulation.tick) * MATCH_SIM_DATA.clock.stepSeconds;
  const predicted = predictTackleBall(simulation, victim, preparation);
  const aimError = (drawSimulationRandom(simulation) * 2 - 1) * settings.directionError * error;
  const direction = Math.atan2(predicted.y - defender.position.y, predicted.x - defender.position.x) + aimError;
  const reach = kind === 'sliding' ? settings.slidingReach : settings.standingReach;
  defender.duel.tackle = { victimId: victim.id, kind, direction, reach, aim: predicted, aimError, startTick: simulation.tick, contactTick,
    distance: planningDistance(defender.position, simulation.ball.position), victimSpeed: Math.hypot(victim.velocity.x, victim.velocity.y) };
  if (manual) defender.duel.tackle.interactive = true;
  defender.duel.state = 'tackling';
  defender.target = fitCarryTarget(predicted);
  defender.motionMode = 'tackling';
}

// The approach has already moved the defender. Only the extended boot can make contact now.
function aimTackleEndpoint(defender, tackle, modern) {
  const from = defender.position;
  const aim = Math.atan2(tackle.aim.y - from.y, tackle.aim.x - from.x) + tackle.aimError;
  const slide = modern && tackle.kind === 'sliding';
  if (slide) faceSimulationPlayer(defender, { x: from.x + Math.cos(aim), y: from.y + Math.sin(aim) });
  const direction = slide ? defender.heading : aim;
  const reach = slide ? Math.min(tackle.reach, MATCH_SIM_DATA.duels.slidingContactReach) : tackle.reach;
  return { x: from.x + Math.cos(direction) * reach, y: from.y + Math.sin(direction) * reach };
}

export function finishSimulationTackles(simulation, control) {
  const modern = usesCareerGameplayRules(simulation);
  const followThrough = modern || control?.derby;
  if (simulation.referee.stoppage) return;
  for (const defender of simulationRuntime(simulation).players) {
    const tackle = defender.duel.tackle;
    if (!tackle || simulation.tick < tackle.contactTick) continue;
    const from = { ...defender.position };
    const to = aimTackleEndpoint(defender, tackle, followThrough);
    resolveSimulationTackle(simulation, { defenderId: defender.id, victimId: tackle.victimId, kind: tackle.kind, interactive: tackle.interactive, modern: followThrough, from, to, distance: tackle.distance, victimSpeed: tackle.victimSpeed, preparationSeconds: (simulation.tick - tackle.startTick) * MATCH_SIM_DATA.clock.stepSeconds,
      speed: Math.hypot(defender.velocity.x, defender.velocity.y) + MATCH_SIM_DATA.duels.lungeSpeed });
    if (simulation.referee.stoppage) break;
  }
}


function canReachUnshieldedBall(simulation, defender, victim) {
  const settings = MATCH_SIM_DATA.duels;
  const bodyDistance = planningDistance(defender.position, victim.position);
  const ballDistance = planningDistance(defender.position, simulation.ball.position);
  const caution = defender.yellowCards > 0 ? settings.bookedOpportunityAddition : 0;
  const skill = (effectiveCareerSkill(defender, 'tackling') + effectiveCareerSkill(defender, 'positioning') + effectiveCareerSkill(defender, 'composure')) / (3 * MATCH_SIM_DATA.attributes.maximum);
  const margin = (1 - skill) * settings.controlledBodyMargin;
  return ballDistance + settings.legRadius + caution + margin < bodyDistance;
}

function predictTackleBall(simulation, victim, seconds) {
  if (simulation.ball.ownerId == null) return predictSimulationBall(simulation.ball, seconds).position;
  const motion = { ...victim, motionMode: simulation.ownerDecision.selected };
  if (['pass', 'shot'].includes(motion.motionMode)) { motion.target = victim.position; motion.gait = 'walk'; }
  const predicted = predictSimulationPlayerPosition(motion, seconds), offset = MATCH_SIM_DATA.ball.footOffset;
  return { x: predicted.position.x + Math.cos(predicted.heading) * offset, y: predicted.position.y + Math.sin(predicted.heading) * offset };
}
