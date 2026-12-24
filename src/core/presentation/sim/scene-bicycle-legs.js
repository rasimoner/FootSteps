import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';

const tune = SIM_VIEW_DATA.bicycle.anatomy;
const { clamp, lerp } = THREE.MathUtils;
const X = new THREE.Vector3(1, 0, 0);
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();

// An overhead kick crosses the world-forward direction while the pelvis rolls.
// A fixed sagittal-plane normal follows the player's anatomical left/right axis;
// the knee always hinges on that plane, never on a projected world-forward pole.
export function poseBicycleLeg(actor, side, request) {
  if (!request.weight) return;
  const chain = bicycleChain(actor, side);
  const yaw = Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), actor.heading);
  const normal = X.clone().applyQuaternion(yaw);
  const solution = solveBicycleToe(chain, { ...request, normal, yaw });
  applyBicycleChain(actor, chain, { ...solution, weight: request.weight });
}

function bicycleChain(actor, side) {
  const upper = actor.bones[side + 'UpLeg'], lower = actor.bones[side + 'Leg'];
  const foot = actor.bones[side + 'Foot'];
  return { upper, lower, foot, hip: upper.getWorldPosition(V()), minimumReach: tune.minimumReach * sizeOf(actor),
    thigh: boneOffset(actor, side + 'Leg'), shin: boneOffset(actor, side + 'Foot'), sole: boneOffset(actor, side + 'ToeBase') };
}

function solveBicycleToe(chain, request) {
  const provisional = solveBicycleChain(chain, request);
  if (!request.flatten) return provisional;
  const pitch = supportedAnklePitch(provisional.lower, request);
  return solveBicycleChain(chain, { ...request, pitch });
}

function solveBicycleChain(chain, { target, normal, pitch }) {
  // Combine the articulated ankle and toe into the lower segment analytically.
  // Solving directly to the toe avoids a circular ankle guess and its branch flips.
  const ankle = Q().setFromAxisAngle(X, pitch);
  const shin = chain.shin.clone().add(chain.sole.clone().applyQuaternion(ankle));
  const delta = target.clone().sub(chain.hip), bearing = delta.clone().normalize();
  const side = normal.clone().addScaledVector(bearing, -normal.dot(bearing)).normalize();
  const bend = bearing.clone().cross(side).normalize();
  const reach = clamp(delta.length(), chain.minimumReach, chain.thigh.length() + shin.length() - tune.extensionMargin);
  const knee = kneeAt(chain, { reach, bearing, bend, shinLength: shin.length() });
  const end = chain.hip.clone().addScaledVector(bearing, reach);
  const upper = orientedBone(chain.thigh, knee.clone().sub(chain.hip), side);
  const lower = orientedBone(shin, end.sub(knee), side);
  return { upper, lower, foot: lower.clone().multiply(ankle) };
}

function kneeAt(chain, { reach, bearing, bend, shinLength: b }) {
  const a = chain.thigh.length();
  const along = (a * a - b * b + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, a * a - along * along));
  return chain.hip.clone().addScaledVector(bearing, along).addScaledVector(bend, height);
}

// Rig bind axes: +X is the lateral hinge, +Y points up the bone, +Z anterior.
// Derive both rotations from the same plane so the knee cannot acquire roll/yaw.
function orientedBone(rest, direction, side) {
  return segmentFrame(direction, side).multiply(segmentFrame(rest, X).invert());
}

function segmentFrame(direction, side) {
  const up = direction.clone().normalize().negate();
  const across = side.clone().addScaledVector(up, -side.dot(up)).normalize();
  const front = across.clone().cross(up).normalize();
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, front));
}

function supportedAnklePitch(lower, { yaw, flatten, pitch }) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(yaw).applyQuaternion(lower.clone().invert());
  const flat = clamp(Math.atan2(-forward.y, forward.z), tune.minimumAnklePitch, tune.maximumAnklePitch);
  const upright = new THREE.Vector3(0, 1, 0).applyQuaternion(lower).y;
  const support = flatten * THREE.MathUtils.smoothstep(upright, 0, .7);
  return clamp(lerp(pitch, flat, support), tune.minimumAnklePitch, tune.maximumAnklePitch);
}

function applyBicycleChain(actor, chain, solution) {
  const upper = chain.upper.parent.getWorldQuaternion(Q()).invert().multiply(solution.upper);
  const lower = solution.upper.clone().invert().multiply(solution.lower);
  const foot = solution.lower.clone().invert().multiply(solution.foot);
  chain.upper.quaternion.slerp(upper, solution.weight);
  chain.lower.quaternion.slerp(lower, solution.weight);
  chain.foot.quaternion.slerp(foot, solution.weight);
  actor.model.updateMatrixWorld(true);
}
