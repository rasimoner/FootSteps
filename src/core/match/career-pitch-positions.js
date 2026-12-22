// Percentage positions are a career/display projection, not the simulation authority.
import { M, S } from '../state.js';
import { oppRadarPos } from './lineup-geometry.js';

const limitPosition = (value, min, max) => Math.max(min, Math.min(max, value));
export function basePitchPosition(id,side) {
  if (id == null || side==='none') return [50,50];
  const old=side==='user'?(M.matchPositions?.[id]||S.positions?.[id]||[50,50]):oppRadarPos(Math.max(0,Number(String(id).slice(1))||0));
  const x=100-old[1];
  return [limitPosition(M.secondHalf?100-x:x,3,97),limitPosition(old[0],5,95)];
}
export function eventPoint(id,side) {
  if (id==null || side==='none') return [50,50];
  if (M.dynamicPositions && M.dynamicPositions[String(id)]) return [...M.dynamicPositions[String(id)]];
  return basePitchPosition(id,side);
}
