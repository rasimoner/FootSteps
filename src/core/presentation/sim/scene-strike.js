import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

const settings = SIM_VIEW_DATA.openPlayStrike, pose = SIM_VIEW_DATA.pose;

// Only an already observed ordinary foot strike may supply preparation. Restart and aerial clips retain their own poses.
export function observedOpenPlayStrike(sample, frame) {
  return frame.contacts.findLast(event => event.type === 'shot' && event.fromId === sample.id
    && !event.restartKind && event.style !== 'header' && (event.height ?? 0) <= MATCH_SIM_DATA.ball.radius
    && event.fromPos && event.toPos && frame.physicsTime >= event.time - settings.leadSeconds
    && frame.physicsTime <= event.time + settings.releaseSeconds);
}

export function strikePreparationWeight(elapsed) {
  return THREE.MathUtils.smoothstep(elapsed, -settings.leadSeconds, 0);
}

export function poseOpenPlayStrike(runtime, actor, { contact, time }) {
  const elapsed = time - contact.time;
  const weight = elapsed < 0 ? strikePreparationWeight(elapsed)
    : 1 - THREE.MathUtils.smoothstep(elapsed, 0, settings.releaseSeconds);
  const direction = new THREE.Vector3(contact.toPos.x - contact.fromPos.x, 0, contact.toPos.y - contact.fromPos.y).normalize();
  const offset = elapsed < 0 ? -settings.approachClearance * (1 - weight)
    : settings.extensionMetres * THREE.MathUtils.smoothstep(elapsed, 0, settings.releaseSeconds);
  const target = new THREE.Vector3(contact.fromPos.x, pose.plantHeight, contact.fromPos.y)
    .addScaledVector(direction, offset - MATCH_SIM_DATA.ball.radius);
  if (target.distanceTo(actor.pos) > pose.maximumFootReachMetres) return;
  // The striking boot reaches the back of the ball, then releases the pose rather than following the flying ball.
  delete actor.scenePlants?.Right;
  runtime.footIK(actor, 'Right', target, weight);
}
