import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { acquireSimulationBall } from './ball-possession.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { simulationRuntime } from './simulation-runtime.js';
import { releaseSimulationPass } from './pass-execution.js';
import { launchToArriveIn } from './ball-launch.js';
import { noSpin, rollingSpin } from './ball-spin.js';
import { strikeContactOn } from './strike-contact.js';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { isKeeperDown } from './keeper-fall.js';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { beginKeeperPunt, stepKeeperPunt } from './keeper-punt.js';
import { beginKeeperThrow, stepKeeperThrow } from './keeper-throw.js';

const settings = MATCH_SIM_DATA.goalkeeper;

export function keeperCanHandleSimulationBall(simulation, keeper, touching) {
  const team = simulation.teams.find(candidate => candidate.id === keeper.teamId);
  return keeper.slot === 'GK' && simulation.ball.backpassTeamId !== team.id && simulationPenaltyAreaContains(team, touching.position)
    && Math.hypot(touching.velocity.x, touching.velocity.y, touching.verticalVelocity) <= MATCH_SIM_DATA.goalkeeper.claimSpeed;
}

export function claimSimulationKeeperBall(simulation, keeper, result = {}) {
  const taken = usesCareerGameplayRules(simulation) ? { height: simulation.ball.height, keeperPosition: { ...keeper.position } } : null;
  settleSimulationPass(simulation, { position: simulation.ball.position, controlled: true, playerId: keeper.id, teamId: keeper.teamId, time: result.time });
  acquireSimulationBall(simulation, keeper);
  Object.assign(simulation.ball, { heldBy: keeper.id, heldSinceTick: simulation.tick, shot: null, assist: null, backpassTeamId: null,
    flight: null, carry: null, height: MATCH_SIM_DATA.goalkeeper.carryHeight, spin: noSpin() });
  delete simulation.ball.keeperPunt;
  delete simulation.ball.keeperThrow;
  delete keeper.keeper.puntRecoveryUntilTick;
  delete keeper.keeper.asked;
  keeper.keeper.mode = 'holding';
  emitSimulationEvent(simulation, { type: 'keeperClaim', time: result.time ?? simulation.time, fromId: keeper.id, fromPos: { ...simulation.ball.position },
    toPos: { ...simulation.ball.position }, success: true, kind: result.kind ?? 'loose', ...taken });
}

