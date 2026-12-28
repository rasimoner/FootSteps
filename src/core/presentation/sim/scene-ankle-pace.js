import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import LEG_JOINTS from '../../../data/match-sim-leg-joints.json';
import { lowestEdge } from '../match3d/newview/leg-joints.js';
import { moveToe, turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { layToes } from './scene-boot.js';

const QUICKEST = THREE.MathUtils.degToRad(LEG_JOINTS.ankle.degreesPerSecond);

/* An ankle turns no quicker than a man's. Where the next pose has it turned the other way at once, the heel takes a few
   pictures to get there, and the toe is where that pose wants it. A boot on the grass lies flat on it whatever the leg does,
   but the heel of one he is about to strike beside comes down first, onto the grass and not into it. */
export function keepAnklePace(actor, seconds) {
  if (!actor.sceneLastPose || !(seconds > 0) || seconds > FOOTING.footing.longestGapSeconds) return;
  for (const side of ['Left', 'Right'].filter(side => !actor.scenePlants[side] || actor.sceneClaims[side] > 0)) {
    const foot = actor.bones[`${side}Foot`], last = actor.sceneLastPose.turns.get(foot.name);
    if (last.angleTo(foot.quaternion) <= QUICKEST * seconds) continue;
    const toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
    foot.quaternion.copy(last.clone().rotateTowards(foot.quaternion, QUICKEST * seconds));
    foot.updateMatrixWorld(true);
    moveToe(actor, side, toe.setY(Math.max(toe.y, -sizeOf(actor) * lowestEdge(side, turnOf(foot, new THREE.Quaternion())))));
    layToes(actor, side);
  }
}
