import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { claimBoot, freeBoots } from './scene-boot-claims.js';
import { poseRestartApproach, poseRestartFeet } from './scene-restart-feet.js';
import { poseStandingPokeFeet } from './scene-standing-poke.js';
import { observedOpenPlayStrike, poseOpenPlayStrike } from './scene-strike.js';

const KICKS = ['shot', 'pass'];

export function poseSimulationContactFoot(runtime, actor, context) {
  freeBoots(actor);
  if (actor.sceneBicycle) { actor.scenePlants = {}; return; }
  const contact = restartKick(actor, context);
  if (contact) return poseRestartKick(runtime, actor, { contact, time: context.frame.physicsTime });
  if (actor.keeper) return;
  poseRestartApproach(runtime, actor, context);
  const strike = openPlayStrikeContact(actor, context);
  if (strike) return poseOpenPlayStrike(runtime, actor, { contact: strike, time: context.frame.physicsTime });
  if (actor.act?.name === 'standingPoke') return poseStandingPokeFeet(runtime, actor, context);
  actor.scenePokePlant = null;
  if (actor.motion?.name === 'tackle') return poseSlideContact(runtime, actor, context);
  if (!actor.motion) return poseGroundContact(runtime, actor, context);
}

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
    const { target, share } = withinReach(actor, touchOf(actor, side, touch) ?? { position: frame.ball.position, weight: 0 });
    const before = reached[side] ?? 0, pace = reachPace(actor, { side, target, seconds });
    const weight = THREE.MathUtils.clamp(share, before - pace, before + pace);
    if (weight > 0) reachForBall(runtime, actor, { side, target, weight });
  }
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
  actor.scenePlants[side] = { target: boot.clone(), facing: actor.heading };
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

/* How much of its way to the ball a boot makes in one picture. A ball that arrives in the middle of a step can be
   known of too late: a far boot is then still on its way when it is touched. */
function reachPace(actor, { side, target, seconds }) {
  if (!(seconds > 0 && seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds)) return 1;
  const way = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()).distanceTo(target);
  return SIM_VIEW_DATA.pose.reachMetresPerSecond * seconds / Math.max(way, Number.EPSILON);
}

// The boot stretches towards a ball that is just out of reach, and gives up on it little by little as it rolls away.
function withinReach(actor, { position, weight }) {
  const { maximumFootReachMetres, footReachFadeMetres, plantHeight } = SIM_VIEW_DATA.pose;
  const offset = new THREE.Vector3().copy(position).setY(0).sub(actor.pos), beyond = offset.length() - maximumFootReachMetres;
  return { target: offset.clampLength(0, maximumFootReachMetres).add(actor.pos).setY(Math.max(plantHeight, position.y - MATCH_SIM_DATA.ball.radius)),
    share: weight * (1 - THREE.MathUtils.smoothstep(beyond, 0, footReachFadeMetres)) };
}

// A restart can move the ball before the slide clip has finished.
function poseSlideContact(runtime, actor, { sample, frame }) {
  const event = frame.contacts.findLast(item => item.type === 'tackle' && item.fromId === sample.id
    && item.kind === 'sliding' && item.time <= frame.physicsTime);
  if (!event?.toPos || !['ball', 'player'].includes(event.contact)) return;
  const settings = SIM_VIEW_DATA.pose, elapsed = frame.physicsTime - event.time;
  const target = new THREE.Vector3(event.toPos.x, settings.plantHeight, event.toPos.y);
  if (elapsed >= settings.ballContactSeconds || target.distanceTo(actor.pos) > settings.maximumFootReachMetres) return;
  if (actor.sceneSlideContactTime !== event.time) {
    actor.sceneSlideContactTime = event.time;
    actor.sceneSlideContactFoot = nearestBoot(actor, target);
  }
  runtime.footIK(actor, actor.sceneSlideContactFoot, target, 1 - elapsed / settings.ballContactSeconds);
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

function nearestBoot(actor, target) {
  const distance = side => actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()).distanceTo(target);
  return distance('Left') < distance('Right') ? 'Left' : 'Right';
}
