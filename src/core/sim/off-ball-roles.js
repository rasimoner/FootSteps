import { careerIndividualPressRanking } from './career-individual-decisions.js';
import { receivingTurnReadPending } from './receiving-turn.js';
import { planSimulationBoxDefence } from './box-defending.js';
import { simulationPlayerAvailable } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALANCE from '../../data/balance.json';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { pointDistance, pointSquaredDistance } from './geometry.js';
import { planCareerOffBallPositioning } from './career-offball-positioning.js';
import { motivatedReactionTicks } from './coach-response.js';
import { instructedOffBallTarget } from './individual-tactics.js';
import { tacticalDepthBonus } from './tactical-approach.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { sprintsBack } from './loss-reaction.js';
import { canPressNow, foreseenThreat, hasToReact, threatOf } from './press-choice.js';
import { planTeamDefence } from './team-defence.js';
import { patientOutletDepth, quickOutletDepth } from './team-orders.js';
import { careerHelpers } from './career-helpers.js';
import { crossRuns } from './cross-runs.js';
import { hurriesToHelp } from './support-spots.js';
import { standsOffside } from './offside-line.js';
import { movementGait } from './player-movement.js';
import { fitTeamTarget, simAnchorPosition, simKeeperTarget, simTeamShape, teamOwnsSimBall } from './team-shape.js';
import { dangerousSimReceiver, simCoverTarget, simMarkTarget, simSupportTarget } from './off-ball-targets.js';

const { assign } = Object;
const exclusiveRoles = new Set(['press', 'pressLane', 'cover', 'mark', 'zone', 'support', 'depth', 'rebound', 'goalLine']);
const planningStates = new WeakMap();
function teamPlanningState(team) {
  if (!planningStates.has(team)) {
    const players = team.players.filter(player => player.slot !== 'GK');
    const instructed = players.filter(player => player.instruction && player.instruction !== 'balanced');
    planningStates.set(team, { players, instructed, plan: new Map() });
  }
  return planningStates.get(team);
}
const outfieldPlayers = team => teamPlanningState(team).players;
export function invalidateSimulationPlanning(team) { planningStates.delete(team); }
function nearestPlayer(players, point) {
  let nearest, minimum = Infinity;
  for (const player of players) {
    const distance = pointSquaredDistance(player.position, point);
    if (distance < minimum) { nearest = player; minimum = distance; }
  }
  return nearest;
}

export function updateOffBallDecisions(simulation, team, manualId) {
  const isLed = team.players.some(({ id }) => id === manualId), threat = isLed ? threatOf(simulation) : foreseenThreat(simulation);
  const isUrgent = usesCareerGameplayRules(simulation) && simulation.ball.teamId !== team.id && hasToReact(simulation, team, threat);
  if (!isUrgent && !team.players.some(player => player.nextDecisionTick <= simulation.tick)) return;
  const plan = createOffBallPlan(simulation, team, { manualId, isLed, threat });
  for (const player of team.players) applyPlayerDecision({ simulation, team, plan, threat }, player);
}

function createOffBallPlan(simulation, team, { manualId, isLed, threat }) {
  const shape = simTeamShape(simulation, team);
  const plan = teamPlanningState(team).plan;
  for (const player of team.players) plan.set(player.id, {
    role: player.slot === 'GK' ? 'keeper' : 'block',
    target: player.slot === 'GK' ? simKeeperTarget(simulation, team) : simAnchorPosition(team, player, shape),
    coveringId: null, laneTargetId: null,
  });
  const context = { simulation, team, shape, plan, manualId, isLed, threat, available: outfieldPlayers(team).filter(simulationPlayerAvailable) };
  const attacking = teamOwnsSimBall(simulation, team);
  if (attacking) planAttackingRoles(context);
  else planDefensiveRoles(context);
  applyIndividualTargets(context, attacking);
  if(attacking)planCareerOffBallPositioning(context);
  return { instructions: plan, shape };
}

function applyIndividualTargets(context, attacking) {
  const { simulation, team, shape, plan } = context;
  for (const player of teamPlanningState(team).instructed) {
    const instruction = plan.get(player.id);
    if (!instruction || ['press', 'pressLane', 'cover', 'mark', 'goalLine'].includes(instruction.role)) continue;
    instruction.target = instructedOffBallTarget({ player, team, shape, ball: simulation.ball.position }, instruction.target, attacking);
  }
}

