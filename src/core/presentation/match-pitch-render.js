import { M } from '../state.js';
import { historicalMatchRuntime } from '../engine/historical-match-runtime.js';
import { paintExperimentalPitch } from './sim/career-pitch.js';

export function paintLivePitch() {
  if (M?.experimental) { paintExperimentalPitch(); return; }
  historicalMatchRuntime?.paintLegacyPitch();
}
