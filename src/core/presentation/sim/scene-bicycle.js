import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import RESTART_DATA from '../../../data/match-sim-restarts.json';
import { poseBicycleLeg } from './scene-bicycle-legs.js';

const tune = SIM_VIEW_DATA.bicycle, motion = RESTART_DATA.aerial.bicycle;
const ease = (value, start, end) => THREE.MathUtils.smoothstep(value, start, end);
const lerp = THREE.MathUtils.lerp;
const axis = new THREE.Vector3(1, 0, 0);

export function simulationBicycleCue(sample, frame) {
  if (frame.goalCelebrationActive || sample.celebration) return null;
  const prep = frame.contacts.findLast(event => event.type === 'bicyclePreparation'
    && event.fromId === sample.id && event.technique.half === frame.half && event.time <= frame.physicsTime);
  if (!prep) return null;
  const hit = frame.contacts.findLast(event => event.type === 'aerialContact' && event.kind === 'bicycle'
    && event.fromId === sample.id && event.time >= prep.time && event.time <= frame.physicsTime + MATCH_SIM_DATA.clock.epsilon);
  const contactTime = hit?.time ?? prep.technique.contactTime;
  return frame.physicsTime <= contactTime + motion.recoverySeconds ? { prep, hit, contactTime } : null;
}

export function poseSimulationBicycle(runtime, actor, frame) {
  const cue = actor.sceneBicycle;
  if (!cue) return;
  const elapsed = frame.physicsTime - cue.contactTime;
  const progress = 1 + elapsed / (cue.contactTime - cue.prep.time);
  const profile = elapsed <= 0 ? takeoffProfile(progress) : recoveryProfile(elapsed);
  poseBicycleBody(actor, profile);
  const context = { cue, elapsed, progress, forward: new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)) };
  poseBicycleBoots(actor, context);
  poseBicycleArms(runtime, actor, context);
  if (elapsed > 0) keepBicycleBodyAboveGround(actor);
  actor.scenePlants = {};
}

function takeoffProfile(progress) {
  const gather = ease(progress, 0, tune.gather);
  const push = ease(progress, tune.gather, tune.push);
  const rotate = ease(progress, tune.gather, 1);
  // Flex against the grass, extend the support leg, then rotate about the hips.
  return { pitch: -.12 * gather * (1 - rotate) + tune.maximumPitch * rotate,
    lift: -tune.gatherDrop * gather * (1 - push) + tune.jumpLift * push,
    forward: tune.anatomy.flightHipForward * push };
}

function recoveryProfile(elapsed) {
  if (elapsed < tune.landingSeconds) {
    const fall = ease(elapsed, 0, tune.landingSeconds);
    return { pitch: lerp(tune.maximumPitch, tune.landingPitch, fall),
      lift: lerp(tune.jumpLift, -tune.landingHipDrop, fall), forward: tune.anatomy.flightHipForward * (1 - fall) };
  }
  const seat = ease(elapsed, tune.groundSeconds, tune.seatSeconds);
  const stand = ease(elapsed, tune.seatSeconds, tune.riseSeconds);
  // First curl the trunk over folded knees, then push up off the planted feet.
  return { pitch: lerp(lerp(tune.landingPitch, tune.seatPitch, seat), 0, stand),
    lift: lerp(lerp(-tune.landingHipDrop, -tune.seatDrop, seat), 0, stand), forward: 0 };
}

function poseBicycleBody(actor, profile) {
  const hips = actor.bones.Hips;
  hips.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, -profile.pitch));
  actor.model.position.y += Math.max(0, profile.lift);
  hips.position.y += Math.min(0, profile.lift);
  hips.position.z += profile.forward;
  actor.model.updateMatrixWorld(true);
}

function plantPoint(actor, forward, { side, distance }) {
  const across = new THREE.Vector3(-forward.z, 0, forward.x).multiplyScalar(side === 'Left' ? -1 : 1);
  const point = actor.pos.clone().addScaledVector(forward, distance).addScaledVector(across, tune.plantSpread);
  point.y = tune.plantToeHeight;
  return point;
}

function poseBicycleBoots(actor, context) {
  if (context.elapsed <= 0) {
    poseKickTakeoff(actor, context);
    return;
  }
  poseKickRecovery(actor, context);
}

