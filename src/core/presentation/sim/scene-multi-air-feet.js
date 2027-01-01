import * as THREE from 'three';
import SKILL_DATA from '../../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { boneOffset } from '../match3d/newview/rig.js';
import { rightAlong } from '../match3d/newview/facing.js';
import { entryShare } from './scene-action-entry.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';

const tune = SKILL_DATA.multiAirPose;
const radius = MATCH_SIM_DATA.ball.radius;
const ease = (value, start, end) => THREE.MathUtils.smoothstep(value, start, end);
const mix = THREE.MathUtils.lerp;

export function usesMultiAirPose(kind) {
  return SKILL_DATA.air[kind]?.contacts.some(phase => phase.freeContact);
}

export function poseMultiAirSkill(runtime, actor, frame) {
  const skill = frame.ball.carry.skill, elapsed = frame.physicsTime - skill.startedAt;
  const profile = tune.choreography[skill.kind], weight = poseEnvelope(profile, elapsed) * entryShare(actor, frame.physicsTime);
  if (weight <= 0) return;
  const forward = new THREE.Vector3(Math.cos(skill.heading), 0, Math.sin(skill.heading));
  const context = { actor, skill, elapsed, forward, ball: new THREE.Vector3().copy(frame.ball.position), weight };
  poseBalance(context, profile);
  poseBoots(runtime, context);
  // The trick puts both boots round the ball itself, whatever they were bound for.
  Object.assign(actor, { scenePlants: {}, sceneBound: {} });
}

function poseEnvelope(profile, elapsed) {
  return ease(elapsed, 0, profile.inSeconds) * (1 - ease(elapsed, profile.outStart, profile.outEnd));
}

function poseBalance(context, profile) {
  const { actor, skill, elapsed, weight } = context;
  const pose = sampleBodyPose(elapsed, profile.body);
  actor.bones.Hips.position.y -= pose.drop * weight;
  setBone(actor, 'Spine', { angles: [pose.lean, 0, pose.tilt * skill.side], weight });
  setBone(actor, 'Head', { angles: [pose.gaze, 0, 0], weight });
  balanceArm(context, pose, 'Right');
  balanceArm(context, pose, 'Left');
  actor.model.updateMatrixWorld(true);
}

function balanceArm({ actor, skill, weight }, pose, side) {
  const kicking = side === actualSide(skill, 'Right'), sign = side === 'Right' ? 1 : -1;
  setBone(actor, side + 'Arm', { angles: [kicking ? pose.kickArm : pose.supportArm, 0, sign * pose.armOut], weight });
  setBone(actor, side + 'ForeArm', { angles: [0, sign * pose.elbow, 0], weight });
}

function sampleBodyPose(time, frames) {
  const next = frames.findIndex(frame => frame.time >= time);
  if (next <= 0) return frames[next === 0 ? 0 : frames.length - 1];
  const from = frames[next - 1], to = frames[next], progress = ease(time, from.time, to.time);
  return Object.fromEntries(Object.keys(from).map(key => [key, mix(from[key], to[key], progress)]));
}

function setBone(actor, name, { angles, weight }) {
  const radians = angles.map(THREE.MathUtils.degToRad);
  const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...radians, 'XZY'));
  actor.bones[name].quaternion.slerp(orientation, weight);
}

function actualSide(skill, side) {
  return skill.side < 0 ? side === 'Right' ? 'Left' : 'Right' : side;
}

function poseBoots(runtime, context) {
  const { skill, weight } = context;
  for (const nominal of ['Left', 'Right']) {
    const side = actualSide(skill, nominal), plan = skill.kind === 'rainbow' ? rainbowBoot(context, nominal) : juggleBoot(context, nominal);
    poseBoot(runtime, context, { side, ...plan, weight });
  }
}

function supportPoint({ actor, forward }, side) {
  const sign = side === 'Left' ? -1 : 1;
  const right = rightAlong(forward);
  return actor.pos.clone().addScaledVector(forward, tune.supportForward).addScaledVector(right, sign * tune.supportSide).setY(STANDING_TOE);
}

