import * as THREE from 'three';
import SKILL_DATA from '../../../data/match-sim-skills.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { boneOffset } from '../match3d/newview/rig.js';
import { rightAlong } from '../match3d/newview/facing.js';
import { standOnGrass } from './scene-boot.js';

const { standing } = SIM_VIEW_DATA.pose;

// The ankle is behind the toe. Aim the actual heel at the fixed side of the
// ball, rather than the generic toe IK target which contacts the wrong face.
export function poseFlairNutmegHeel(runtime, actor, { sample, frame }) {
  const skill = contactSkill(sample, frame);
  if (!skill) return;
  const settings = SKILL_DATA.flairNutmeg;
  const phase = SKILL_DATA.ground.flairnutmeg.contacts[0];
  const since = skill.phase ? frame.physicsTime - skill.lastTouch : frame.physicsTime - skill.startedAt - phase.at;
  if (since >= -settings.supportLead && since < SKILL_DATA.contactSeconds) poseFlairSupport(runtime, actor, { skill, since });
  if (since < -settings.poseLead || since >= SKILL_DATA.contactSeconds) return;
  const side = skill.side < 0 ? 'Left' : 'Right';
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const point = skill.phase ? new THREE.Vector3(skill.position.x, settings.heelHeight, skill.position.y) : new THREE.Vector3(frame.ball.position.x, settings.heelHeight, frame.ball.position.z);
  const ankle = point.addScaledVector(forward, settings.heelContactRadius);
  const toeOffset = boneOffset(actor, side + 'ToeBase').applyAxisAngle(new THREE.Vector3(0, 1, 0), actor.heading);
  const weight = since < 0 ? 1 + since / settings.poseLead : 1 - since / SKILL_DATA.contactSeconds;
  runtime.footIK(actor, side, ankle.add(toeOffset), weight);
}

function contactSkill(sample, frame) {
  const carry = frame.ball.carry;
  const skill = carry?.playerId === sample.id ? carry.skill : null;
  return skill?.kind === 'flairnutmeg' && skill.phase <= 1 ? skill : null;
}

// The stationary carrier loads the outside boot before flicking the heel back.
// Anchor this target in the final facing, not on the moving ball.
function poseFlairSupport(runtime, actor, { skill, since }) {
  const config = SKILL_DATA.flairNutmeg;
  const side = skill.side < 0 ? 'Right' : 'Left';
  const forward = new THREE.Vector3(-Math.cos(skill.heading), 0, -Math.sin(skill.heading));
  const spot = actor.pos.clone().addScaledVector(forward, config.supportForward)
    .addScaledVector(rightAlong(forward), config.supportLateral * (side === 'Right' ? 1 : -1));
  const weight = since < 0 ? THREE.MathUtils.smoothstep(since, -config.supportLead, -standing.settledSeconds)
    : 1 - THREE.MathUtils.smoothstep(since, standing.holdSeconds, SKILL_DATA.contactSeconds);
  standOnGrass(runtime, actor, { side, spot, weight });
}
