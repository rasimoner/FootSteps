import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import ACROBATICS_VIEW from '../../../data/match-sim-acrobatics-view.json';
import RESTART_DATA from '../../../data/match-sim-restarts.json';
import { poseBicycleLeg } from './scene-bicycle-legs.js';
import { ACROBATIC_TILTS, OVERHEAD_FALL_MOMENTS } from '../match3d/newview/acrobatic-actions.js';
import { extraRise, sizeOf } from '../match3d/newview/rig.js';
import { lowestOf } from './scene-falls.js';
import { layOver } from './scene-lay-over.js';

const tune = SIM_VIEW_DATA.bicycle, motion = RESTART_DATA.aerial.bicycle;
const ease = (value, start, end) => THREE.MathUtils.smoothstep(value, start, end);
const lerp = THREE.MathUtils.lerp;
const axis = new THREE.Vector3(1, 0, 0);
// how far his boots and hands go is measured in his own limbs; the tuned lengths are the rig's
const limbLengths = actor => Object.fromEntries(Object.entries(tune.limbs).map(([name, metres]) => [name, metres * sizeOf(actor)]));

export function simulationBicycleCue(sample, frame) {
  if (frame.goalCelebrationActive || sample.celebration) return null;
  const prep = frame.contacts.findLast(event => event.type === 'bicyclePreparation'
    && event.fromId === sample.id && event.technique.half === frame.half && event.time <= frame.physicsTime);
  if (!prep) return null;
  const hit = frame.contacts.findLast(event => event.type === 'aerialContact' && event.kind === 'bicycle'
    && event.fromId === sample.id && event.time >= prep.time && event.time <= frame.physicsTime + MATCH_SIM_DATA.clock.epsilon);
  const contactTime = hit?.time ?? prep.technique.contactTime;
  return frame.physicsTime <= contactTime + motion.recoverySeconds ? { prep, hit, contactTime, isMissed: !hit && isMissing(sample, prep, frame.physicsTime) } : null;
}

// The motor knows with the take-off that he is going to miss it, and once he should have had it everybody does.
const isMissing = ({ leap }, { technique: { contactTime } }, now) => leap?.contactAt === contactTime ? leap.isLost : now > contactTime;

export function poseSimulationBicycle(runtime, actor, frame) {
  const cue = actor.sceneBicycle;
  if (!cue) return;
  const elapsed = frame.physicsTime - cue.contactTime, down = ease(elapsed, tune.releaseSeconds, tune.landingSeconds);
  if (down < 1) poseOverhead(runtime, actor, { cue, elapsed });
  if (elapsed > 0) fallFromOverhead(actor, { elapsed, down });
  actor.scenePlants = {};
}

function poseOverhead(runtime, actor, { cue, elapsed }) {
  const progress = 1 + elapsed / (cue.contactTime - cue.prep.time), jumpLift = Math.max(0, tune.jumpLift + extraRise(actor, strikeHeight(cue)));
  poseBicycleBody(actor, takeoffProfile(Math.min(1, progress), jumpLift));
  const context = { cue, elapsed, progress, limbs: limbLengths(actor), forward: new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)) };
  poseBicycleBoots(actor, context);
  poseBicycleArms(runtime, actor, context);
}

/* He comes down as a stone does, on his hands and his back, and gets up over one knee. */
function fallFromOverhead(actor, { elapsed, down }) {
  const { model, bones } = actor, moment = Math.min(1, elapsed / motion.recoverySeconds), hung = model.position.y, stands = ease(elapsed, tune.standsSeconds, motion.recoverySeconds);
  layOver(bones, { action: 'overheadFall', tilts: ACROBATIC_TILTS.overheadFall, moments: OVERHEAD_FALL_MOMENTS, moment, weight: down * (1 - stands) });
  model.updateMatrixWorld(true);
  const ground = hung - lowestOf(bones), fallen = Math.min(1, (elapsed / tune.landingSeconds) ** 2);
  model.position.y = Math.max(ground, lerp(hung, ground, fallen));
  model.updateMatrixWorld(true);
}

function takeoffProfile(progress, jumpLift) {
  const gather = ease(progress, 0, tune.gather);
  const push = ease(progress, tune.gather, tune.push);
  const rotate = ease(progress, tune.gather, 1);
  // Flex against the grass, extend the support leg, then rotate about the hips.
  return { pitch: -.12 * gather * (1 - rotate) + tune.maximumPitch * rotate,
    lift: -tune.gatherDrop * gather * (1 - push) + jumpLift * push,
    forward: tune.anatomy.flightHipForward * push };
}

