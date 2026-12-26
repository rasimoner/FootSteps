import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { moveToe } from '../match3d/newview/leg-reach.js';
import { nearestBoot, reachPace, withinReach } from './scene-ball-reach.js';

const { slideReachSeconds, slideAheadMetres, ballContactSeconds } = SIM_VIEW_DATA.pose, { clamp, smoothstep } = THREE.MathUtils;

/* The boot of a man who slides goes out to where he means to meet the ball, is there when he does, and draws back from
   it as he slides on. A slide that meets nothing lets go of it in the same way. */
export function poseSlideFeet(actor, { sample, frame, seconds }) {
  const before = actor.sceneSlideReach?.began === actor.motion.t0 ? actor.sceneSlideReach : { began: actor.motion.t0, share: 0 };
  const wanted = meeting(sample, frame, actor.motion) ?? { position: before.position, weight: 0 };
  if (!wanted.position) return;
  const { target, share } = withinReach(actor, wanted), side = before.side ?? nearestBoot(actor, target), pace = reachPace(actor, { side, target, seconds });
  keepAhead(actor, target);
  actor.sceneSlideReach = { ...before, side, position: wanted.position, share: clamp(share, before.share - pace, before.share + pace) };
  if (actor.sceneSlideReach.share > 0) moveToe(actor, side, actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()).lerp(target, actor.sceneSlideReach.share));
}

// He slides past what he has met: his leg stays out before him and does not fold up under him to follow it.
function keepAhead(actor, target) {
  const looks = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), ahead = target.clone().sub(actor.pos).dot(looks);
  if (ahead < slideAheadMetres) target.addScaledVector(looks, slideAheadMetres - ahead);
}

// Where and how surely he meets the ball or the man: as planned until the contact, as it was made after it.
function meeting({ id, duel: { tackle } }, { contacts, physicsTime }, { t0 }) {
  const made = contacts.findLast(event => event.type === 'tackle' && event.fromId === id && event.kind === 'sliding' && event.time <= physicsTime && event.time > t0);
  if (made) return made.toPos && ['ball', 'player'].includes(made.contact) ? { position: onTheGrass(made.toPos), weight: Math.max(0, 1 - (physicsTime - made.time) / ballContactSeconds) } : null;
  if (tackle?.kind !== 'sliding' || !tackle.aim) return null;
  const contactAt = tackle.contactTick * MATCH_SIM_DATA.clock.stepSeconds;
  return { position: onTheGrass(tackle.aim), weight: smoothstep(physicsTime, contactAt - slideReachSeconds, contactAt) };
}

const onTheGrass = ({ x, y }) => ({ x, y: 0, z: y });
