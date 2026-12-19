import SANTRA_DATA from '../../data/santra.json';
import { clampSimValue } from './geometry.js';

const settings = SANTRA_DATA.careerFreeKick;
const numeric = value => Number.isFinite(value) ? value : 0;

export function freeKickAimMetres(aim) {
  return clampSimValue(numeric(aim), -settings.wideAimMetres, settings.wideAimMetres);
}

export function freeKickBendMetres(curve, direction) {
  return clampSimValue(numeric(curve), -1, 1) * settings.bendMetres * direction;
}

export function freeKickCurveOffset(fraction, bend) {
  return -4 * bend * fraction * (1 - fraction);
}

export function launchFreeKickCurve(flight, option) {
  if (!option.bendMetres || !flight.velocity.x) return null;
  const seconds = (option.target.x - flight.position.x) / flight.velocity.x;
  if (seconds <= 0) return null;
  const startSlope = freeKickCurveOffset(0.5, option.bendMetres) * 4;
  flight.velocity.y += startSlope / seconds;
  return { curveAcceleration: -2 * startSlope / (seconds * seconds) };
}

export function activeFreeKickAcceleration(shot) {
  return shot?.saved || shot?.rebound ? 0 : (shot?.curveAcceleration ?? 0);
}
