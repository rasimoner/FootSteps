import { technicalTurnAnimation } from './scene-turn-animation.js';
import { ACTIONS } from '../match3d/newview/actions.js';
import { MOTIONS } from '../match3d/newview/runtime.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { simulationCarrySkillData } from '../../sim/carry-skill-data.js';
import { observedOpenPlayStrike, strikePreparationWeight } from './scene-strike.js';
import { pokeWith } from './scene-standing-poke.js';
import { PUNT_ACTION } from './scene-keeper-punt.js';

export function simulationContactAnimation(sample, frame, actor) {
  // A strike is laid over the run afterwards; no other action plays under it.
  if (sample.strike) return {};
  const pending = pendingSimulationAnimation(sample, frame);
  if (pending) return pending;
  const approach = tackleApproach(sample.duel.tackle, actor);
  if (approach) return approach;
  const strike = observedOpenPlayStrike(sample, frame);
  if (strike && strike.time > frame.physicsTime) return { act: { ...actionAt(shotAnimationName(strike), strike.time), weight: strikePreparationWeight(frame.physicsTime - strike.time) } };
  const contact = lastAnimatedContact(sample, frame);
  if (!contact) return {};
  const name = animationName(contact, sample);
  if (MOTIONS[name]) {
    const motion = motionAt(name, contact.time);
    return frame.physicsTime - motion.t0 < actor.A[name].getClip().duration ? { motion } : {};
  }
  const act = actionAt(footedName(name, contact, actor), contact.time);
  return frame.physicsTime - act.t0 <= ACTIONS[name].dur ? { act } : {};
}

const footedName = (name, { time, toPos }, actor) => name === 'standingPoke' ? pokeWith(actor, time, toPos) : name;

// What came before his own strike is over: a fall he got up from to strike does not go on afterwards.
function lastAnimatedContact(sample, frame) {
  const last = frame.contacts.findLast(event => event.time <= frame.physicsTime && (event.strike ? event.fromId === sample.id : animationName(event, sample)));
  return last?.strike ? null : last;
}

function tackleApproach(tackle, actor) {
  if (!tackle) return null;
  const time = tackle.contactTick * MATCH_SIM_DATA.clock.stepSeconds;
  if (tackle.kind === 'sliding') return { motion: motionAt('tackle', time) };
  if (tackle.kind === 'standing') return { act: actionAt(pokeWith(actor, time, tackle.aim), time) };
  return null;
}

function actionAt(name, time) {
  const action = ACTIONS[name];
  return { name, t0: time - action.dur * (action.contact ?? 0) };
}

function pendingSimulationAnimation(sample, frame) {
  const punt = frame.ball.keeperPunt;
  if (punt?.keeperId === sample.id && frame.physicsTime < punt.kickAt) return { act: actionAt(PUNT_ACTION, punt.kickAt) };
  return pendingRestartAnimation(sample, frame.ball.restart) ?? pendingFlairPassAnimation(sample, frame) ?? technicalTurnAnimation(sample, frame) ?? pendingSkillAnimation(sample, frame);
}

function pendingFlairPassAnimation(sample, frame) {
  const technique = frame.ball.passTechnique;
  return technique?.kind === 'flairpass' && technique.ownerId === sample.id && technique.readyAt != null
    ? { act: { name: 'stepover', t0: technique.readyAt } } : null;
}

function pendingSkillAnimation(sample, frame) {
  const skill = frame.ball.carry?.playerId === sample.id ? frame.ball.carry.skill : null;
  if (['pirouette', 'flairnutmeg'].includes(skill?.kind)) return null;
  return skill ? { act: { name: simulationCarrySkillData(skill.kind).action, t0: skill.startedAt } } : null;
}

function pendingRestartAnimation(sample, restart) {
  return restart?.kind === 'throwIn' && restart.stage === 'ready' && restart.takerId === sample.id
    ? { act: { name: 'throwIn', t0: restart.readyTime } } : null;
}

