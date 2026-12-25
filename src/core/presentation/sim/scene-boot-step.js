import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';

const { support: settings } = STRIKE_VIEW, { clamp, degToRad, smoothstep } = THREE.MathUtils;

/* The next picture of a boot on its way to `spot`, where it lands at `lands`: from where the last picture showed it,
   no faster than a foot can step, over the grass and not along it. When the time is up it comes down where it has got
   to. */
export function stepTowards({ foot, spot, time, before, lands }) {
  const share = time < lands - MATCH_SIM_DATA.clock.epsilon ? (time - before) / (lands - before) : 1, farthest = settings.stepSpeed * (time - before);
  const way = spot.clone().sub(foot).setY(0), along = way.clone().multiplyScalar(share).clampLength(0, farthest), ahead = way.sub(along).length();
  const height = share < 1 ? STANDING_TOE + Math.min(settings.liftMetres, ahead * settings.liftShare) : STANDING_TOE;
  // It is off the grass before it goes anywhere.
  const climb = clamp((height - foot.y) * (height > foot.y ? Math.max(share, settings.riseShare) : share), -farthest, farthest);
  const target = along.clampLength(0, Math.sqrt(farthest ** 2 - climb ** 2)).add(foot).setY(foot.y + climb);
  const down = share === 1 && target.y - STANDING_TOE <= settings.landedMetres;
  return { target: down ? target.setY(STANDING_TOE) : target, share, down };
}

// Once the body has gone on over a boot that stands, the heel comes up and he pushes off his toes.
export const raisedHeel = (actor, boot) => degToRad(settings.heelUpDegrees) * passedShare(actor, boot, settings.heelUpMetres);

// How far the body has gone on over a boot, as a share of the way between two distances.
export function passedShare(actor, { side, target }, distances) {
  const hip = actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3());
  const passed = (hip.x - target.x) * Math.sin(actor.heading) + (hip.z - target.z) * Math.cos(actor.heading);
  return smoothstep(passed, ...distances.map(metres => metres * sizeOf(actor)));
}
