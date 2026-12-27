import { MathUtils } from 'three';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { MOTIONS } from '../match3d/newview/runtime.js';

export const THROW_ACTION = 'gkThrow', THROWING_HAND = 'Right';

/* How far he has taken the ball out of both his hands into the one that throws it, from 0 to 1. He draws his arm back before the motor
   lets go, so that the ball leaves the glove when that is in front of him. */
export function throwingShare({ ball: { keeperThrow }, physicsTime }, id) {
  if (keeperThrow?.keeperId !== id) return 0;
  const begins = keeperThrow.releaseAt - MOTIONS[THROW_ACTION].contact;
  return MathUtils.smoothstep(physicsTime, begins, begins + KEEPER_VIEW.throw.oneHandedSeconds);
}