function assignSimRole(context, player, instruction) {
  if (!player) return;
  context.plan.set(player.id, { coveringId: null, laneTargetId: null, ...instruction, target: fitTeamTarget(instruction.target, context.shape) });
  context.available = context.available.filter(candidate => candidate.id !== player.id);
}

// What he has to do in the box he does wherever his team stands.
function runInForCross(context) {
  for (const { player, target } of crossRuns(context)) {
    context.plan.set(player.id, { coveringId: null, laneTargetId: null, role: 'depth', target });
    context.available = context.available.filter(({ id }) => id !== player.id);
  }
}

function planAttackingRoles(context) {
  const { simulation, team } = context;
  if (usesCareerGameplayRules(simulation)) runInForCross(context);
  const flow = usesNaturalMatchClock(simulation) ? BALANCE.shortMatchFlow : null;
  if (flow) context.available = context.available.filter(player => player.id !== (simulation.ball.ownerId ?? simulation.ball.carry?.playerId));
  const runner = [...context.available].filter(player => player.line === 'attack').sort((left, right) => right.anchor.x - left.anchor.x)[0];
  if (runner) {
    const target = simAnchorPosition(team, runner, context.shape);
    target.x += team.direction * (MATCH_SIM_DATA.roles.depthRunDistance + (team.tactics.approach === 'Kontra' ? tacticalDepthBonus(team) : 0));
    assignSimRole(context, runner, { role: 'depth', target });
  }
  if (usesCareerGameplayRules(simulation)) for (const { player, ...job } of careerHelpers(context)) assignSimRole(context, player, job);
  else planFixedSupport(context, flow);
}

function planFixedSupport(context, flow) {
  const { simulation, team } = context;
  for (let index = 0; index < MATCH_SIM_DATA.roles.supportCount; index++) {
    const side = index % 2 ? 1 : -1;
    const target = simSupportTarget(simulation.ball.position, team.direction, side);
    if (flow && index === 0) target.x = simulation.ball.position.x + team.direction * (flow.supportForwardDistance + quickOutletDepth(team));
    if (index === MATCH_SIM_DATA.roles.supportCount - 1) target.x += team.direction * patientOutletDepth(team);
    addMentalitySupportDepth(target, context);
    assignSimRole(context, nearestPlayer(context.available, target), { role: 'support', target });
  }
}

function addMentalitySupportDepth(target, { team, shape }) {
  target.x += team.direction * (shape.mentalityAdvance ?? 0);
}

function planDefensiveRoles(context) {
  const { simulation, team } = context;
  if (usesCareerGameplayRules(simulation)) { planTeamDefence(context); return; }
  if (simulation.ball.flight?.cross && planSimulationBoxDefence(context, assignSimRole)) return;
  const pressers = selectSimPressers(simulation, team, context.manualId);
  for (const presser of pressers) assignSimRole(context, presser, { role: 'press', target: simPressTarget(simulation, presser) });
  const receiver = dangerousSimReceiver(simulation, team);
  if (pressers.length) planSimCover(context, pressers[0], receiver);
  if (planSimulationBoxDefence(context, assignSimRole)) return;
  if (receiver) {
    const target = simMarkTarget(receiver, team);
    for (let index = 0; index < MATCH_SIM_DATA.roles.markCount; index++) assignSimRole(context, nearestPlayer(context.available, target), { role: 'mark', target, laneTargetId: receiver.id });
  }
}

function simPressTarget(simulation, player) {
  const ball = simulation.ball;
  if (ball.ownerId == null) return ball.position;
  const distance = pointDistance(player.position, ball.position);
  const standOff = MATCH_SIM_DATA.roles.holderStandOffDistance;
  const team = simulation.teams.find(candidate => candidate.id === player.teamId);
  if (!distance) return { x: ball.position.x - team.direction * standOff, y: ball.position.y };
  // This coarse approach target is refined into a goal-side jockey by the contact system.
  return { x: ball.position.x + (player.position.x - ball.position.x) / distance * standOff,
    y: ball.position.y + (player.position.y - ball.position.y) / distance * standOff };
}

