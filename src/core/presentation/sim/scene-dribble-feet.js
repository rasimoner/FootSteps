import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { nearestBoot } from './scene-ball-reach.js';
import { claimBoot } from './scene-boot-claims.js';
import { drawnLeg, movedLeg, toeAtBall } from './scene-leg-shape.js';
import { plantAt } from './scene-plant.js';
import { bootFacing } from './scene-touch-reach.js';

const { touch: settings } = DRIBBLE_VIEW, { footing: { landHeight } } = FOOTING, up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0), down = new THREE.Vector3(0, -1, 0);

/* The boot that plays the ball of a dribble meets it from the side it is sent away from, or with its sole from above.
   `share` says how far it is on its way there; the hips come down as far as the leg needs it to get there. */
export function poseDribbleTouch(actor, { boot, stepsDown }) {
  actor.sceneReach = {};
  if (stepsDown) stepDown(actor, stepsDown);
  if (boot?.share > 0) reachForTouch(actor, boot);
}

/* The boot that takes the other team's ball goes out to it before he has it, as far as a lunge gets, and meets it from his
   side. It is the one that is nearer when he sets out. */
export function poseTakingTouch(actor, { time, position }, now) {
  const met = new THREE.Vector3().copy(position), push = met.clone().sub(actor.pos).setY(0).normalize(), share = 1 - Math.max(0, time - now - settings.arrivesSeconds) / settings.takingSeconds;
  if (share <= 0) return;
  actor.sceneTaking = { side: actor.sceneTaking?.side ?? nearestBoot(actor, met), time };
  reachForTouch(actor, { side: actor.sceneTaking.side, style: 'low', push, met, share, left: time - now, hurried: true });
}

/* A runner's touch is part of his step: the boot that has met the ball goes down onto the grass where it met it. It
   never rides along on the ball. */
function stepDown(actor, side) {
  actor.scenePlants[side] = plantAt(actor, side, { toe: actor.sceneBoots[side] });
  delete actor.sceneSteps[side];
}

function reachForTouch(actor, { side, style, push, met, share, left, hurried }) {
  const sole = style === 'sole', heelUp = heelUpFor(actor, { style, met }), way = sole ? down : push, free = drawnLeg(actor, side), facing = facingFor(actor, { side, style, push });
  const boot = new THREE.Quaternion().setFromAxisAngle(up, facing).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));
  const start = met.clone().addScaledVector(way, -settings.startMetres[style]);
  if (!sole) start.y = settings.toeHeight;
  const toe = toeAtBall(movedLeg(actor, side, { toe: start, boot }), met, way);
  actor.sceneLunge = { side, toe, left: Math.max(0, left - settings.arrivesSeconds), facing, heelUp, stood: hurried || free.toe.y - STANDING_TOE < landHeight, wanted: { toe: free.toe.lerp(toe, share), boot: free.boot.slerp(boot, share) } };
  claimBoot(actor, side, share);
}

const heelUpFor = (actor, { style, met }) => style === 'sole' ? soleTurn(actor, met) : style === 'heel' ? 0 : settings.heelUp;

// The heel looks the way it sends the ball.
function facingFor({ heading }, { side, style, push }) {
  if (style === 'sole') return heading;
  return bootFacing(heading, { side, push: style === 'heel' ? push.clone().negate() : push });
}

// He pulls his toes up over a ball that is near, and points them at one he only just gets to.
function soleTurn(actor, { x, z }) {
  const { near, far, heelUp: [raised, pointed] } = settings.sole;
  return THREE.MathUtils.lerp(raised, pointed, THREE.MathUtils.smoothstep(Math.hypot(x - actor.pos.x, z - actor.pos.z) / sizeOf(actor), near, far));
}