function poseBicycleBody(actor, profile) {
  const hips = actor.bones.Hips;
  hips.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, -profile.pitch));
  actor.model.position.y += Math.max(0, profile.lift);
  hips.position.y += Math.min(0, profile.lift);
  hips.position.z += profile.forward;
  actor.model.updateMatrixWorld(true);
}

function plantPoint(actor, { forward, limbs }, { side, distance }) {
  const across = new THREE.Vector3(-forward.z, 0, forward.x).multiplyScalar(side === 'Left' ? -1 : 1);
  const point = actor.pos.clone().addScaledVector(forward, distance).addScaledVector(across, limbs.plantSpread);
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

function poseKickTakeoff(actor, context) {
  const { cue, progress, forward, limbs } = context;
  const swing = ease(progress, tune.push, 1);
  const takeoff = ease(progress, 0, tune.gather);
  const anchor = plantPoint(actor, context, { side: 'Right', distance: limbs.strikerForward });
  const hip = actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3());
  const strike = swingBicycleToe(hip, { anchor, contact: strikePoint(cue, forward), forward, progress: swing, tuck: limbs.swingTuck });
  // Support first, then accelerate the striking boot. The other knee drives up first.
  poseBicycleLeg(actor, 'Right', { target: strike, weight: takeoff, flatten: 1 - swing, pitch: tune.bootPitch * swing });
  const drive = ease(progress, tune.gather, tune.drive);
  const swap = ease(progress, tune.drive, 1);
  const left = actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, limbs.scissorForward);
  left.y += lerp(limbs.kneeDrive, -limbs.scissorBelowHip, swap);
  const target = plantPoint(actor, context, { side: 'Left', distance: limbs.plantForward }).lerp(left, drive);
  poseBicycleLeg(actor, 'Left', { target, weight: takeoff, flatten: 1 - drive, pitch: tune.bootPitch });
}

function swingBicycleToe(hip, { anchor, contact, forward, progress, tuck }) {
  const start = anchor.clone().sub(hip), end = contact.clone().sub(hip);
  const side = new THREE.Vector3(forward.z, 0, -forward.x);
  const a = Math.atan2(start.y, start.dot(forward)), b = Math.atan2(end.y, end.dot(forward));
  // Sweep the sagittal arc around the pelvis, never through it. The knee tucks
  // while the leg accelerates, then extends into the actual ball contact.
  const turn = (b - a + Math.PI * 2) % (Math.PI * 2);
  const angle = a + turn * progress;
  const radius = lerp(Math.hypot(start.y, start.dot(forward)), Math.hypot(end.y, end.dot(forward)), progress)
    - tuck * Math.sin(Math.PI * progress);
  const toe = hip.clone().addScaledVector(forward, radius * Math.cos(angle)).addScaledVector(side, lerp(start.dot(side), end.dot(side), progress));
  toe.y += radius * Math.sin(angle);
  return toe;
}

const strikeHeight = cue => (cue.hit ?? cue.prep).height + MATCH_SIM_DATA.ball.radius - (cue.isMissed ? ACROBATICS_VIEW.missesByMetres : 0);

function strikePoint(cue, forward) {
  const { fromPos } = cue.hit ?? cue.prep;
  return new THREE.Vector3(fromPos.x, strikeHeight(cue), fromPos.y)
    .addScaledVector(forward, MATCH_SIM_DATA.ball.radius);
}

// The leg that has struck goes on over his head, the other stays under him.
function poseKickRecovery(actor, { cue, elapsed, forward, limbs }) {
  const follow = ease(elapsed, 0, tune.releaseSeconds), right = actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, -limbs.followBehind);
  right.y += limbs.followAboveHip;
  poseBicycleLeg(actor, 'Right', { target: strikePoint(cue, forward).lerp(right, follow), weight: 1, flatten: 0, pitch: tune.bootPitch * (1 - follow) });
  const left = actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, limbs.scissorForward);
  left.y -= limbs.scissorBelowHip;
  poseBicycleLeg(actor, 'Left', { target: left, weight: 1, flatten: 0, pitch: tune.bootPitch });
}

function poseBicycleArms(runtime, actor, { progress, forward, limbs }) {
  const weight = ease(progress, 0, tune.push);
  if (!weight) return;
  for (const side of ['Left', 'Right']) {
    const target = actor.bones[side + 'Arm'].getWorldPosition(new THREE.Vector3()).addScaledVector(new THREE.Vector3(-forward.z, 0, forward.x), side === 'Left' ? -limbs.armSpread : limbs.armSpread);
    target.y -= limbs.armDrop;
    runtime.handIK(actor, side, target, weight);
  }
}
