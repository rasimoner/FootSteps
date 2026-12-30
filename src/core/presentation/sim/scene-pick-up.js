import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { maximumAnimationGapSeconds, pickUp: settings } = SIM_VIEW_DATA.pose, { clamp, smoothstep } = THREE.MathUtils, STANDS = { share: 0, spot: null, since: Infinity };

/* Whoever throws the ball in bends down for it on his last steps, takes it in both hands and brings it up as he rises. `share` is how far he
   is down, `spot` where the ball lay and `since` how long he has had it. */
export function followPickUp(actor, { sample, frame, seconds }) {
  const before = seconds > maximumAnimationGapSeconds ? STANDS : actor.scenePickUp ?? STANDS;
  const spot = ballToThrow(sample, frame), since = frame.ball.heldBy === sample.id ? sinceTaken(before, seconds) : Infinity;
  const most = seconds / settings.bendSeconds, wanted = spot ? nearness(actor, spot) : 1 - lifted(since);
  const share = clamp(wanted, before.share - most, before.share + most);
  actor.scenePickUp = { share, spot: spot ?? before.spot, since };
  actor.loops.pickUp = actor.loopsWant.pickUp = share;
  // The throw itself begins as he comes up.
  if (actor.act?.name === 'throwIn') actor.act = { ...actor.act, weight: 1 - share };
}

const sinceTaken = ({ since, spot }, seconds) => since < Infinity ? since + seconds : spot ? 0 : settings.liftSeconds;

// It lies where it went out, once the picture no longer shows how it ran on from there.
function ballToThrow({ id }, { ball: { restart, heldBy, position } }) {
  const isHis = restart?.kind === 'throwIn' && restart.takerId === id && heldBy == null;
  return isHis && Math.hypot(position.x - restart.position.x, position.z - restart.position.y) <= settings.liesWithinMetres ? new THREE.Vector3().copy(position) : null;
}

const nearness = ({ pos }, spot) => 1 - smoothstep(Math.hypot(pos.x - spot.x, pos.z - spot.z), ...settings.bendMetres);

// He comes up once he has it.
const lifted = since => smoothstep(since, settings.graspSeconds, settings.liftSeconds);

// Where his hands go: down to the ball, and with it up to the `grip` he throws it from.
export function pickUpReach({ scenePickUp }, grip) {
  const { share, spot, since } = scenePickUp ?? STANDS;
  if (!spot) return grip && { target: grip, weight: 1 };
  return grip ? { target: spot.clone().lerp(grip, lifted(since)), weight: 1 } : { target: spot.clone(), weight: share };
}
