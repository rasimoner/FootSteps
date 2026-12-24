import { MathUtils, Vector3 } from 'three';
import { aimRenderedRightPalm } from './goal-ball-cradle.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const grip = SIM_VIEW_DATA.matchIntro.lineup.handshakePalm;

export function poseOpeningCaptains(runtime, players, progress) {
  const weight = MathUtils.smoothstep(progress, 0, grip.reachEnd) * (1 - MathUtils.smoothstep(progress, grip.releaseStart, 1));
  for (const captain of players.filter(player => player.introCaptain)) {
    const actor = runtime.players.find(player => player.id === captain.id);
    // The wrists stop short of the middle so that the palms meet there, each on its owner's right.
    const side = Math.sign(captain.position.x);
    const target = new Vector3(side * grip.spacing / 2, grip.height, captain.position.z + grip.cameraSide - side * grip.ownSide);
    if (!actor.syncBody) runtime.handIK(actor, 'Right', target, weight);
    if (actor.syncBody) aimRenderedRightPalm(actor, target, weight);
  }
}
