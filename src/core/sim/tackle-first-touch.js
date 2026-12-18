import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import { simulationRuntime } from './simulation-runtime.js';

const settings = SANTRA_DATA.careerTackleTouch;

function recentStandingWin(simulation, owner) {
  const contact = simulation.defending.lastContact;
  if (contact?.contact !== 'ball' || contact.defenderId !== owner.id || contact.recoverTick != null) return null;
  const gainedAt = simulation.ball.ownerSinceTick * MATCH_SIM_DATA.clock.stepSeconds;
  return contact.time === gainedAt && simulation.time - gainedAt < settings.settleSeconds ? contact : null;
}

// Use normal owned-ball movement for a brief exit touch. Do not block opponent challenges.
export function keepTackleFirstTouchClose(simulation, owner, control) {
  if (!control.career || !control.stick.strength || simulation.ball.carry) return false;
  const contact = recentStandingWin(simulation, owner);
  if (!contact) return false;
  const opponent = simulationRuntime(simulation).byId.get(contact.victimId);
  if (!opponent) return false;
  const x = opponent.position.x - owner.position.x, y = opponent.position.y - owner.position.y;
  return x * control.stick.x + y * control.stick.y <= Math.hypot(x, y) * settings.towardThreshold;
}