function selectSimPressers(simulation, team, manualId) {
  const ball = simulation.ball.position;
  const candidates = outfieldPlayers(team).filter(simulationPlayerAvailable);
  const preferred = teamPlanningState(team).instructed.length ? careerIndividualPressRanking(simulation, team, { candidates, manualId }) : null;
  const nearest = preferred ? preferred.slice(0, MATCH_SIM_DATA.roles.maxPressers)
    : nearestSimPressers(candidates, ball).filter(player => pointDistance(player.position, ball) <= team.pressTriggerDistance);
  const ready = nearest.filter(player => player.nextDecisionTick <= simulation.tick || player.role === 'press');
  if (ready.length) return ready;
  if (preferred) return preferred.filter(player => player.role === 'press').slice(0, MATCH_SIM_DATA.roles.maxPressers);
  return candidates.filter(player => player.role === 'press' && pointDistance(player.position, ball) <= team.pressTriggerDistance).slice(0, MATCH_SIM_DATA.roles.maxPressers);
}

function nearestSimPressers(players, point) {
  if (MATCH_SIM_DATA.roles.maxPressers === 1) { const nearest = nearestPlayer(players, point); return nearest ? [nearest] : []; }
  const remaining = players.slice(), selected = [];
  for (let index = 0; index < MATCH_SIM_DATA.roles.maxPressers; index++) {
    const nearest = nearestPlayer(remaining, point);
    if (!nearest) break;
    selected.push(nearest);
    remaining.splice(remaining.indexOf(nearest), 1);
  }
  return selected;
}

function planSimCover(context, presser, receiver) {
  const target = simCoverTarget(context.simulation, context.team, receiver);
  for (let index = 0; index < MATCH_SIM_DATA.roles.coverCount; index++) {
    assignSimRole(context, nearestPlayer(context.available, target), { role: 'cover', target, coveringId: presser.id, laneTargetId: receiver?.id ?? null });
  }
}

// Whoever is sent to the man on the ball because he can go at once does not wait for his next decision.
const goesAtOnce = ({ simulation, threat }, player, { role }) => role === 'press' && usesCareerGameplayRules(simulation) && canPressNow(simulation, player, threat);

function applyPlayerDecision(context, player) {
  const { simulation, team, plan } = context;
  if (!simulationPlayerAvailable(player) || receivingTurnReadPending(simulation, player)) return;
  const instruction = plan.instructions.get(player.id);
  if (player.nextDecisionTick > simulation.tick && !goesAtOnce(context, player, instruction)) {
    if (exclusiveRoles.has(player.role) && player.role !== instruction.role) handOverJob(player, simAnchorPosition(team, player, plan.shape));
    return;
  }
  assign(player, instruction);
  player.gait = gaitForJob(context, player);
  player.nextDecisionTick = simulation.tick + (player.coachResponse ? motivatedReactionTicks(simulation, player) : player.limits.reactionTicks);
  if (player.role === 'press' && team.pressReactionSeconds === null) team.pressReactionSeconds = (simulation.tick - team.ownershipChangedTick) * MATCH_SIM_DATA.clock.stepSeconds;
}

// Behind the other team's back line he is of no use to anybody until he has come back, and neither is he ahead of the ball when his team waits deep.
function gaitForJob({ simulation, team }, player) {
  const metres = pointDistance(player.position, player.target);
  if (usesCareerGameplayRules(simulation)) {
    if (returnsOnside({ simulation, team }, player) || sprintsBack(team, metres) || hurriesToHelp(player, metres)) return 'sprint';
  }
  return movementGait(player.role, metres);
}

// Whom a pass is on its way to goes and gets it.
function returnsOnside({ simulation, team }, player) {
  const { ball } = simulation, isHelping = ball.teamId === team.id && ball.flight?.toId !== player.id;
  return isHelping && (player.target.x - player.position.x) * team.direction < 0 && standsOffside(simulation, player);
}

// Exclusive jobs are handed over atomically; cancelling one must not create a second presser.
function handOverJob(player, target) {
  assign(player, { role: 'block', target, coveringId: null, laneTargetId: null });
  player.gait = movementGait(player.role, pointDistance(player.position, target));
}
