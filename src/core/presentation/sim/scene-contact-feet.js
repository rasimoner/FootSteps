import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { plantSimulationFeet } from './scene-footwork.js';
import { poseFreeKickApproach, poseFreeKickFeet } from './scene-free-kick-feet.js';
import { poseStandingPokeFeet } from './scene-standing-poke.js';
import { observedOpenPlayStrike, poseOpenPlayStrike } from './scene-strike.js';

export function poseSimulationContactFoot(runtime, actor, context) {
  if (actor.sceneBicycle) { actor.scenePlants = {}; return; }
  const contact = freeKickStrike(actor, context);
  if (contact) return poseFreeKickContact(runtime, actor, { contact, time: context.frame.physicsTime });
  plantSimulationFeet(runtime, actor, context.seconds);
  if (actor.keeper) return;
  poseFreeKickApproach(runtime, actor, context);
  const strike = openPlayStrikeContact(actor, context);
  if (strike) return poseOpenPlayStrike(runtime, actor, { contact: strike, time: context.frame.physicsTime });
  if (actor.act?.name === 'standingPoke') return poseStandingPokeFeet(runtime, actor, context);
  actor.scenePokePlant = null;
  if (actor.motion?.name === 'tackle') return poseSlideContact(runtime, actor, context);
  if (!actor.motion) return poseGroundContact(runtime, actor, context);
}

function openPlayStrikeContact(actor, { sample, frame }) {
  return ['shot', 'pass'].includes(actor.act?.name) ? observedOpenPlayStrike(sample, frame) : null;
}

function freeKickStrike(actor, { sample, frame }) {
  if (actor.keeper || !['shot', 'pass'].includes(actor.act?.name)) return null;
  const last = frame.contacts.findLast(item => isFootContact(item, sample.id) && item.time <= frame.physicsTime);
  return last?.type === 'shot' && last.restartKind === 'freeKick' ? last : null;
}

function poseFreeKickContact(runtime, actor, { contact, time }) {
  poseFreeKickFeet(runtime, actor, { contact, elapsed: time - contact.time });
  actor.scenePlants = {};
}

function poseGroundContact(runtime, actor, { sample, frame }) {
  const time = observedFootContact(sample, frame);
  // From the wind-up on the boots belong to the strike; a touch in between is only the ball rolling with him.
  if (sample.strike && time >= sample.strike.beganAt) return;
  const elapsed = frame.physicsTime - time, settings = SIM_VIEW_DATA.pose;
  if (elapsed < 0 || elapsed >= settings.ballContactSeconds || frame.ball.position.y > settings.chestControlHeight) return;
  const target = new THREE.Vector3().copy(frame.ball.position);
  if (target.clone().setY(0).distanceTo(actor.pos) > settings.maximumFootReachMetres) return;
  if (actor.sceneTouchTime !== time) {
    actor.sceneTouchTime = time;
    actor.sceneTouchFoot = nearestBoot(actor, target);
  }
  delete actor.scenePlants?.[actor.sceneTouchFoot];
  target.y = Math.max(settings.plantHeight, target.y - MATCH_SIM_DATA.ball.radius);
  runtime.footIK(actor, actor.sceneTouchFoot, target, 1 - elapsed / settings.ballContactSeconds);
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
  if (['pass', 'shot'].includes(event.type)) return event.fromId === playerId;
  return event.type === 'firstTouch' && event.toId === playerId && event.height < SIM_VIEW_DATA.pose.chestControlHeight;
}

function nearestBoot(actor, target) {
  const distance = side => actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()).distanceTo(target);
  return distance('Left') < distance('Right') ? 'Left' : 'Right';
}
