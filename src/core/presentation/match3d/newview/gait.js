// Which recorded gait plays at a pace, and how far one cycle (two steps) of it takes him.
import * as THREE from 'three';
import FOOTING from '../../../../data/match-sim-footing.json' with { type: 'json' };
import { holdArms } from './arm-turnover.js';
import { sizeOf } from './rig.js';

const { smoothstep, lerp, clamp } = THREE.MathUtils, { gait: settings, stepsPerSecond } = FOOTING;

/* The recorded run belongs to one speed. At any other the legs turn over as fast as they do at that pace, and what is
   left over is the length of the step: `scale` says how much shorter or longer than recorded it has to be. */
export function matchGait(p, { speed, along, side, gait, hurry = 0 }) {
  const { walk, run, sprint } = gait, idle = 1 - smoothstep(speed, ...settings.standingSpeed), forwards = smoothstep(along, ...settings.backwards);
  const runs = smoothstep(speed, ...settings.runSpeed) * forwards, sprints = smoothstep(speed, ...settings.sprintSpeed) * forwards;
  const natural = lerp(lerp(walk.dist, run.dist, runs), sprint.dist, sprints) * sizeOf(p);
  const steps = stepRate(speed) / sizeOf(p) * (1 + settings.brakingRate * hurry) / (1 - settings.sidewaysShorter * side);
  const cycle = Math.min(2 * Math.max(speed, settings.standingSpeed[0]) / steps, natural * settings.longestShare);
  return { idle, runs, sprints, cycle, scale: cycle / natural, steps: 2 * speed / cycle };
}

/* How far forwards he runs, and whether he plays the run backwards. Whoever turns round in a few pictures does not change his
   run in as few, and goes over to the other way from the same pose: the recorded run and its mirror have one in common.
   Off his feet he has no run that would have to go on. */
export function turnGait(p, { faced, seconds }) {
  const last = p.isOnHisFeet && p.gait, most = settings.turnsPerSecond * seconds;
  const along = last ? clamp(faced, last.along - most, last.along + most) : faced, turnsBack = along < settings.turnsBackAt[p.gait?.turnsBack ? 1 : 0];
  if (last && turnsBack !== last.turnsBack) { p.phase = (1 - p.phase) % 1; holdArms(p); }
  return { along, turnsBack };
}

function stepRate(speed) {
  const next = stepsPerSecond.findIndex(([pace]) => pace >= speed);
  if (next < 1) return stepsPerSecond.at(next === 0 ? 0 : -1)[1];
  const [from, low] = stepsPerSecond[next - 1], [to, high] = stepsPerSecond[next];
  return lerp(low, high, clamp((speed - from) / (to - from), 0, 1));
}