function planted(context, nominal) {
  return { point: supportPoint(context, actualSide(context.skill, nominal)), pitch: 0 };
}

// Neymar's rear ankle squeeze is one coordinated lift, not a toe-scoop
// followed by a separate opposite-leg kick. Both boots surround the motor's ball.
function rainbowBoot(context, nominal) {
  const { elapsed } = context, profile = tune.choreography.rainbow;
  const gathered = ease(elapsed, profile.pinchStart, profile.pinchTime);
  const base = nominal === 'Right' ? rainbowRoll(context) : planted(context, nominal);
  const squeeze = pinchingBoot(context, nominal);
  const release = ease(elapsed, profile.heelTime, profile.releaseTime);
  const settle = ease(elapsed, profile.landStart, nominal === 'Right' ? profile.rollerLand : profile.heelLand);
  const target = squeeze.point.lerp(rainbowFollow(context, nominal), release);
  const point = base.point.lerp(target, gathered).lerp(planted(context, nominal).point, settle);
  const pitch = mix(base.pitch, squeeze.pitch, gathered) * (1 - settle);
  return { point, pitch, heelBlend: squeeze.heelBlend * gathered * (1 - settle) };
}

function rainbowRoll({ ball }) {
  return { point: ball.clone().setY(ball.y + radius), pitch: tune.choreography.rainbow.solePitch };
}

function pinchingBoot({ skill, ball, forward }, nominal) {
  const profile = tune.choreography.rainbow;
  const receiver = nominal === 'Left';
  const across = rightAlong(forward);
  const lateral = actualSide(skill, nominal) === 'Left' ? -1 : 1;
  const point = ball.clone().addScaledVector(forward, receiver ? radius + profile.heelDepth : -profile.rearToeDepth);
  point.addScaledVector(across, lateral * profile.ankleSide);
  if (!receiver) point.y -= profile.rearToeBelow;
  return { point, pitch: receiver ? profile.heelPitch : profile.rearPitch, heelBlend: Number(receiver) };
}

function rainbowFollow({ actor, skill, forward }, nominal) {
  const profile = tune.choreography.rainbow, receiver = nominal === 'Left';
  const across = rightAlong(forward);
  const lateral = actualSide(skill, nominal) === 'Left' ? -1 : 1;
  return actor.pos.clone().addScaledVector(forward, receiver ? profile.heelFollowBack : profile.rearFollowBack)
    .addScaledVector(across, lateral * profile.followSide).setY(receiver ? profile.heelFollowHeight : profile.rearFollowHeight);
}

function juggleBoot(context, nominal) {
  const { elapsed, ball, actor, forward } = context, profile = tune.choreography.juggle;
  const plant = planted(context, nominal);
  if (nominal === 'Left') return plant;
  const tap = elapsed < profile.secondPrepare ? profile.first : profile.second;
  const hit = ball.clone().setY(THREE.MathUtils.clamp(ball.y - radius, SKILL_DATA.pose.plantHeight, profile.highestMetres));
  const rise = ease(elapsed, tap.start, tap.time), settle = ease(elapsed, tap.followTime, tap.end);
  if (elapsed > tap.time) hit.lerp(actor.pos.clone().addScaledVector(forward, tap.followForward).setY(tap.followHeight), ease(elapsed, tap.time, tap.followTime));
  return { point: plant.point.clone().lerp(hit, rise).lerp(plant.point, settle), pitch: profile.instepPitch * rise * (1 - settle) };
}

// Solve the foot for the intended pitch rather than forcing the boot flat at an elevated contact.
function poseBoot(runtime, { actor }, { side, point, pitch, weight, heelBlend = 0 }) {
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), actor.heading);
  const tipped = yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(pitch)));
  const toe = boneOffset(actor, side + 'ToeBase'), foot = actor.bones[side + 'Foot'];
  const target = point.clone().add(toe.clone().applyQuaternion(yaw)).addScaledVector(toe.applyQuaternion(tipped), heelBlend - 1);
  runtime.footIK(actor, side, target, weight);
  const orientation = foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(tipped);
  foot.quaternion.slerp(orientation, weight);
  actor.model.updateMatrixWorld(true);
}
