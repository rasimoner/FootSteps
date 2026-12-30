import { simulationRuntime } from './simulation-runtime.js';
import { evaluateSimulationPass } from './pass-evaluation.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { releaseSimulationPass } from './pass-execution.js';
import { releaseOpenPlayShot } from './shot-execution.js';
import { endSimulationCarry } from './dribbling.js';
import { followSimulationBallOwner } from './ball-possession.js';
import { advanceStruckBall } from './ball-step.js';
import { manualShotOption } from './manual-shot.js';
import { planPlayerPass } from './player-pass.js';
import { placedPastKeeper } from './keeper-duel.js';
import { curlRoundKeeper } from './shot-curl.js';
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
  releaseStrike(simulation, owner, { strike, cue });
  advanceStruckBall(simulation, contact.time);
}

function strikeAim(simulation, owner, strike) {
  if (strike.action === 'shot') {
    const { target, style } = shotOption(simulation, owner, strike);
    return { target, style, lofted: false, curl: curlRoundKeeper(simulation, owner, { target, style }) };
  }
  const { request, pass } = strike;
  if (pass) return { target: pass.target, lofted: !!pass.lofted };
  if (!request) { const { target, lofted } = simulation.passing.selected; return { target, lofted, choosesMoment: true }; }
  const { target, lofted } = playerPass(simulation, owner, strike);
  return { target, lofted };
}

function shotOption(simulation, owner, { request, target }) {
  return request ? manualShotOption(simulation, owner, { ...request, settledLateral:target?.y }) : placedPastKeeper(simulation, owner, evaluateSimulationShot(simulation, owner));
}

// With his leg on its way he can no longer chip a ball that he meant to roll, nor the other way round, and he does not waver between two places.
function playerPass(simulation, owner, { receiverId, request, technique, committedAt, lofted, target }) {
  const receiver = simulationRuntime(simulation).byId.get(receiverId), isDecided = technique != null && committedAt != null;
  return planPlayerPass(simulation, owner, { receiver, ...isDecided ? { request: { ...request, lofted: !!lofted }, meant: target } : { request } });
}

function releaseStrike(simulation, owner, { strike, cue }) {
  if (strike.action === 'shot') { releaseOpenPlayShot(simulation, owner, { ...shotOption(simulation, owner, strike), ...cue }); return; }
  const option = passOption(simulation, owner, strike);
  endSimulationCarry(simulation);
  releaseSimulationPass(simulation, owner, { ...option, ...cue });
}

function passOption(simulation, owner, strike) {
  if (strike.pass) return strike.pass;
  return strike.request ? playerPass(simulation, owner, strike) : plannedPassOption(simulation);
}

// The lane was judged while the leg was up; the boot that meets the ball plays the pass.
function plannedPassOption(simulation) {
  const { requested, selected } = simulation.passing;
  return { ...evaluateSimulationPass(simulation, selected), autonomous: !requested };
}