function animationName(contact, sample) {
  if (contact.type === 'firstTouch') return controlAnimation(contact, sample);
  if (contact.type === 'duel') return shoulderAnimation(contact, sample);
  if (contact.type === 'tackle' && contact.toId === sample.id) return slideVictimAnimation(contact);
  if (contact.fromId !== sample.id) return null;
  return ownerAnimationName(contact);
}

function slideVictimAnimation(contact) {
  if (contact.kind !== 'sliding') return null;
  const touchesPlayer = contact.contact === 'player' || contact.followThroughContact || contact.bodyContact;
  if (!touchesPlayer) return null;
  const hard = contact.bodyContact || (contact.contact === 'player' && contact.speed >= SIM_VIEW_DATA.slideReaction.heavyContactSpeed);
  if (!hard) return 'slideRecoil';
  return impactFromLeft(contact) ? 'slideFallOpposite' : 'slideFall';
}

function impactFromLeft({ fromPos, victimPosition, victimHeading }) {
  if (!fromPos || !victimPosition || !Number.isFinite(victimHeading)) return false;
  const x = fromPos.x - victimPosition.x, y = fromPos.y - victimPosition.y;
  return x * Math.sin(victimHeading) - y * Math.cos(victimHeading) < 0;
}

function ownerAnimationName(contact) {
  const move = movementAnimationName(contact);
  if (move) return move;
  if (contact.type === 'pass') return passAnimationName(contact);
  if (contact.type === 'keeperDistribution') return contact.kind === 'throw' ? 'gkThrow' : PUNT_ACTION;
  if (contact.type === 'tackle' && contact.kind === 'standing') return 'standingPoke';
  if (contact.type === 'tackle') return contact.kind === 'sliding' ? 'tackle' : 'lunge';
  if (contact.type === 'block') return 'lunge';
  return shotAnimationName(contact);
}

function passAnimationName(contact) {
  if (contact.style === 'nolook') return 'nolook';
  return contact.style === 'header' ? 'header' : contact.restartKind === 'throwIn' ? 'throwIn' : 'pass';
}

function shotAnimationName(contact) {
  if (contact.type !== 'shot') return null;
  if (contact.style === 'header') return 'header';
  return ['chip', 'panenka'].includes(contact.style) ? 'pass' : 'shot';
}

function movementAnimationName(contact) {
  if (contact.type === 'aerialContact') return contact.kind === 'header' ? 'header' : 'shot';
  if (contact.type === 'beat') return 'cut';
  return contact.type === 'skill' && !['pirouette', 'flairnutmeg'].includes(contact.kind) ? skillAnimationName(contact) : null;
}

function skillAnimationName(contact) {
  if (simulationCarrySkillData(contact.kind)) return simulationCarrySkillData(contact.kind).action;
  const name = contact.kind === 'bodyFeint' ? 'feint' : 'cut';
  return contact.turn < 0 ? name + 'Left' : name;
}

function shoulderAnimation(contact, sample) {
  if (contact.kind !== 'shoulder' || ![contact.fromId, contact.toId].includes(sample.id)) return null;
  return contact.slowedId === sample.id ? 'shoulderRecoil' : 'shoulder';
}

function motionAt(name, time) { return { name, t0: time - MOTIONS[name].contact }; }
function controlAnimation(contact, sample) {
  if (contact.toId !== sample.id) return null;
  if (contact.kind === 'head') return 'header';
  return contact.height >= SIM_VIEW_DATA.pose.chestControlHeight ? 'chest' : null;
}

export function simulationShieldAnimation(actor, sample, frame) {
  if (sample.motionMode !== 'shield' || frame.ball.ownerId !== sample.id) { actor.sceneShieldStarted = null; return null; }
  actor.sceneShieldStarted ??= frame.physicsTime;
  const duration = ACTIONS.shoulder.dur;
  const cycles = Math.floor((frame.physicsTime - actor.sceneShieldStarted) / duration);
  return { name: 'shoulder', t0: actor.sceneShieldStarted + cycles * duration };
}
