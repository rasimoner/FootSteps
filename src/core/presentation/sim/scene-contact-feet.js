import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { nearestBoot, reachPace, withinReach } from './scene-ball-reach.js';
import { toesBelowThigh } from './scene-thigh-control.js';
import { poseDribbleTouch, poseTakingTouch } from './scene-dribble-feet.js';
import { claimBoot, freeBoots } from './scene-boot-claims.js';
import { plantAt } from './scene-plant.js';
import { poseRestartApproach, poseRestartFeet } from './scene-restart-feet.js';
import { poseSlideFeet } from './scene-slide-feet.js';
import { isPoking, poseStandingPokeFeet } from './scene-standing-poke.js';
import { observedOpenPlayStrike, poseOpenPlayStrike } from './scene-strike.js';

const KICKS = ['shot', 'pass'];

export function poseSimulationContactFoot(runtime, actor, context) {
  freeBoots(actor);
  if (actor.sceneBicycle || actor.sceneAcrobatics) { actor.scenePlants = {}; return; }
  const contact = restartKick(actor, context);
  if (contact) return poseRestartKick(runtime, actor, { contact, time: context.frame.physicsTime });
  if (actor.keeper) return;
  poseRestartApproach(runtime, actor, context);
  const strike = openPlayStrikeContact(actor, context);
  if (strike) return poseOpenPlayStrike(runtime, actor, { contact: strike, time: context.frame.physicsTime });
  if (isPoking(actor)) return poseStandingPokeFeet(runtime, actor, { ...context, dribbles: isDribblingBall(context) });
  actor.scenePokePlant = null;
  if (actor.motion?.name === 'tackle') return poseSlideFeet(actor, context);
  poseFeetAtBall(runtime, actor, context);
}

function poseFeetAtBall(runtime, actor, context) {
  const { sample, frame: { ball, physicsTime } } = context;
  if (isDribblingBall(context)) return poseDribbleTouch(actor, ball);
  if (isTakingBall(sample, ball)) return poseTakingTouch(actor, ball.touch, physicsTime);
  actor.sceneTaking = null;
  if (!actor.motion) poseGroundContact(runtime, actor, context);
}

// The ball at his feet is drawn where his boots send it, which has its own touches.
const isDribblingBall = ({ sample, frame: { ball } }) => ball.boot !== undefined && ball.ownerId === sample.id;

export const isTakingBall = ({ id, teamId }, { touch, teamId: having, position }) => touch?.playerId === id && teamId !== having && position.y <= SIM_VIEW_DATA.pose.takingHeight;

function openPlayStrikeContact(actor, { sample, frame }) {
  return KICKS.includes(actor.act?.name) ? observedOpenPlayStrike(sample, frame) : null;
}

function restartKick(actor, { sample, frame }) {
  if (actor.keeper || !KICKS.includes(actor.act?.name)) return null;
  const last = frame.contacts.findLast(item => isFootContact(item, sample.id) && item.time <= frame.physicsTime);
  return KICKS.includes(last?.type) && last.restartKind && last.restartKind !== 'throwIn' ? last : null;
}

function poseRestartKick(runtime, actor, { contact, time }) {
  poseRestartFeet(runtime, actor, { contact, elapsed: time - contact.time });
  actor.scenePlants = {};
}

function poseGroundContact(runtime, actor, { sample, frame, seconds }) {
  const touch = groundTouch(sample, frame), reached = actor.sceneReach ?? {};
  if (touch) noteTouch(actor, touch);
  actor.sceneReach = {};
  if (touch?.made && isDribbling(actor, sample, frame)) return stepOffBall(actor, reached);
  for (const side of ['Left', 'Right']) {
    const { target, share } = wayToBall(actor, side, touchOf(actor, side, touch) ?? { position: frame.ball.position, weight: 0 });
    const before = reached[side] ?? 0, pace = reachPace(actor, { side, target, seconds });
    const weight = THREE.MathUtils.clamp(share, before - pace, before + pace);
    if (weight > 0) reachForBall(runtime, actor, { side, target, weight });
  }
}

// Where that boot goes for a touch: to the ball, or below the thigh that the ball comes down on.
function wayToBall(actor, side, touch) {
  const { target, share } = withinReach(actor, touch);
  return { target: toesBelowThigh(actor, side, touch.position) ?? target, share };
}

// One boot meets the ball: the one that was nearest to it when the touch came into sight.
function noteTouch(actor, { time, position }) {
  if (actor.sceneTouch?.time !== time) actor.sceneTouch = { time, side: nearestBoot(actor, position) };
}

const touchOf = (actor, side, touch) => side === actor.sceneTouch?.side ? touch : null;

const isDribbling = (actor, sample, frame) => frame.ball.carry?.playerId === sample.id && actor.vel.length() >= SIM_VIEW_DATA.pose.dribblingSpeed;

/* A runner's touch is part of his step: the boot that has met the ball stays where it met it and goes down onto the
   grass there, or on with its swing. It never rides along on the ball. */
function stepOffBall(actor, reached) {
  const { side } = actor.sceneTouch, boot = actor.sceneBoots?.[side];
  if (!reached[side] || !boot || boot.y > SIM_VIEW_DATA.pose.plantHeight + STANDING_TOE) return;
  actor.scenePlants[side] = plantAt(actor, side, { toe: boot });
  delete actor.sceneSteps[side];
}

function reachForBall(runtime, actor, { side, target, weight }) {
  actor.sceneReach[side] = weight;
  claimBoot(actor, side, weight);
  runtime.footIK(actor, side, target, weight);
}

/* The boot goes out to a touch during the step before it, and lets go of the ball again a moment after it, so that one
   that was too far away still gets there. From the wind-up
   on the boots belong to the strike; a touch in between is only the ball rolling with him. */
function groundTouch(sample, frame) {
  const { ballContactSeconds, ballHoldSeconds, minimumStepSeconds, chestControlHeight } = SIM_VIEW_DATA.pose, time = observedFootContact(sample, frame), next = frame.ball.touch;
  const since = frame.physicsTime - time, leaving = since < -minimumStepSeconds ? 0 : 1 - Math.max(0, since - ballHoldSeconds) / (ballContactSeconds - ballHoldSeconds);
  const reaching = next?.playerId === sample.id ? 1 - (next.time - frame.physicsTime) / MATCH_SIM_DATA.clock.stepSeconds : 0;
  const touch = reaching > leaving ? { ...next, weight: reaching } : { time, position: frame.ball.position, weight: leaving, made: since > minimumStepSeconds };
  return touch.weight <= 0 || touch.position.y > chestControlHeight || sample.strike && touch.time >= sample.strike.beganAt ? null : touch;
}

function observedFootContact(sample, frame) {
  const carry = frame.ball.carry;
  if (carry?.playerId === sample.id) {
    const dribbleTime = carry.touchTick == null ? -Infinity : carry.touchTick * MATCH_SIM_DATA.clock.stepSeconds;
    if (carry.skill?.kind !== 'juggle') return dribbleTime;
    const recovery = frame.contacts.findLast(event => event.type === 'firstTouch' && isFootContact(event, sample.id) && event.time <= frame.physicsTime);
    return Math.max(dribbleTime, recovery?.time ?? -Infinity);
  }
  const contact = frame.contacts.findLast(event => isFootContact(event, sample.id) && event.time <= frame.physicsTime);
  return contact?.time ?? -Infinity;
}

function isFootContact(event, playerId) {
  if (KICKS.includes(event.type)) return event.fromId === playerId;
  return event.type === 'firstTouch' && event.toId === playerId && event.height < SIM_VIEW_DATA.pose.chestControlHeight;
}
