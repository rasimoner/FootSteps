import STRIKE_DATA from '../../data/match-sim-strikes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { activeStrike, beginStrike, commitStrike, standOverBall, strikeStepStart } from './strike-process.js';
import { continueStrike } from './strike-release.js';

const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;

/* The team's own strikes, for both sides alike. The wind-up starts early enough for the contact to fall where
   the owner's waiting time ends, so a visible swing does not slow the game down. */
export function continuePlannedStrike(simulation, owner) {
  const strike = activeStrike(simulation.ball);
  if (strike?.contactAt == null) { delete simulation.ball.strike; return false; }
  standOverBall(owner);
  continueStrike(simulation, owner);
  return true;
}

export function beginPlannedStrike(simulation, owner, passHoldSeconds) {
  const action = plannedAction(simulation);
  if (!action) return false;
  const swung = strikeStepStart(simulation) + STRIKE_DATA[action].plannedWindupSeconds;
  const waited = simulation.ball.ownerSinceTick * stepSeconds + (action === 'shot' ? MATCH_SIM_DATA.shooting.releaseSeconds : passHoldSeconds);
  // A pass can still change its mind while he looks up; a shot has been decided.
  if (action === 'pass' && waited > swung + epsilon) return false;
  commitStrike(simulation, beginStrike(simulation, owner, { action }), Math.max(swung, waited));
  standOverBall(owner);
  continueStrike(simulation, owner);
  return true;
}

function plannedAction(simulation) {
  const { ball, ownerDecision, passing } = simulation;
  if (!usesCareerGameplayRules(simulation) || ball.ownerId == null) return null;
  if (ownerDecision.selected === 'shot') return 'shot';
  return ownerDecision.selected === 'pass' && passing.selected && !passing.technique ? 'pass' : null;
}
