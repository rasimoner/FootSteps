import { effectiveCareerSkill } from './career-attributes.js';
import { multiAirBallFree } from './multi-air-contact.js';
import { receivingTurnBallFree } from './receiving-turn.js';
import SANTRA_DATA from '../../data/santra.json';
import { faceSimulationPlayer } from './player-movement.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationRuntime, drawSimulationRandom } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { isInShoulderRun, simulationDurationTicks, simulationPlayerAvailable, recoverSimulationDefender } from './duel-state.js';
import { predictSimulationBall } from './ball-physics.js';
import { resolveSimulationTackle } from './tackle-resolution.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { followsFeint, readsMove } from './feints.js';
import { simulationSkillDefenderTarget } from './ground-skills.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { goForBall, isPushedAhead, takerOf } from './ball-taking.js';
import { prepareOwnedBallShoulder, runShoulderToShoulder } from './owned-ball-shoulder.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { closeInOnStanding, pressersOfStanding, reachesBesideStanding } from './standing-pressure.js';

export function prepareSimulationDefenders(simulation, control) {
  const runtime = simulationRuntime(simulation);
  const victim = simulationDuelVictim(simulation.ball, runtime);
  const manualId = control?.playerId;
  const context = { victim, direct: defendingManualRunner(control, victim), pressers: pressersOfStanding(simulation, victim, manualId) };
  for (const player of runtime.players) {
    if (player !== victim || player.motionMode !== 'sharpTurn') player.motionMode = null;
    recoverSimulationDefender(simulation, player);
    if (simulation.ball.heldBy != null) { player.duel.tackle = null; continue; }
    if (defenderAvailable(player, victim, manualId)) prepareDefender(simulation, player, context);
  }
}

function prepareDefender(simulation, player, { victim, direct, pressers }) {
  if (player.duel.tackle) { player.motionMode = 'tackling'; return; }
  if (answersRunningMove(simulation, player, victim)) return;
  if (isInShoulderRun(simulation, player)) { runShoulderToShoulder(player, victim); return; }
  const presser = pressers.find(candidate => candidate.player === player);
  if (presser) pressStandingCarrier(simulation, presser, victim);
  else if (standsUpTo(simulation, player)) planDefenderMovement(simulation, player, { victim, direct });
  else player.duel.state = 'idle';
}

// In a career match the man behind the one who presses stays there, for the moment in which that one is beaten.
const standsUpTo = (simulation, { role }) => role === 'press' || role === 'cover' && !usesCareerGameplayRules(simulation);

// Sent the wrong way he goes on that way for a moment; a move he has read he cuts off, and pushes himself off for it as hard as the runner does.
function answersRunningMove(simulation, player, victim) {
  const sentTo = followsFeint(player), meets = sentTo ? null : readsMove(simulation, player);
  if (sentTo) Object.assign(player, { target: sentTo, facingTarget: victim.position, motionMode: 'jockey', gait: 'sprint' });
  if (meets) Object.assign(player, { target: meets, motionMode: 'sharpTurn', gait: 'sprint' });
  return !!(sentTo ?? meets);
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

// He looks for the ball beside the man as often as he reacts, and puts his foot in only where he gets it without his legs.
function pressStandingCarrier(simulation, presser, victim) {
  const { player } = presser, { duel } = player;
  duel.state = 'jockey';
  closeInOnStanding(simulation, presser, victim);
  if (simulation.tick < Math.max(duel.nextPlanTick, duel.nextTackleTick) || isBeingTackled(simulation, victim)) return;
  duel.nextPlanTick = simulation.tick + player.limits.reactionTicks;
  if (!reachesBesideStanding(simulation, presser, victim)) return;
  beginSimulationTackle(simulation, player, { victim, kind: 'standing' });
  duel.tackle.pastAim = BODY_DATA.standing.pastBallMetres;
}

// One foot at a time: two would only get in each other's way.
const isBeingTackled = (simulation, { id }) => simulationRuntime(simulation).players.some(({ duel }) => duel.tackle?.victimId === id);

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
  if (usesCareerGameplayRules(simulation) && isPushedAhead(simulation, victim)) { stepToLooseBall(simulation, defender, victim); return; }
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

/* A ball the runner has pushed ahead of him is nobody's for a while: whoever can be there first goes and gets it. A leg swung at
   it from anywhere else would bring the man down. */
function stepToLooseBall(simulation, defender, victim) {
  const isNear = planningDistance(defender.position, simulation.ball.position) <= MATCH_SIM_DATA.duels.standingReach;
  if (isNear && !takerOf(simulation) && canReachUnshieldedBall(simulation, defender, victim)) goForBall(simulation, defender);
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
  const reach = slide ? Math.min(tackle.reach, MATCH_SIM_DATA.duels.slidingContactReach) : pokeReach(from, tackle);
  return { x: from.x + Math.cos(direction) * reach, y: from.y + Math.sin(direction) * reach };
}

// Who feels for the ball beside a standing man only pokes at it: a foot that finds it gone does not go on into his legs.
const pokeReach = (from, { aim, reach, pastAim }) => pastAim == null ? reach : Math.min(reach, planningDistance(from, aim) + pastAim);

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

// A shielded ball is not in front of the man, but wherever he has turned it.
const rollsBallRoundHim = ({ defending, ownerDecision }, { id }) => ownerDecision.selected === 'shield' || defending.standing?.playerId === id;

function predictTackleBall(simulation, victim, seconds) {
  const { ball, ownerDecision } = simulation;
  if (ball.ownerId == null) return predictSimulationBall(ball, seconds).position;
  const shields = usesCareerGameplayRules(simulation) && rollsBallRoundHim(simulation, victim), motion = { ...victim, motionMode: ownerDecision.selected };
  if (shields || ['pass', 'shot'].includes(motion.motionMode)) { motion.target = victim.position; motion.gait = 'walk'; }
  const { position, heading } = predictSimulationPlayerPosition(motion, seconds), offset = MATCH_SIM_DATA.ball.footOffset;
  if (shields) return { x: ball.position.x + position.x - victim.position.x, y: ball.position.y + position.y - victim.position.y };
  return { x: position.x + Math.cos(heading) * offset, y: position.y + Math.sin(heading) * offset };
}
