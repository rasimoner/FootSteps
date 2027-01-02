import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import FOOTING from '../../../data/match-sim-footing.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { flat, swingToMeet, swingTowards, upright } from './scene-boot-pace.js';

const { support: settings } = STRIKE_VIEW, { pace: drop } = FOOTING, STILL = new THREE.Vector3(), { degToRad, smoothstep } = THREE.MathUtils;

/* The next picture of a boot on its way to `spot`, where it lands at `lands`: it goes on from where and as fast as the last
   picture showed it, no faster than a foot can step, over the grass and not along it. When the time is up it comes down where
   it has got to. */
export function stepTowards({ actor, side, foot, spot, time, before, lands }) {
  const seconds = time - before, left = lands - time;
  if (!(seconds > 0)) return { target: foot.clone(), share: 0, down: false };
  // The last picture's place was seen from the body, and the body has gone on since.
  const from = foot.clone().addScaledVector(actor.vel, -seconds), pace = actor.sceneBootPace ? actor.sceneBootPace[side].clone().add(actor.vel) : null, step = { toe: from, pace, spot, left, seconds, fastest: settings.stepSpeed + actor.vel.length() };
  if (left <= MATCH_SIM_DATA.clock.epsilon) return landAt(step);
  const target = overGrass(step);
  return { target: target.setY(from.y + climb(step, target)), share: seconds / (lands - before), down: false };
}

// Down onto the grass before anything else, and as near to the spot as it still gets.
function landAt({ toe, spot, seconds, fastest }) {
  const farthest = fastest * seconds, falls = Math.min(toe.y - STANDING_TOE, farthest), target = flat(spot).sub(flat(toe)).clampLength(0, Math.sqrt(farthest ** 2 - falls ** 2)).add(toe).setY(toe.y - falls), down = target.y - STANDING_TOE <= settings.landedMetres;
  return { target: down ? target.setY(STANDING_TOE) : target, share: 1, down };
}

const overGrass = ({ toe, pace, spot, left, seconds, fastest }) => swingToMeet({ toe: flat(toe), pace: pace && flat(pace) }, { place: flat(spot), left, velocity: STILL, seconds, fastest, hardest: settings.hardestStep }).multiplyScalar(seconds).add(toe);

// Over the grass as high as it has still to go, no higher than it gets down from in time, and down to just over it in the last
// picture before it lands.
function climb({ toe, pace, spot, left, seconds, fastest }, target) {
  const high = Math.min(settings.liftMetres, flat(spot).distanceTo(flat(target)) * settings.liftShare, fallenIn(left / 2)), lowest = STANDING_TOE + drop.glideHeight, limits = { velocity: STILL, seconds, fastest };
  if (left < 2 * Math.sqrt(Math.max(0, toe.y - lowest) / drop.hardestReach) + settings.settlePictures * seconds) return swingToMeet({ toe: upright(toe), pace: pace && upright(pace) }, { ...limits, hardest: settings.hardestStep, place: new THREE.Vector3(0, lowest, 0), left: Math.max(0, left - seconds) }).y * seconds;
  return swingTowards({ toe: upright(toe), pace: pace && upright(pace), aim: { place: new THREE.Vector3(0, Math.max(lowest, STANDING_TOE + high), 0), pace: STILL } }, { ...limits, ways: [upright], share: 1 }).y * seconds;
}

// Once the body has gone on over a boot that stands, the heel comes up and he pushes off his toes.
export const raisedHeel = (actor, boot) => degToRad(settings.heelUpDegrees) * passedShare(actor, boot, settings.heelUpMetres);

// How far the body has gone on over a boot, as a share of the way between two distances.
export function passedShare(actor, { side, target }, distances) {
  const hip = actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3());
  const passed = (hip.x - target.x) * Math.sin(actor.heading) + (hip.z - target.z) * Math.cos(actor.heading);
  return smoothstep(passed, ...distances.map(metres => metres * sizeOf(actor)));
}

// As long as a boot takes to come down from there and be stopped over the grass, and from how high it does that in so many seconds.
export const fallSeconds = height => 2 * Math.sqrt(Math.max(0, height) / drop.hardestDrop);
const fallenIn = seconds => drop.hardestDrop * (seconds / 2) ** 2;
