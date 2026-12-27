import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { footClearance } from '../match3d/newview/actions.js';
import { toeFromBody } from './scene-boot.js';

const { smoothstep } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);

/* A strike can begin in the middle of anything: a slide, a shoulder duel, a stride. What the last picture showed and
   what the strike starts from then differ; that difference is kept and worn off, so the player gets up into his
   swing. Call this while the actor still stands as the last picture left him. */
export function beginStrikeEntry(actor, sample, frame) {
  const strike = sample.strike?.beganAt ?? null, last = actor.sceneStrikeEntry ?? { strike: null };
  if (last.strike === strike) return;
  const drawn = strike != null && followsLastPicture(actor, sample, frame) ? drawnPose(actor) : null;
  actor.sceneStrikeEntry = { strike, time: drawn ? actor.scenePoseTime : frame.physicsTime, drawn, ...drawn ? bootsOf(actor) : { stood: {} } };
  // The stride's own smoothing would hide part of the difference and wear it off at its own, faster pace.
  if (drawn) actor.sceneGaitPose = null;
}

function followsLastPicture(actor, sample, frame) {
  const gap = frame.physicsTime - actor.scenePoseTime;
  return actor.sceneSampled && !sample.relocated && gap >= 0 && gap <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds;
}

export function blendStrikeEntry(actor, frame) {
  const entry = actor.sceneStrikeEntry, left = entry?.drawn ? 1 - smoothstep(frame.physicsTime - entry.time, 0, STRIKE_VIEW.entry.poseSeconds) : 0;
  if (left <= 0) { if (entry) entry.drawn = null; return; }
  entry.offset ??= differenceFrom(actor, entry.drawn);
  for (const [name, { turn, shift }] of entry.offset.bones) {
    actor.bones[name].quaternion.multiply(new THREE.Quaternion().slerp(turn, left));
    actor.bones[name].position.addScaledVector(shift, left);
  }
  actor.model.quaternion.multiply(new THREE.Quaternion().slerp(entry.offset.tilt, left));
  actor.model.position.y += entry.offset.lift * left;
  actor.model.updateMatrixWorld(true);
  // Halfway between lying and standing the legs would reach into the grass.
  actor.model.position.y -= Math.min(0, footClearance(actor.bones));
  actor.model.updateMatrixWorld(true);
}

// Where the last picture showed his boots. The strike goes on from there, whatever the body does.
const bootsOf = actor => ({ stood: standingBoots(actor), toes: { Left: toeFromBody(actor, 'Left'), Right: toeFromBody(actor, 'Right') } });

// The boots that have the grass under them, by their place on it.
function standingBoots({ bones, scenePlants }) {
  return Object.fromEntries(['Left', 'Right'].filter(side => scenePlants?.[side]).map(side => [side, bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3())]));
}

function drawnPose(actor) {
  return { bones: Object.entries(actor.bones).map(([name, bone]) => [name, { quaternion: bone.quaternion.clone(), position: bone.position.clone() }]), height: actor.model.position.y, tilt: tiltOf(actor) };
}

// How the body lies or leans, whichever way he faces.
const tiltOf = ({ model, heading }) => new THREE.Quaternion().setFromAxisAngle(up, -heading).multiply(model.quaternion);

function differenceFrom(actor, { bones, height, tilt }) {
  return { lift: height - actor.model.position.y, tilt: tiltOf(actor).invert().multiply(tilt), bones: bones.map(([name, drawn]) => [name,
    { turn: actor.bones[name].quaternion.clone().invert().multiply(drawn.quaternion), shift: drawn.position.clone().sub(actor.bones[name].position) }]) };
}