export function advanceSimulationKeeperPossession(simulation, control) {
  const ball = simulation.ball;
  const keeper = simulationRuntime(simulation).byId.get(ball.heldBy);
  if (!keeper) return;
  Object.assign(ball, { position: { ...keeper.position }, velocity: { ...keeper.velocity }, height: MATCH_SIM_DATA.goalkeeper.carryHeight, spin: noSpin() });
  if (isKeeperDown(keeper)) { rememberRequest(keeper, control); return; }
  if (continueKeeperDelivery(simulation, keeper)) return;
  if (keeper.keeper.asked) { serveRequest(simulation, keeper); return; }
  const waiting = (simulation.tick - ball.heldSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  if (control?.derby && control.playerId === keeper.id && control.receiver) {
    return distributeKeeperBall(simulation, keeper, control);
  }
  if (waiting >= MATCH_SIM_DATA.goalkeeper.holdSeconds) distributeKeeperBall(simulation, keeper);
}

// A pass that is asked for while he still lies on the ball is played as soon as he stands.
function rememberRequest(keeper, control) {
  if (control?.derby && control.playerId === keeper.id && control.receiver) keeper.keeper.asked = { toId: control.receiver.id, kind: control.request.kind };
}

function serveRequest(simulation, keeper) {
  const { toId, kind } = keeper.keeper.asked;
  delete keeper.keeper.asked;
  distributeKeeperBall(simulation, keeper, { receiver: simulationRuntime(simulation).byId.get(toId), request: { kind } });
}

/* A loose ball that comes to rest beside him while he is still down is his: he rolls over it. */
export function gatherFromGround(simulation) {
  const { ball } = simulation;
  if (ball.ownerId != null || ball.heldBy != null || ball.restart || ball.shot && !ball.shot.saved || simulation.referee.stoppage) return;
  const keeper = simulation.teams.flatMap(({ players }) => players).find(player => isKeeperDown(player) && isWithinGrasp(player, simulation));
  if (keeper && keeperCanHandleSimulationBall(simulation, keeper, ball)) claimSimulationKeeperBall(simulation, keeper);
}

function isWithinGrasp({ id, position }, { ball, tick }) {
  const { gatherMetres, gatherHeight, gatherSpeed } = SAVES.down;
  return !(ball.excludedId === id && tick < ball.controlAfterTick) && ball.height <= gatherHeight
    && pointDistance(position, ball.position) <= gatherMetres && Math.hypot(ball.velocity.x, ball.velocity.y) <= gatherSpeed;
}

function continueKeeperDelivery(simulation, keeper) {
  const { keeperPunt, keeperThrow } = simulation.ball;
  const step = keeperPunt?.keeperId === keeper.id ? stepKeeperPunt : keeperThrow?.keeperId === keeper.id ? stepKeeperThrow : null;
  if (!step) return false;
  const outlet = step(simulation, keeper);
  if (outlet) releaseKeeperDistribution(simulation, keeper, outlet);
  return true;
}

function outletKind(keeper, distance, control) {
  if (control) return control.request.kind === 'loft' || distance > MATCH_SIM_DATA.goalkeeper.distributionDistance ? 'punt' : 'throw';
  return keeper.instruction === 'longGK' || distance > MATCH_SIM_DATA.goalkeeper.distributionDistance ? 'punt' : 'throw';
}

function distributeKeeperBall(simulation, keeper, control) {
  const team = simulation.teams.find(candidate => candidate.id === keeper.teamId);
  const receiver = control?.receiver ?? keeperOutlet(simulation, team, keeper);
  if (!receiver) return;
  const distance = pointDistance(keeper.position, receiver.position);
  const kind = outletKind(keeper, distance, control);
  const outlet = { toId: receiver.id, target: { ...receiver.position }, kind };
  if (!usesCareerGameplayRules(simulation)) releaseKeeperDistribution(simulation, keeper, outlet);
  else if (kind === 'punt') beginKeeperPunt(simulation, keeper, outlet);
  else beginKeeperThrow(simulation, keeper, outlet);
}

function releaseKeeperDistribution(simulation, keeper, { toId, target, kind }) {
  const ball = simulation.ball, contact = kind === 'punt' && usesCareerGameplayRules(simulation) ? { fromPos: { ...ball.position }, height: ball.height } : null;
  ball.heldBy = null;
  releaseSimulationPass(simulation, keeper, { toId, target, lofted: kind === 'punt' });
  const from = { position: contact?.fromPos ?? keeper.position, height: contact?.height ?? settings.carryHeight };
  Object.assign(ball, kind === 'punt' ? puntedBall(from, target) : thrownBall(from, target), { backpassTeamId: null });
  keeper.keeper.mode = 'distribution';
  if (contact) keeper.keeper.puntRecoveryUntilTick = simulation.tick + simulationDurationTicks(settings.punt.recoverySeconds);
  emitSimulationEvent(simulation, { type: 'keeperDistribution', fromId: keeper.id, toId, fromPos: { ...keeper.position }, toPos: target, ...contact, kind, success: true });
}

// He punts it as far as he can, towards his man; a throw he sends rolling out of his hand.
function puntedBall(from, target) {
  const { carryMetres, carrySeconds } = settings.punt, share = carryMetres / pointDistance(from.position, target);
  const landing = { x: from.position.x + (target.x - from.position.x) * share, y: from.position.y + (target.y - from.position.y) * share };
  return launchToArriveIn(from, { position: landing, height: 0 }, { seconds: carrySeconds, contact: strikeContactOn('punt') });
}

function thrownBall({ position, height }, target) {
  const share = settings.throwSpeed / pointDistance(position, target), velocity = { x: (target.x - position.x) * share, y: (target.y - position.y) * share };
  return { position: { ...position }, velocity, height, verticalVelocity: 0, spin: rollingSpin(velocity) };
}

function keeperOutlet(simulation, team, keeper) {
  const preferred = MATCH_SIM_DATA.instructions[keeper.instruction]?.distributionDistance ?? settings.distributionDistance;
  const career = usesCareerGameplayRules(simulation);
  const rivals = career ? simulation.teams.find(candidate => candidate.id !== team.id).players.filter(simulationPlayerAvailable) : [];
  const candidates = team.players.filter(player => player.slot !== 'GK' && !player.sentOff && (!career || simulationPlayerAvailable(player)));
  const options = candidates.map(player => ({ player, distance: pointDistance(keeper.position, player.position) }))
    .filter(option => !career || option.distance >= MATCH_SIM_DATA.passing.minimumDistance);
  return options.reduce((best, option) => {
    const score = Math.abs(option.distance - preferred) + outletMarkingCost(option.player, rivals);
    return !best || score < best.score ? { player: option.player, score } : best;
  }, null)?.player;
}

function outletMarkingCost(player, rivals) {
  const { freeDistance, distanceCost } = MATCH_SIM_DATA.goalkeeper.outletMarking;
  const space = rivals.reduce((closest, rival) => Math.min(closest, pointDistance(player.position, rival.position)), freeDistance);
  return (freeDistance - space) * distanceCost;
}
