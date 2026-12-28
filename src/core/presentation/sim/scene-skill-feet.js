import { poseReceivingTurnBoot } from './scene-receiving-turn.js';
import { poseFlairNutmegHeel } from './scene-flair-nutmeg.js';
import * as THREE from 'three';
import SKILL_DATA from '../../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { stepoverFeet, elasticoFeet, croquetaFeet } from '../match3d/newview/beats/feints.js';
import { cruyffFeet, rouletteFeet } from '../match3d/newview/beats/turns.js';
import { simulationNutmegFeet } from '../../sim/nutmeg-geometry.js';
import { nutmegFeet } from '../match3d/newview/beats/through-the-legs.js';
import { sombreroFeet } from '../match3d/newview/beats/over-the-top.js';
import { rightAlong, rightOf } from '../match3d/newview/facing.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { entryShare } from './scene-action-entry.js';
import { standOnGrass } from './scene-boot.js';
import { usesMultiAirPose, poseMultiAirSkill } from './scene-multi-air-feet.js';
import { simulationCarrySkillData, standingSkill } from '../../sim/carry-skill-data.js';

const paths = { stepover: stepoverFeet, elastico: elasticoFeet, cruyff: cruyffFeet };

export function prepareSimulationSkillFeet(runtime, actor, { sample, frame }) {
  const skill = frame.ball.carry?.playerId === sample.id ? standingSkill(frame.ball.carry) : null;
  if (!skill) { actor.feet = simulationNutmegDefenderFeet(sample, frame); actor.sceneSkill = null; return; }
  const key = `${skill.kind}:${skill.startedAt}`;
  if (actor.sceneSkill?.key !== key) actor.sceneSkill = { key, ...createSkillFeet(runtime, actor, skill) };
  actor.sceneSkill.state.touched = skill.phase;
  actor.sceneSkill.state.stage = skill.phase;
  actor.feet = actor.sceneSkill.feet;
}

function simulationNutmegDefenderFeet(sample, frame) {
  const skill = frame.ball.carry?.skill;
  if (!SKILL_DATA.ground[skill?.kind]?.throughLegs || skill.defenderId !== sample.id) return null;
  const feet = simulationNutmegFeet({ ...sample, heading: Math.PI / 2 - sample.heading,
    velocity: { x: sample.velocity.x, y: sample.velocity.z } });
  if (!feet) return null;
  const at = offset => new THREE.Vector3(sample.position.x + offset.x, STANDING_TOE, sample.position.z + offset.y);
  return { Left: { stands: true, w: () => 1, at: () => at(feet[0]) }, Right: { stands: true, w: () => 1, at: () => at(feet[1]) } };
}

function createSkillFeet(runtime, actor, skill) {
  const f = new THREE.Vector3(Math.cos(skill.heading), 0, Math.sin(skill.heading)), leftFooted = contactSide({ ...skill, phase: 1 }) === 'Left';
  const r = rightAlong(f).multiplyScalar(leftFooted ? -1 : 1);
  const b0 = new THREE.Vector3(skill.position.x, MATCH_SIM_DATA.ball.radius, skill.position.y);
  const pose = SKILL_DATA.pose;
  const m = { f, r, b0, t0: skill.startedAt, plantL: b0.clone().addScaledVector(f, pose.plantForward).addScaledVector(r, pose.plantSide).setY(STANDING_TOE) };
  const context = { ball: runtime.ball };
  const feet = skillFeetFor(context, actor, { skill, m });
  return { state: m, feet: feet && easedIn(actor, leftFooted ? { Left: feet.Right, Right: feet.Left } : feet) };
}

const easedIn = (actor, feet) => Object.fromEntries(Object.entries(feet).filter(([, foot]) => foot).map(([side, foot]) => [side, { ...foot, w: time => foot.w(time) * entryShare(actor, time) }]));

function skillFeetFor(context, actor, { skill, m }) {
  if (usesMultiAirPose(skill.kind)) return null;
  if (skill.kind === 'croqueta') return croquetaFeet(context, actor, m);
  if (skill.kind === 'roulette') return rouletteFeet(context, actor, m);
  if (skill.kind === 'nutmeg') return nutmegFeet(context, { ...m, tc: SKILL_DATA.ground.nutmeg.contacts[0].at });
  if (skill.kind === 'sombrero') return sombreroFeet(context, actor, m);
  return paths[skill.kind]?.(context, m);
}

export function poseSimulationSkillContact(runtime, actor, { sample, frame }) {
  const skill = standingSkill(frame.ball.carry);
  if (frame.ball.carry?.playerId === sample.id && usesMultiAirPose(skill?.kind)) return poseMultiAirSkill(runtime, actor, frame);
  const special = specialContactPose(skill?.kind);
  if (special) return special(runtime, actor, { sample, frame });
  const contact = activeSkillContact(sample, frame);
  if (contact) poseTouch(runtime, actor, { ...contact, frame });
}

function poseTouch(runtime, actor, { skill, elapsed, frame }) {
  const side = contactSide(skill);
  const target = contactFootTarget(frame.ball.position);
  if (skill.kind === 'croqueta') standBesideCroqueta(runtime, actor, { skill, side: side === 'Right' ? 'Left' : 'Right' });
  runtime.footIK(actor, side, target, 1 - elapsed / SKILL_DATA.contactSeconds);
}

// The data names the foot of each touch for a move to his right; to his left he plays it with the other one.
function contactSide(skill) {
  const side = simulationCarrySkillData(skill.kind).feet[skill.phase - 1];
  return skill.side < 0 ? (side === 'Right' ? 'Left' : 'Right') : side;
}

function contactFootTarget(ball) {
  return new THREE.Vector3().copy(ball).add(new THREE.Vector3(0, -MATCH_SIM_DATA.ball.radius, 0));
}

function specialContactPose(kind) {
  if (kind === 'flairnutmeg') return poseFlairNutmegHeel;
  return kind === 'pirouette' ? poseReceivingTurnBoot : null;
}

function activeSkillContact(sample, frame) {
  const carry = frame.ball.carry, skill = carry?.playerId === sample.id ? standingSkill(carry) : null;
  if (!skill || carry.touchTick == null || skill.phase === 0) return null;
  if (simulationCarrySkillData(skill.kind).throughLegs && skill.phase > 1) return null;
  const elapsed = frame.physicsTime - carry.touchTick * MATCH_SIM_DATA.clock.stepSeconds;
  return elapsed >= 0 && elapsed <= SKILL_DATA.contactSeconds ? { skill, elapsed } : null;
}

// The ball goes from one foot to the other in front of him: each time he stands under his own hip, where he is then.
function standBesideCroqueta(runtime, actor, { skill, side }) {
  const plan = actor.sceneSkill;
  if (plan.standing?.phase !== skill.phase) {
    const spot = actor.pos.clone().addScaledVector(rightOf(actor), SKILL_DATA.pose.supportSideOffset * (side === 'Right' ? 1 : -1));
    plan.standing = { phase: skill.phase, spot };
  }
  standOnGrass(actor, { side, spot: plan.standing.spot, weight: 1 });
}
