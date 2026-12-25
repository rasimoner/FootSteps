import { simulationRuntime } from './simulation-runtime.js';
import { evaluateSimulationPass } from './pass-evaluation.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { releaseSimulationPass } from './pass-execution.js';
import { releaseOpenPlayShot } from './shot-execution.js';
import { endSimulationCarry } from './dribbling.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { advanceStruckBall } from './ball-step.js';
import { manualPassOption, manualPassTarget, manualShotOption } from './manual-strike.js';
import { activeStrike, prepareStrike, strikeContact, strikeDue } from './strike-process.js';

/* Where a strike is going, and what happens at its contact. The player's strikes carry his request; the
   team's own ones read the plan the owner decided on. Everything between press and contact is shared. */
export function continueStrike(simulation, owner) {
  prepareStrike(simulation, owner, strikeAim(simulation, owner, simulation.ball.strike));
}

export function finishStrike(simulation, owner) {
  followSimulationBallOwner(simulation);
  if (!strikeDue(simulation)) return;
  const strike = activeStrike(simulation.ball), contact = strikeContact(simulation, owner, strikeAim(simulation, owner, strike));
  if (!contact) return;
  simulation.ball.position = contact.position;
  delete simulation.ball.strike;
  const { technique, foot, lofted, beganAt, committedAt } = strike, cue = { contactTime: contact.time, strike: { technique, foot, lofted, beganAt, committedAt } };
  if (releaseStrike(simulation, owner, { strike, cue })) advanceStruckBall(simulation, contact.time);
}

function strikeAim(simulation, owner, strike) {
  if (strike.action === 'shot') { const { target, style } = shotOption(simulation, owner, strike); return { target, style, lofted: false }; }
  const { request, crossTarget, pass } = strike;
  if (pass) return { target: pass.target, lofted: !!pass.lofted };
  if (!request) { const { target, lofted } = simulation.passing.selected; return { target, lofted }; }
  return { target: manualPassTarget(simulation, owner, manualCommand(simulation, strike)), lofted: !!crossTarget || request.kind === 'loft' };
}

function shotOption(simulation, owner, { request }) {
  return request ? manualShotOption(simulation, owner, request) : evaluateSimulationShot(simulation, owner);
}

const manualCommand = (simulation, { receiverId, request, crossTarget }) => ({ receiver: simulationRuntime(simulation).byId.get(receiverId), request, crossTarget });

function releaseStrike(simulation, owner, { strike, cue }) {
  if (strike.action === 'shot') { releaseOpenPlayShot(simulation, owner, { ...shotOption(simulation, owner, strike), ...cue }); return true; }
  const option = passOption(simulation, owner, strike);
  if (!option) { reconsiderPass(simulation); return false; }
  endSimulationCarry(simulation);
  releaseSimulationPass(simulation, owner, { ...option, ...cue });
  return true;
}

function passOption(simulation, owner, strike) {
  if (strike.pass) return strike.pass;
  return strike.request ? manualPassOption(simulation, owner, manualCommand(simulation, strike)) : plannedPassOption(simulation);
}

// The lane is read again at the contact: a pass that has just been closed stays an unfinished swing.
function plannedPassOption(simulation) {
  const { requested, selected } = simulation.passing, current = evaluateSimulationPass(simulation, selected);
  return requested || (current.reachable && current.safe) ? { ...current, autonomous: !requested } : null;
}

function reconsiderPass(simulation) {
  simulation.passing.selected = null;
  simulation.passing.nextEvaluationTick = simulation.tick;
}
