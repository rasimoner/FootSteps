import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { boneOffset } from '../match3d/newview/rig.js';
import { strikeClipName, strikeDrawnAt } from './scene-strike-clip.js';

const { smoothstep, clamp, degToRad } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), pose = SIM_VIEW_DATA.pose, settings = STRIKE_VIEW.boot;

/* The striking boot travels along the ball's path: from behind it, through it at the contact, on after it. The
   other boot stands beside the ball meanwhile. Neither the ball nor the player's root moves to make this fit. */
export function poseStrikeFeet(runtime, actor, { sample, frame }) {
  const swing = describeSwing(actor, sample.strike, frame);
  actor.scenePlants = {};
  if (!swing) return;
  plantSupportFoot(runtime, actor, swing);
  if (swing.elapsed < 0) return swingToBall(runtime, actor, swing);
  if (swing.elapsed < settings.followSeconds) followBall(runtime, actor, swing);
}

function describeSwing(actor, strike, frame) {
  if (!strike.target) return null;
  const kind = strikeClipName(strike).replace('Left', ''), side = strike.foot;
  const point = strike.point ? new THREE.Vector3(strike.point.x, 0, strike.point.y) : new THREE.Vector3().copy(frame.ball.position).setY(0);
  const direction = new THREE.Vector3(strike.target.x, 0, strike.target.y).sub(point).normalize();
  const inward = side === 'Left' ? 1 : -1, bearing = wrap(actor.heading - Math.atan2(direction.x, direction.z));
  const elapsed = strike.contactAt == null ? -Infinity : frame.physicsTime - strike.contactAt;
  return { ...strike, kind, side, inward, point, direction, bearing, elapsed, time: frame.physicsTime,
    ball: new THREE.Vector3().copy(frame.ball.position).setY(0), yaw: bootYaw({ technique: strike.technique, inward, bearing }) };
}

// The part of the boot that meets the ball faces the ball's path, as far as an ankle and a hip allow.
function bootYaw({ technique, inward, bearing }) {
  const limit = degToRad(settings.maximumTurnDegrees);
  return clamp(wrap(bearing - inward * degToRad(settings.turnDegrees[technique])), -limit, limit);
}

function swingToBall(runtime, actor, swing) {
  const { kind, time, bearing, beganAt } = swing, drawn = strikeDrawnAt(swing, kind);
  const sideways = smoothstep(Math.abs(bearing), ...settings.sidewaysDegrees.map(degToRad));
  const swung = time <= drawn ? 0 : 1 + swing.elapsed / (swing.contactAt - drawn), travelled = swung ** STRIKE_VIEW.acceleration;
  const drawing = smoothstep(time, beganAt, Math.min(drawn, beganAt + STRIKE_VIEW.drawSeconds));
  const target = bootTarget(actor, swing, { from: swing.ball, along: -settings.drawMetres[kind] * (1 - travelled) });
  target.y += settings.drawHeight[kind] * (1 - travelled);
  placeBoot(runtime, actor, { side: swing.side, target, yaw: swing.yaw, weight: Math.max(sideways * drawing * (actor.act?.blend ?? 1), smoothstep(swung, 0, 1)) });
}

function followBall(runtime, actor, swing) {
  const progress = swing.elapsed / settings.followSeconds, travelled = 1 - (1 - progress) ** 2;
  const target = bootTarget(actor, swing, { from: swing.point, along: settings.followMetres[swing.kind] * travelled });
  target.y += settings.followHeight[swing.kind] * travelled;
  placeBoot(runtime, actor, { side: swing.side, target, yaw: swing.yaw * (1 - progress), weight: 1 - smoothstep(progress, 0, 1) });
}

function bootTarget(actor, { direction, technique, yaw }, { from, along }) {
  const axis = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, actor.heading - yaw);
  return from.clone().addScaledVector(direction, along - settings.contactMetres)
    .addScaledVector(axis, settings.contactAlong[technique]).setY(pose.plantHeight);
}

/* The rig's reach keeps a boot pointing where the body looks; a strike turns it about the ankle. The reach is
   asked for the spot that brings the turned toe to its target. */
function placeBoot(runtime, actor, { side, target, yaw = 0, weight }) {
  if (weight <= 0) return;
  const foot = actor.bones[`${side}Foot`], free = foot.quaternion.clone();
  const offset = boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading);
  runtime.footIK(actor, side, target.clone().add(offset).sub(offset.clone().applyAxisAngle(up, -yaw)), weight);
  const parent = foot.parent.getWorldQuaternion(new THREE.Quaternion()), world = foot.getWorldQuaternion(new THREE.Quaternion());
  const turned = parent.invert().multiply(new THREE.Quaternion().setFromAxisAngle(up, -yaw).multiply(world));
  foot.quaternion.copy(free.slerp(turned, weight));
  actor.model.updateMatrixWorld(true);
}

function plantSupportFoot(runtime, actor, { side, inward, elapsed, point, ball }) {
  const { leadSeconds, fullSeconds, holdSeconds, releaseSeconds, settleMetres, ...stance } = STRIKE_VIEW.support;
  const weight = smoothstep(elapsed, -leadSeconds, -fullSeconds) * (1 - smoothstep(elapsed, holdSeconds, releaseSeconds));
  if (weight <= 0) return;
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), right = new THREE.Vector3(-forward.z, 0, forward.x);
  const target = (elapsed < 0 ? ball : point).clone().addScaledVector(forward, -stance.behind).addScaledVector(right, inward * stance.side).setY(pose.plantHeight);
  actor.model.position.y -= settleMetres * weight;
  actor.model.updateMatrixWorld(true);
  placeBoot(runtime, actor, { side: side === 'Left' ? 'Right' : 'Left', target, weight });
}

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
