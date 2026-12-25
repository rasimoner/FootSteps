// The foot he stands on while the other one plays: its sole is on the grass and the body comes down as far as that takes.
import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../../data/match-sim-view.json' with { type: 'json' };
import { boneOffset, sizeOf } from './rig.js';

const { standingHeight, standing } = SIM_VIEW_DATA.pose, up = new THREE.Vector3(0, 1, 0);

// How high the toe joint of a boot is that stands flat on the grass.
export const STANDING_TOE = standingHeight;

/* How far the hip is above the height from which the leg still reaches an ankle there. A leg that is to stay bent
   reaches with a `share` of its length. */
export function hipAboveReach(actor, { side, ankle, share = 1 }) {
  const [hip, knee, foot] = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part].getWorldPosition(new THREE.Vector3()));
  const leg = share * (hip.distanceTo(knee) + knee.distanceTo(foot));
  return hip.y - ankle.y - Math.sqrt(Math.max(0, leg ** 2 - (ankle.x - hip.x) ** 2 - (ankle.z - hip.z) ** 2));
}

// How far he can come down before he would sit rather than stand.
export const roomBelowHips = (actor, hipHeight) => Math.max(0, hipHeight - standing.lowestHipMetres * sizeOf(actor));

/* Lowers the body until the leg reaches `target`, and says how much of `weight` that leg then takes: a spot the body
   has left behind is let go little by little, where a leg at full stretch would hang in the air over it. */
export function settleOnFoot(actor, { side, target, weight }) {
  const ankle = target.clone().sub(boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading));
  const short = Math.max(0, hipAboveReach(actor, { side, ankle, share: standing.legShare }));
  const sink = Math.min(short, roomBelowHips(actor, actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3()).y));
  const held = weight * (1 - THREE.MathUtils.smoothstep(short - sink, 0, standing.letGoMetres));
  actor.model.position.y -= sink * held;
  actor.model.updateMatrixWorld(true);
  return held;
}
