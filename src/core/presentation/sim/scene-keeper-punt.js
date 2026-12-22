import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { simulationWorldPoint } from './scene-frame.js';

const { ball, goalkeeper } = MATCH_SIM_DATA;
const landing = SIM_VIEW_DATA.keeperPuntLanding;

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
  const strike = keeperPuntStrike(actor, frame);
  if (!strike) return;
  const elapsed = frame.physicsTime - strike.time;
  if (elapsed > goalkeeper.punt.recoverySeconds + MATCH_SIM_DATA.clock.epsilon) return;
  plantSupportFoot(runtime, actor, elapsed);
  followKickingFoot(runtime, actor, { ...strike, elapsed });
}

function latestPuntContact(actor, frame) {
  return frame.contacts.findLast(event => event.type === 'keeperDistribution' && event.kind === 'punt'
    && event.fromId === actor.id && event.height != null && event.time <= frame.physicsTime);
}

function keeperPuntStrike(actor, frame) {
  const contact = latestPuntContact(actor, frame);
  if (contact) return { time: contact.time, point: contact.fromPos, height: contact.height };
  const punt = frame.ball.keeperPunt;
  return punt?.keeperId === actor.id ? { time: punt.kickAt, point: punt.dropPoint, height: goalkeeper.punt.contactHeight } : null;
}

function plantSupportFoot(runtime, actor, elapsed) {
  const weight = THREE.MathUtils.smoothstep(elapsed, -landing.plantLeadSeconds, -landing.plantFullSeconds);
  if (weight > 0) runtime.footIK(actor, 'Left', plantPoint(actor, landing.leftForward, -landing.leftWidth), weight);
}

function followKickingFoot(runtime, actor, { point, height, elapsed }) {
  if (elapsed < -landing.loadStartSeconds) return;
  const hit = point ? strikeToePoint(actor, point, height) : expectedStrikeToePoint(actor, height);
  if (elapsed < 0) {
    const weight = THREE.MathUtils.smoothstep(elapsed, -landing.loadStartSeconds, -landing.loadStartSeconds + landing.loadFadeSeconds);
    runtime.footIK(actor, 'Right', prepareToePoint(actor, hit, elapsed), weight);
    return;
  }
  // Keep one continuous toe path. Handing the boot back to the high legacy
  // swing in mid-air reintroduces its raised pose before the landing blend.
  runtime.footIK(actor, 'Right', recoverToePoint(actor, hit, elapsed), 1);
}

function prepareToePoint(actor, hit, elapsed) {
  const loaded = plantPoint(actor, -landing.loadBack, landing.loadWidth);
  loaded.y = landing.loadHeight;
  if (elapsed >= -landing.loadSetSeconds) return loaded.lerp(hit, THREE.MathUtils.smoothstep(elapsed, -landing.loadSetSeconds, 0));
  const start = plantPoint(actor, landing.rightForward, landing.rightWidth);
  return start.lerp(loaded, THREE.MathUtils.smoothstep(elapsed, -landing.loadStartSeconds, -landing.loadSetSeconds));
}

function expectedStrikeToePoint(actor, height) {
  const point = plantPoint(actor, goalkeeper.punt.forward - ball.radius, goalkeeper.punt.right);
  point.y = height + ball.radius;
  return point;
}

function strikeToePoint(actor, point, height) {
  const { x, y, z } = simulationWorldPoint(point, height);
  return new THREE.Vector3(x - Math.sin(actor.heading) * ball.radius, y, z - Math.cos(actor.heading) * ball.radius);
}

function recoverToePoint(actor, hit, elapsed) {
  const peak = plantPoint(actor, landing.peakForward, landing.rightWidth);
  peak.y = landing.peakHeight;
  if (elapsed <= landing.peakSeconds) return hit.lerp(peak, THREE.MathUtils.smoothstep(elapsed, 0, landing.peakSeconds));
  const end = plantPoint(actor, landing.rightForward, landing.rightWidth);
  return peak.lerp(end, THREE.MathUtils.smoothstep(elapsed, landing.peakSeconds, landing.landEndSeconds));
}

function plantPoint(actor, forward, right) {
  const sin = Math.sin(actor.heading), cos = Math.cos(actor.heading);
  return new THREE.Vector3(actor.pos.x + sin * forward + cos * right,
    SIM_VIEW_DATA.pose.plantHeight, actor.pos.z + cos * forward - sin * right);
}
