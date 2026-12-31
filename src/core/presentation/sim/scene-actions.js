import { technicalTurnAnimation } from './scene-turn-animation.js';
import { ACTIONS } from '../match3d/newview/actions.js';
import { MOTIONS } from '../match3d/newview/runtime.js';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import LEAP_VIEW from '../../../data/match-sim-leap-view.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { simulationCarrySkillData, standingSkill } from '../../sim/carry-skill-data.js';
import { observedOpenPlayStrike, strikePreparationWeight } from './scene-strike.js';
import { fallAnimation } from './scene-falls.js';
import { feignedShot } from './scene-running-moves.js';
import { pokeWith } from './scene-standing-poke.js';
import { PUNT_ACTION } from './scene-keeper-punt.js';
import { THROW_ACTION } from './scene-keeper-throw.js';

export function simulationContactAnimation(sample, frame, actor) {
  // A strike is laid over the run afterwards; no other action plays under it.
  if (sample.strike) return {};
  const going = fallAnimation(actor, sample) ?? feignedShot(actor, frame.physicsTime) ?? pendingSimulationAnimation(sample, frame) ?? tackleApproach(sample.duel.tackle, actor);
  if (going) return going;
  const strike = observedOpenPlayStrike(sample, frame);
  if (strike && strike.time > frame.physicsTime) return { act: { ...actionAt(shotAnimationName(strike), strike.time), weight: strikePreparationWeight(frame.physicsTime - strike.time) } };
  return lastContactAnimation(sample, frame, actor);
}

function lastContactAnimation(sample, frame, actor) {
  const contact = lastAnimatedContact(sample, frame);
  if (!contact) return {};
  const name = animationName(contact, sample);
  if (MOTIONS[name]) {
    const motion = motionAt(name, contact.time);
    return frame.physicsTime - motion.t0 < motionSeconds(actor, name) ? { motion } : {};
  }
  const act = actionAt(footedName(name, contact, actor), contact.time);
  return frame.physicsTime - act.t0 <= ACTIONS[name].dur ? { act } : {};
}

const footedName = (name, { time, toPos }, actor) => name === 'standingPoke' ? pokeWith(actor, time, toPos) : name;

// What came before his own strike is over: a fall he got up from to strike does not go on afterwards.
function lastAnimatedContact(sample, frame) {
  const last = frame.contacts.findLast(event => event.time <= frame.physicsTime && (event.strike ? event.fromId === sample.id : animationName(event, sample)));
  return last && (isOfOwnStrike(last, sample, frame) || isOfOwnLeap(last, sample, frame)) ? null : last;
}

// He has done that one in the air (scene-leap.js).
const isOfOwnLeap = ({ kind, style, time }, { id }, { contacts }) => [kind, style].includes('header') && contacts.some(event => event.type === 'leap' && event.fromId === id && event.time <= time && time - event.time < LEAP_VIEW.longestSeconds);

// The shot that a volley becomes is told at the same moment as the volley.
const isOfOwnStrike = ({ time }, { id }, { contacts }) => contacts.some(event => event.strike && event.fromId === id && event.time === time);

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
  const { keeperPunt: punt, keeperThrow } = frame.ball;
  if (punt?.keeperId === sample.id && frame.physicsTime < punt.kickAt) return { act: actionAt(PUNT_ACTION, punt.kickAt) };
  if (keeperThrow?.keeperId === sample.id) return { motion: motionAt(THROW_ACTION, keeperThrow.releaseAt) };
  return pendingRestartAnimation(sample, frame.ball.restart) ?? pendingFlairPassAnimation(sample, frame) ?? technicalTurnAnimation(sample, frame) ?? pendingSkillAnimation(sample, frame);
}

function pendingFlairPassAnimation(sample, frame) {
  const technique = frame.ball.passTechnique;
  return technique?.kind === 'flairpass' && technique.ownerId === sample.id && technique.readyAt != null
    ? { act: { name: 'stepover', t0: technique.readyAt } } : null;
}

function pendingSkillAnimation(sample, frame) {
  const skill = frame.ball.carry?.playerId === sample.id ? standingSkill(frame.ball.carry) : null;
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
  if (contact.type === 'tackle' && contact.toId === sample.id) return victimAnimation(contact);
  if (contact.fromId !== sample.id) return null;
  return ownerAnimationName(contact);
}

// A boot that only brushes his legs has him catch his balance. One that brings him down does so in the motor.
function victimAnimation({ kind, contact, followThroughContact, bodyContact }) {
  return contact === 'player' || kind === 'sliding' && (followThroughContact || bodyContact) ? 'slideRecoil' : null;
}

function ownerAnimationName(contact) {
  const move = movementAnimationName(contact);
  if (move) return move;
  if (contact.type === 'pass') return passAnimationName(contact);
  if (contact.type === 'keeperDistribution') return contact.kind === 'throw' ? THROW_ACTION : PUNT_ACTION;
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
  return contact.type === 'skill' && !contact.onTheRun && !['pirouette', 'flairnutmeg'].includes(contact.kind) ? skillAnimationName(contact) : null;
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

// The recorded throw stays bent down long after the ball has gone.
export const motionSeconds = (actor, name) => name === THROW_ACTION ? KEEPER_VIEW.throw.lastsSeconds : actor.A[name].getClip().duration;

function motionAt(name, time) { return { name, t0: time - MOTIONS[name].contact }; }
function controlAnimation(contact, sample) {
  if (contact.toId !== sample.id) return null;
  if (contact.kind === 'head') return 'header';
  return contact.height >= SIM_VIEW_DATA.pose.chestControlHeight ? 'chest' : null;
}
