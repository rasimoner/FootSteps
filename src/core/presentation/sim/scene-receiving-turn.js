import * as THREE from 'three';
import SKILL_DATA from '../../../data/match-sim-skills.json';

export function poseReceivingTurnBoot(runtime, actor, { sample, frame }) {
  const contact = frame.contacts.findLast(event => event.type === 'firstTouch' && event.style === 'pirouette'
    && event.toId === sample.id && event.time <= frame.physicsTime + 1e-9);
  if (!contact) return;
  const elapsed = frame.physicsTime - contact.time, duration = SKILL_DATA.receivingTurn.poseSeconds;
  if (elapsed >= duration) return;
  const target = new THREE.Vector3(contact.fromPos.x, SKILL_DATA.pose.plantHeight, contact.fromPos.y);
  const left = actor.bones.LeftToeBase.getWorldPosition(new THREE.Vector3());
  const right = actor.bones.RightToeBase.getWorldPosition(new THREE.Vector3());
  const side = left.distanceTo(target) < right.distanceTo(target) ? 'Left' : 'Right';
  runtime.footIK(actor, side, target, Math.min(1, 1 - elapsed / duration));
}