function poseKickTakeoff(actor, { cue, progress, forward }) {
  const swing = ease(progress, tune.push, 1);
  const takeoff = ease(progress, 0, tune.gather);
  const anchor = plantPoint(actor, forward, { side: 'Right', distance: .10 });
  const hip = actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3());
  const strike = swingBicycleToe(hip, { anchor, contact: strikePoint(cue, forward), forward, progress: swing, direction: 1, tuck: tune.anatomy.swingTuck });
  // Support first, then accelerate the striking boot. The other knee drives up first.
  poseBicycleLeg(actor, 'Right', { target: strike, weight: takeoff, flatten: 1 - swing, pitch: tune.bootPitch * swing });
  const drive = ease(progress, tune.gather, tune.drive);
  const swap = ease(progress, tune.drive, 1);
  const left = actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, tune.scissorForward);
  left.y += lerp(tune.kneeDrive, -tune.scissorBelowHip, swap);
  const target = plantPoint(actor, forward, { side: 'Left', distance: tune.plantForward }).lerp(left, drive);
  poseBicycleLeg(actor, 'Left', { target, weight: takeoff, flatten: 1 - drive, pitch: tune.bootPitch });
}

function swingBicycleToe(hip, { anchor, contact, forward, progress, direction, tuck = 0 }) {
  const start = anchor.clone().sub(hip), end = contact.clone().sub(hip);
  const side = new THREE.Vector3(forward.z, 0, -forward.x);
  const a = Math.atan2(start.y, start.dot(forward)), b = Math.atan2(end.y, end.dot(forward));
  // Sweep the sagittal arc around the pelvis, never through it. The knee tucks
  // while the leg accelerates, then extends into the actual ball contact.
  const turn = direction * (((b - a) * direction + Math.PI * 2) % (Math.PI * 2));
  const angle = a + turn * progress;
  const radius = lerp(Math.hypot(start.y, start.dot(forward)), Math.hypot(end.y, end.dot(forward)), progress)
    - tuck * Math.sin(Math.PI * progress);
  const toe = hip.clone().addScaledVector(forward, radius * Math.cos(angle)).addScaledVector(side, lerp(start.dot(side), end.dot(side), progress));
  toe.y += radius * Math.sin(angle);
  return toe;
}

function strikePoint(cue, forward) {
  const contact = cue.hit ?? cue.prep;
  return new THREE.Vector3(contact.fromPos.x, contact.height + MATCH_SIM_DATA.ball.radius, contact.fromPos.y)
    .addScaledVector(forward, MATCH_SIM_DATA.ball.radius);
}

function poseKickRecovery(actor, { cue, elapsed, forward }) {
  const follow = ease(elapsed, 0, tune.releaseSeconds);
  const land = ease(elapsed, tune.releaseSeconds, tune.landingSeconds);
  const release = 1 - ease(elapsed, tune.riseSeconds, motion.recoverySeconds);
  const right = actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, -tune.followBehind);
  right.y += tune.followAboveHip;
  const hip = actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3());
  const rightTarget = swingBicycleToe(hip, { anchor: strikePoint(cue, forward).lerp(right, follow),
    contact: plantPoint(actor, forward, { side: 'Right', distance: tune.plantForward }), forward, progress: land, direction: -1 });
  poseBicycleLeg(actor, 'Right', { target: rightTarget, weight: release, flatten: land, pitch: tune.bootPitch * (1 - follow) });
  const left = actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, tune.scissorForward);
  left.y -= tune.scissorBelowHip;
  left.lerp(plantPoint(actor, forward, { side: 'Left', distance: tune.plantForward }), land);
  poseBicycleLeg(actor, 'Left', { target: left, weight: release, flatten: land, pitch: tune.bootPitch * (1 - land) });
}

function poseBicycleArms(runtime, actor, { elapsed, progress, forward }) {
  const landing = ease(elapsed, tune.releaseSeconds, tune.landingSeconds);
  const release = 1 - ease(elapsed, tune.seatSeconds, tune.riseSeconds);
  const weight = elapsed <= 0 ? ease(progress, 0, tune.push) : release;
  if (!weight) return;
  for (const side of ['Left', 'Right']) {
    const shoulder = actor.bones[side + 'Arm'].getWorldPosition(new THREE.Vector3());
    const across = new THREE.Vector3(-forward.z, 0, forward.x).multiplyScalar(side === 'Left' ? -1 : 1);
    const target = shoulder.clone().addScaledVector(across, tune.armSpread);
    target.y -= .12;
    const handPlant = shoulder.clone().addScaledVector(across, tune.plantSpread).addScaledVector(forward, -.12);
    handPlant.y = tune.handPlantHeight;
    target.lerp(handPlant, landing);
    runtime.handIK(actor, side, target, weight);
  }
}

function keepBicycleBodyAboveGround(actor) {
  const low = Math.min(...['LeftToeBase', 'RightToeBase', 'Head', 'Hips', 'LeftHand', 'RightHand', 'LeftLeg', 'RightLeg']
    .map(name => actor.bones[name].getWorldPosition(new THREE.Vector3()).y));
  if (low < SIM_VIEW_DATA.pose.plantHeight) actor.bones.Hips.position.y += SIM_VIEW_DATA.pose.plantHeight - low;
}
