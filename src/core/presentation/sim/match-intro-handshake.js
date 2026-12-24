import { MathUtils, Vector3 } from 'three';
import { aimRenderedRightPalm } from './goal-ball-cradle.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sizeOf } from '../match3d/newview/rig.js';

const grip = SIM_VIEW_DATA.matchIntro.lineup.handshakePalm;

export function poseOpeningCaptains(runtime, players, progress) {
  const weight = MathUtils.smoothstep(progress, 0, grip.reachEnd) * (1 - MathUtils.smoothstep(progress, grip.releaseStart, 1));
  const captains = players.filter(player => player.introCaptain).map(captain => ({ captain, actor: runtime.players.find(player => player.id === captain.id) }));
  // a tall and a short captain meet each other halfway
  const height = grip.height * captains.reduce((sum, { actor }) => sum + sizeOf(actor), 0) / captains.length;
  for (const { captain, actor } of captains) {
    // The wrists stop short of the middle so that the palms meet there, each on its owner's right.
    const side = Math.sign(captain.position.x);
    const target = new Vector3(side * grip.spacing / 2 * sizeOf(actor), height, captain.position.z + grip.cameraSide - side * grip.ownSide);
    if (!actor.syncBody) runtime.handIK(actor, 'Right', target, weight);
    if (actor.syncBody) aimRenderedRightPalm(actor, target, weight);
  }
}
