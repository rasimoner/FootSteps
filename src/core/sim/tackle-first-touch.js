import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = MATCH_SIM_DATA.duels.standingWinTouch;

function recentStandingWin(simulation, owner) {
  const contact = simulation.defending.lastContact;
  if (contact?.contact !== 'ball' || contact.defenderId !== owner.id || contact.recoverTick != null) return null;
  const gainedAt = simulation.ball.ownerSinceTick * MATCH_SIM_DATA.clock.stepSeconds;
  return contact.time === gainedAt && simulation.time - gainedAt < settings.settleSeconds ? contact : null;
}

// Use normal owned-ball movement for a brief exit touch. Do not block opponent challenges.
export function keepTackleFirstTouchClose(simulation, owner) {
  if (!usesCareerGameplayRules(simulation) || simulation.ball.carry) return false;
  const contact = recentStandingWin(simulation, owner);
  if (!contact) return false;
  const opponent = simulationRuntime(simulation).byId.get(contact.victimId);
  if (!opponent) return false;
  const x = opponent.position.x - owner.position.x, y = opponent.position.y - owner.position.y;
  const target = simulation.ownerDecision.dribble?.target ?? owner.target;
  const dx = target.x - owner.position.x, dy = target.y - owner.position.y;
  const distance = Math.hypot(dx, dy);
  return distance > 0 && x * dx + y * dy <= Math.hypot(x, y) * distance * settings.towardThreshold;
}
