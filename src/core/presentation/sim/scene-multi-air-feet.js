import * as THREE from 'three';
import SKILL_DATA from '../../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

const tune = SKILL_DATA.multiAirPose;

export function usesMultiAirPose(kind) {
  return SKILL_DATA.air[kind]?.contacts.some(phase => phase.freeContact);
}

export function multiAirSkillFeet({ ball }, actor, { skill, m }) {
  const pattern = SKILL_DATA.air[skill.kind];
  const context = { ball, actor, skill, m, pattern };
  const foot = side => ({
    w: t => motionWeight(context, side, t),
    at: t => motionTarget(context, side, t),
  });
  return { Left:foot('Left'), Right:foot('Right') };
}

function plannedContact({ pattern, m }, time) {
  const elapsed = time - m.t0;
  const index = pattern.contacts.findIndex(phase => elapsed <= phase.at + tune.retractSeconds);
  return index < 0 ? null : { phase: pattern.contacts[index], index, elapsed, side: pattern.feet[index] };
}

function motionWeight(context, side, time) {
  const contact = plannedContact(context, time);
  if (!contact) return 0;
  if (contact.side !== side) return supportWeight(context, contact);
  const relative = contact.elapsed - contact.phase.at;
  return Math.max(0, Math.min(1, 1 + relative / tune.prepareSeconds, 1 - relative / tune.retractSeconds));
}

function supportWeight({ pattern }, { elapsed }) {
  const final = pattern.contacts.at(-1).at;
  return Math.max(0, Math.min(1, elapsed / tune.prepareSeconds, 1 - (elapsed - final) / tune.retractSeconds));
}

function motionTarget(context, side, time) {
  const contact = plannedContact(context, time), { actor, ball, skill } = context;
  if (!contact || contact.side !== side) return supportPoint(context, side);
  // The boot prepares near the actual ball, then retracts; it does not follow a high free flight.
  if (contact.elapsed > contact.phase.at + tune.exactContactSeconds) return supportPoint(context, side);
  const target = ball.p.clone().setY(Math.min(tune.maximumTargetHeight, Math.max(SKILL_DATA.pose.plantHeight, ball.p.y - MATCH_SIM_DATA.ball.radius)));
  if (skill.kind !== 'rainbow' || contact.index !== 2) return target;
  const heelSide = skill.side < 0 ? 'Right' : 'Left';
  return heelToeTarget(actor, heelSide, ball.p);
}

function supportPoint({ actor, m }, side) {
  const sign = side === 'Left' ? -1 : 1;
  return actor.pos.clone().addScaledVector(m.f, tune.supportForward).addScaledVector(m.r, sign * tune.supportSide).setY(SKILL_DATA.pose.plantHeight);
}

// The rig's solver places its toe. The heel is the foot joint, so translate by its bind-local toe offset.
export function heelToeTarget(actor, side, point) {
  const offset = actor.bones[side + 'ToeBase'].position.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), actor.heading);
  return new THREE.Vector3().copy(point).add(offset);
}
