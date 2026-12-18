import { ACTIONS } from '../match3d/newview/actions.js';
import { MOTIONS } from '../match3d/newview/runtime.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { simulationCarrySkillData } from '../../sim/carry-skill-data.js';

export function simulationContactAnimation(sample, frame, actor) {
  const pending = pendingSimulationAnimation(sample, frame);
  if (pending) return pending;
  const tackle = sample.duel.tackle;
  // The current snapshot already cleared the attempt while rendering the last approach tick.
  if (tackle) return tacklePose(tackle.kind,tackle.contactTick * MATCH_SIM_DATA.clock.stepSeconds);
  const contact = frame.contacts.findLast(event => visibleContact(event,sample,frame.physicsTime) && animationName(event, sample));
  if (!contact) return {};
  const name = animationName(contact, sample);
  if (MOTIONS[name]) {
    const motion = motionAt(name, contact.time);
    return frame.physicsTime - motion.t0 < actor.A[name].getClip().duration ? { motion } : {};
  }
  const action = ACTIONS[name], start = contact.time - action.dur * (action.contact ?? 0);
  return frame.physicsTime - start <= action.dur ? { act: { name, t0: start } } : {};
}

function visibleContact(event,sample,time) {
  if (event.time <= time) return true;
  return event.type === 'tackle' && event.fromId === sample.id && event.time-time <= MATCH_SIM_DATA.clock.stepSeconds + MATCH_SIM_DATA.clock.epsilon;
}

function tacklePose(kind, time) {
  if (kind === 'sliding') return { motion:motionAt('tackle',time) };
  return { act:{ name:'jab',t0:time-ACTIONS.jab.contact*ACTIONS.jab.dur } };
}

function pendingSimulationAnimation(sample, frame) {
  return pendingRestartAnimation(sample, frame.ball.restart) ?? pendingFlairPassAnimation(sample, frame) ?? pendingSkillAnimation(sample, frame);
}

function pendingFlairPassAnimation(sample, frame) {
  const technique = frame.ball.passTechnique;
  return technique?.kind === 'flairpass' && technique.ownerId === sample.id && technique.readyAt != null
    ? { act: { name: 'stepover', t0: technique.readyAt } } : null;
}

function pendingSkillAnimation(sample, frame) {
  const skill = frame.ball.carry?.playerId === sample.id ? frame.ball.carry.skill : null;
  return skill ? { act: { name: simulationCarrySkillData(skill.kind).action, t0: skill.startedAt } } : null;
}

function pendingRestartAnimation(sample, restart) {
  return restart?.kind === 'throwIn' && restart.stage === 'ready' && restart.takerId === sample.id
    ? { act: { name: 'throwIn', t0: restart.readyTime } } : null;
}

function animationName(contact, sample) {
  if (contact.type === 'firstTouch') return controlAnimation(contact, sample);
  if (contact.type === 'duel') return shoulderAnimation(contact, sample);
  if (contact.type === 'tackle' && contact.toId === sample.id) {
    if (contact.contact === 'player' || contact.bodyContact) return 'stagger';
    return contact.followThroughContact ? 'brace' : null;
  }
  if (contact.fromId !== sample.id) return null;
  return ownerAnimationName(contact);
}

function ownerAnimationName(contact) {
  const move = movementAnimationName(contact);
  if (move) return move;
  if (contact.type === 'pass') return passAnimationName(contact);
  if (contact.type === 'keeperDistribution') return contact.kind === 'throw' ? 'gkThrow' : 'gkVolley';
  if (contact.type === 'tackle') return contact.kind === 'sliding' ? 'tackle' : 'jab';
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
  return contact.type === 'skill' ? skillAnimationName(contact) : null;
}

function skillAnimationName(contact) {
  if (simulationCarrySkillData(contact.kind)) return simulationCarrySkillData(contact.kind).action;
  const name = contact.kind === 'bodyFeint' ? 'feint' : 'cut';
  return contact.turn < 0 ? name + 'Left' : name;
}

function shoulderAnimation(contact, sample) {
  if (contact.kind !== 'shoulder' || ![contact.fromId,contact.toId].includes(sample.id)) return null;
  return contact.slowedId === sample.id ? 'brace' : 'shoulder';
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
