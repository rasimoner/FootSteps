import MATCH_SIM_DATA from '../../data/match-sim.json';
import { evaluateSimulationPass } from './pass-evaluation.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesNaturalMatchClock } from './simulation-clock.js';

const settings = MATCH_SIM_DATA.careerOwnerContinuity;

export function stabilizeSimulationOwnerPlan(simulation, owner, options) {
  if (!continuityEnabled(simulation, owner)) return options;
  const previous = simulation.ownerDecision.intent;
  const sameOwner = previous?.ownerId === owner.id && previous.sinceTick >= simulation.ball.ownerSinceTick;
  const next = sameOwner ? retainRecentPlan(simulation, options, previous) : options;
  const kind = next.selected;
  const sinceTick = sameOwner && previous.kind === kind ? previous.sinceTick : simulation.tick;
  return { ...next, intent: { kind, ownerId: owner.id, sinceTick } };
}

function continuityEnabled(simulation, owner) {
  return usesNaturalMatchClock(simulation) && simulation.clock.pauseHalfPreparation && simulation.automaticPasses
    && !simulation.passing.requested && simulation.ownerDecision.forcedPlayerId !== owner.id;
}

function retainRecentPlan(simulation, options, previous) {
  const elapsed = (simulation.tick - previous.sinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  if (previous.kind === options.selected || options.selected === 'shot' || elapsed >= settings.holdSeconds) return options;
  const deficit = options[options.selected].score - options[previous.kind].score;
  if (deficit > settings.scoreMargin) return options;
  if (previous.kind === 'pass') return retainSafePass(simulation, options);
  if (previous.kind === 'dribble' && options.dribble.safeSeconds >= settings.minimumDribbleSafetySeconds) {
    return { ...options, selected: 'dribble' };
  }
  return options;
}

function retainSafePass(simulation, options) {
  const previous = simulation.passing.selected, challenger = options.pass.option;
  if (!previous || !challenger || previous.toId !== challenger.toId || previous.lofted !== challenger.lofted) return options;
  const receiver = simulationRuntime(simulation).byId.get(previous.toId);
  if (!receiver || !simulationPlayerAvailable(receiver)) return options;
  const current = evaluateSimulationPass(simulation, previous);
  if (!current.safe || !current.reachable) return options;
  return { ...options, selected: 'pass', pass: { ...options.pass, option: current } };
}
