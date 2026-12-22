import { M } from '../state.js';
import { paintLegacyPitch } from '../engine/pitch-v73.js';
import { paintExperimentalPitch } from './sim/career-pitch.js';

export function paintLivePitch() {
  if (M?.experimental) { paintExperimentalPitch(); return; }
  paintLegacyPitch();
}
