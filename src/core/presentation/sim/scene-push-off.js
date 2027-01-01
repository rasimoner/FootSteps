import FOOTING from '../../../data/match-sim-footing.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { fallSeconds, raisedHeel, stepTowards } from './scene-boot-step.js';
import { stretchOf } from './scene-leg-stretch.js';
import { drawnToe, toeFromBody, worldFromBody } from './scene-boot.js';

const { pushOff: settings } = STRIKE_VIEW, { easyFall } = FOOTING.pace;

/* A runner strikes with a boot that has a step of its own to finish. It pushes off the grass it stands on, or comes
   down once more when it was about to, and only then goes back for the ball. Returns where that boot is on the grass,
   or on its way there; null once it is free to swing, which it is at the latest when his leg does not get to it any more. */
export function finishOwnStep(actor, { swing: { strike, kind, time, onTheRun }, seen, stood, velocity }) {
  const before = seen ? seen.time : strike.beganAt, side = strike.foot, leaves = strike.dueAt - settings.leadSeconds[kind];
  if (!onTheRun || time >= leaves) return null;
  const step = seen ? seen.ownStep : beginOwnStep(actor, { side, stood: stood[side], before, leaves, velocity });
  if (!step || outOfReach(actor, side, step)) return null;
  if (step.down) return { ...step, target: settledOnGrass(step.target, time - before), heelUp: raisedHeel(actor, step) };
  return { ...step, ...stepTowards({ actor, side, foot: worldFromBody(actor, drawnToe(actor, seen, side)), spot: step.spot, time, before, lands: step.lands }) };
}

/* Once it has pushed off, how far its heel is still up: it comes level again on the way back. Null for a boot that did
   not push off in this strike. */
export function heelAfterPushOff(actor, { swing: { strike, ownStep, time }, seen, stood }) {
  if (ownStep) return ownStep.heelUp ?? 0;
  const side = strike.foot, left = seen ? seen.heelUp : stood[side] && raisedHeel(actor, { side, target: stood[side] });
  return left == null ? null : left * Math.max(0, 1 - (time - (seen ? seen.time : strike.beganAt)) / settings.levelSeconds);
}

// Up on his toes as far as he gets, his leg is too short for that boot: he would drag it along.
function outOfReach(actor, side, { down, target }) {
  if (!down) return false;
  const { hip, ankle, leg } = stretchOf(actor, side, { toe: target, facing: actor.heading, heelUp: raisedHeel(actor, { side, target }) });
  return hip.distanceTo(ankle) > leg;
}

function beginOwnStep(actor, { side, stood, before, leaves, velocity }) {
  if (stood) return { side, target: stood, down: true };
  const toe = toeFromBody(actor, side), lands = before + fallSeconds(toe.y - STANDING_TOE);
  if (toe.z < settings.aheadMetres || lands + settings.shortestSeconds > leaves) return null;
  return { side, spot: worldFromBody(actor, toe).addScaledVector(velocity, lands - before).setY(STANDING_TOE), lands };
}

// The button may catch that boot just over the grass: he still puts it down to push off.
const settledOnGrass = (target, seconds) => target.clone().setY(Math.max(STANDING_TOE, target.y - easyFall * seconds));
