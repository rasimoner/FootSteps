import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { simulationWorldPoint } from './scene-frame.js';

const { ball, goalkeeper } = MATCH_SIM_DATA;
const { releaseSeconds } = SIM_VIEW_DATA.openPlayStrike;

export function keeperPuntHandTarget(actor, frame) {
  const punt = frame.ball.keeperPunt;
  if (punt?.keeperId !== actor.id || frame.physicsTime >= punt.dropAt) return null;
  const { forward, right } = goalkeeper.punt;
  const sin = Math.sin(actor.heading), cos = Math.cos(actor.heading);
  const point = new THREE.Vector3(actor.pos.x + sin * forward + cos * right,
    goalkeeper.carryHeight + ball.radius, actor.pos.z + cos * forward - sin * right);
  const weight = 1 - THREE.MathUtils.smoothstep(punt.dropAt - frame.physicsTime, 0, goalkeeper.punt.prepareSeconds);
  return { point, weight };
}

export function poseKeeperPuntFoot(runtime, actor, frame) {
  if (!actor.keeper || frame.ball.shot) return;
  const contact = latestPuntContact(actor, frame);
  const strikeAt = contact?.time ?? livePuntTime(actor, frame);
  if (strikeAt == null) return;
  const elapsed = frame.physicsTime - strikeAt;
  if (elapsed > goalkeeper.punt.recoverySeconds + MATCH_SIM_DATA.clock.epsilon) return;
  plantSupportFoot(runtime, actor, elapsed);
  if (contact) followKickingFoot(runtime, actor, { contact, elapsed });
}

function latestPuntContact(actor, frame) {
  return frame.contacts.findLast(event => event.type === 'keeperDistribution' && event.kind === 'punt'
    && event.fromId === actor.id && event.height != null && event.time <= frame.physicsTime);
}

function livePuntTime(actor, frame) {
  return frame.ball.keeperPunt?.keeperId === actor.id ? frame.ball.keeperPunt.kickAt : null;
}

const landing = SIM_VIEW_DATA.keeperPuntLanding;

function plantSupportFoot(runtime, actor, elapsed) {
  const weight = THREE.MathUtils.smoothstep(elapsed, -landing.plantLeadSeconds, -landing.plantFullSeconds);
  if (weight > 0) runtime.footIK(actor, 'Left', plantPoint(actor, landing.leftForward, -landing.leftWidth), weight);
}

function followKickingFoot(runtime, actor, { contact, elapsed }) {
  if (elapsed < releaseSeconds) {
    const point = simulationWorldPoint(contact.fromPos, contact.height);
    const toe = new THREE.Vector3(point.x, point.y, point.z)
      .addScaledVector(new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), -ball.radius);
    runtime.footIK(actor, 'Right', toe, 1 - THREE.MathUtils.smoothstep(elapsed, 0, releaseSeconds));
    return;
  }
  const weight = THREE.MathUtils.smoothstep(elapsed, landing.landBeginSeconds, landing.landEndSeconds);
  if (weight > 0) runtime.footIK(actor, 'Right', plantPoint(actor, landing.rightForward, landing.rightWidth), weight);
}

function plantPoint(actor, forward, right) {
  const sin = Math.sin(actor.heading), cos = Math.cos(actor.heading);
  return new THREE.Vector3(actor.pos.x + sin * forward + cos * right,
    SIM_VIEW_DATA.pose.plantHeight, actor.pos.z + cos * forward - sin * right);
}
