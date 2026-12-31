import STRIKE_DATA from '../../data/match-sim-strikes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { evaluateSimulationPassAhead } from './pass-evaluation.js';
import { activeStrike, beginStrike, commitStrike, standOverBall, strikeStepStart } from './strike-process.js';
import { continueStrike } from './strike-release.js';

const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;

/* The team's own strikes, for both sides alike. The wind-up starts early enough for the contact to fall where
   the owner's waiting time ends, so a visible swing does not slow the game down. The leg goes up only for a pass
   whose lane will still be open when it comes down, and with an opponent at his back by enough for him to step into it
   meanwhile; until then he keeps looking with both feet on the ground. */
export function beginPlannedStrike(simulation, owner, passHoldSeconds) {
  const action = plannedAction(simulation);
  if (!action) return false;
  const swung = strikeStepStart(simulation) + STRIKE_DATA[action].plannedWindupSeconds;
  const waited = simulation.ball.ownerSinceTick * stepSeconds + (action === 'shot' ? MATCH_SIM_DATA.shooting.releaseSeconds : passHoldSeconds);
  // A pass can still change its mind while he looks up; a shot has been decided.
  if (action === 'pass' && waited > swung + epsilon) return false;
  const contactAt = Math.max(swung, waited);
  if (!laneOpenAt(simulation, action, { contactAt, spareSeconds: isPressed(simulation, owner) ? STRIKE_DATA.pressedSpareSeconds : 0 })) { reconsiderPass(simulation); return false; }
  commitStrike(simulation, beginStrike(simulation, owner, { action }), { earliest: contactAt });
  swingOn(simulation, owner);
  return true;
}

const isPressed = ({ defending: { standing } }, { id }) => standing?.playerId === id && standing.pressedSinceTick != null;

export function continuePlannedStrike(simulation, owner, thinkAgain) {
  const strike = activeStrike(simulation.ball);
  if (strike?.contactAt == null || !(keepsItsLane(simulation, strike) || changesTarget(simulation, strike, thinkAgain))) {
    delete simulation.ball.strike;
    return false;
  }
  swingOn(simulation, owner);
  return true;
}

function swingOn(simulation, owner) {
  standOverBall(owner);
  continueStrike(simulation, owner);
}

// A pass off a dead ball and one the player asked for are played as they were asked for.
function keepsItsLane(simulation, { action, pass, request, contactAt }) {
  return !!pass || !!request || laneOpenAt(simulation, action, { contactAt, isUnderway: true });
}

/* The lane has closed under the raised leg. He thinks again and swings at what he chooses now. While that is still a
   pass without a lane the leg waits, as long as a leg may; a dribble or a shield puts it down. */
function changesTarget(simulation, strike, thinkAgain) {
  reconsiderPass(simulation);
  thinkAgain();
  const action = plannedAction(simulation), now = strikeStepStart(simulation);
  if (!action) return false;
  const { downswingSeconds, plannedWindupSeconds } = STRIKE_DATA[action];
  const contactAt = Math.max(now + downswingSeconds, strike.beganAt + plannedWindupSeconds), open = laneOpenAt(simulation, action, { contactAt });
  if (!open && now - strike.beganAt >= STRIKE_DATA.maximumHoldSeconds) return false;
  strike.action = action;
  commitStrike(simulation, strike, { earliest: open ? contactAt : now + stepSeconds + plannedWindupSeconds });
  return true;
}

function laneOpenAt(simulation, action, { contactAt, spareSeconds = 0, isUnderway = false }) {
  const { requested, selected } = simulation.passing;
  if (action === 'shot') return true;
  if (!selected || requested) return !!selected;
  const { reachable, safe, minimumMargin } = evaluateSimulationPassAhead(simulation, { ...selected, isUnderway }, contactAt - strikeStepStart(simulation));
  return reachable && safe && minimumMargin >= spareSeconds;
}

function reconsiderPass({ passing, tick }) {
  passing.selected = null;
  passing.nextEvaluationTick = tick;
}

function plannedAction(simulation) {
  const { ball, ownerDecision, passing } = simulation;
  if (!usesCareerGameplayRules(simulation) || ball.ownerId == null) return null;
  if (ownerDecision.selected === 'shot') return 'shot';
  return ownerDecision.selected === 'pass' && passing.selected && !passing.technique ? 'pass' : null;
}
