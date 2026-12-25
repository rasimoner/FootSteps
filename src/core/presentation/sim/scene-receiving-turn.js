import * as THREE from 'three';
import { receivingTurnBootSide } from './scene-turn-animation.js';
import { rightAlong } from '../match3d/newview/facing.js';
import { standOnGrass } from './scene-boot.js';
import SKILL_DATA from '../../../data/match-sim-skills.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { standing } = SIM_VIEW_DATA.pose;

export function poseReceivingTurnBoot(runtime, actor, { sample, frame }) {
  const contact = frame.contacts.findLast(event => event.type === 'firstTouch' && event.style === 'pirouette'
    && event.toId === sample.id && event.time <= frame.physicsTime + 1e-9);
  if (!contact) return;
  const elapsed = frame.physicsTime - contact.time, duration = SKILL_DATA.receivingTurn.poseSeconds;
  if (elapsed >= duration) return;
  const target = new THREE.Vector3(contact.fromPos.x, SKILL_DATA.pose.plantHeight, contact.fromPos.y);
  const skill = frame.ball.carry?.skill;
  if (!skill) return;
  const side = receivingTurnBootSide(skill);
  const weight = Math.min(1, 1 - elapsed / duration);
  poseReceivingSupport(runtime, actor, { side, contact, weight: 1 - THREE.MathUtils.smoothstep(elapsed, standing.holdSeconds, duration) });
  const direction = new THREE.Vector3(Math.cos(skill.heading) * Math.cos(SKILL_DATA.receivingTurn.exitAngle), 0,
    -skill.side * Math.sin(SKILL_DATA.receivingTurn.exitAngle));
  target.addScaledVector(direction, -SKILL_DATA.receivingTurn.bootContactOffset);
  runtime.footIK(actor, side, target, weight);
}

function poseReceivingSupport(runtime, actor, { side, contact, weight }) {
  const config = SKILL_DATA.receivingTurn, support = side === 'Left' ? 'Right' : 'Left';
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const spot = new THREE.Vector3(contact.toPos.x, 0, contact.toPos.y)
    .addScaledVector(forward, config.supportForward).addScaledVector(rightAlong(forward), config.supportLateral * (support === 'Right' ? 1 : -1));
  standOnGrass(runtime, actor, { side: support, spot, weight });
}
