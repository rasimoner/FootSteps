import * as THREE from 'three';
import KEEPER_ANIMATION_DATA from '../../../data/match-sim-keeper-animation.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

const settings = KEEPER_ANIMATION_DATA.replayContact;
const smooth = THREE.MathUtils.smoothstep;
const point = (actor, bone) => actor.bones[bone].getWorldPosition(new THREE.Vector3());

function contactWeight(time, event) {
  const elapsed = time - event.eventTime;
  const lead = Math.max(Number.EPSILON, Math.min(settings.leadSeconds, event.eventTime - (event.saveContact.reactionAt ?? event.eventTime - settings.leadSeconds)));
  if (elapsed < -lead || elapsed > settings.releaseSeconds) return 0;
  return smooth(elapsed, -lead, 0) * (1 - smooth(elapsed, 0, settings.releaseSeconds));
}

export function chooseKeeperSaveArm(actor, target) {
  actor.model.updateMatrixWorld(true);
  return ['Left','Right'].sort((a,b)=>point(actor, a+'Hand').distanceToSquared(target)-point(actor, b+'Hand').distanceToSquared(target))[0];
}

function gloveTargets(actor, target, { caught, side }) {
  if (caught) {
    const axis = point(actor, 'RightArm').sub(point(actor, 'LeftArm')).normalize();
    return ['Left','Right'].map(side=>({ side, target:target.clone().addScaledVector(axis, settings.gloveSurfaceMetres * (side==='Left'?-1:1)) }));
  }
  const surface = point(actor, side+'Arm').sub(target).normalize().multiplyScalar(settings.gloveSurfaceMetres);
  return [{ side, target:target.clone().add(surface) }];
}

function armReach(actor, side) {
  const shoulder=point(actor, side+'Arm'), elbow=point(actor, side+'ForeArm'), hand=point(actor, side+'Hand');
  return shoulder.distanceTo(elbow)+elbow.distanceTo(hand)-settings.armMarginMetres;
}

function bodyShift(actor, targets) {
  const shift=new THREE.Vector3();
  // The recorded player root never moves. The pelvis carries the remaining reach of the dive.
  for (let pass=0; pass<2; pass++) for (const {side,target} of targets) {
    const gap=target.clone().sub(point(actor, side+'Arm')).sub(shift);
    const excess=gap.length()-armReach(actor,side);
    if(excess>0) shift.addScaledVector(gap.normalize(),excess);
  }
  shift.y=THREE.MathUtils.clamp(shift.y,0,settings.maximumLiftMetres);
  return shift.clampLength(0,MATCH_SIM_DATA.goalkeeper.maximumDiveReach);
}

function translatePelvis(actor, shift) {
  const hips=actor.bones.Hips;
  const world=hips.getWorldPosition(new THREE.Vector3()).add(shift);
  hips.position.copy(hips.parent.worldToLocal(world));
  actor.model.updateMatrixWorld(true);
}

function reachSave(runtime, actor, { targets, weight }) {
  translatePelvis(actor,bodyShift(actor,targets).multiplyScalar(weight));
  // Replay can seek in either direction; do not reuse or change the live IK history.
  const livePoles=actor.armPoles;
  actor.armPoles={};
  for(const {side,target} of targets) runtime.handIK(actor,side,target,weight);
  actor.armPoles=livePoles;
}

export function poseKeeperReplayContact(runtime, actor, { playback, ball }) {
  if(!playback.saveContact || !actor?.keeper) return;
  const weight=contactWeight(playback.time,playback);
  if(weight<=0) return;
  actor.model.updateMatrixWorld(true);
  const caught=playback.saveContact.kind==='catch';
  const target=new THREE.Vector3().copy(playback.saveContact.point);
  // Once a caught ball is controlled, the recorded grip carries it through recovery.
  if(caught && playback.time>playback.eventTime) target.lerp(ball.position,smooth(playback.time-playback.eventTime,0,settings.releaseSeconds));
  reachSave(runtime,actor,{ targets:gloveTargets(actor,target,{ caught, side:playback.saveContact.side }), weight });
  if(caught && playback.time>=playback.eventTime) ball.position.copy(point(actor,'LeftHand').add(point(actor,'RightHand')).multiplyScalar(.5));
}
