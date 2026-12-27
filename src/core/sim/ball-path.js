import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';
import { bounceOff } from './ball-impact.js';
import { rollingSpin } from './ball-spin.js';
import { secondsToStop } from './ball-rolling.js';

const { radius, gravity, rollingDeceleration } = MATCH_SIM_DATA.ball, { air, turf, slipCoupling, massKilograms } = BALL_DATA;
const { exp, hypot, max, sign, sqrt, abs, PI } = Math;
const UPWARDS = Object.freeze({ x: 0, y: 0, up: 1 }), AIR_SHARE = air.densityKilogramsPerCubicMetre * PI * radius ** 2 / (2 * massKilograms);
const SLIP_FADES = (1 + slipCoupling) * turf.slidingFriction * gravity, LEAST_SLIP = 1e-6;

/* The way of a ball that nobody touches, as stretches on each of which one even push is on it: through the air, off the turf, sliding over
   the grass until it rolls, and rolling until it lies still. A stretch is worked out when somebody first asks about it. */
export function beginPath(motion) {
  return { stretches: [stretchFrom(motion.height > 0 ? motion : { ...motion, height: 0, verticalVelocity: max(0, motion.verticalVelocity) }, 0)] };
}

export function stretchAt(path, seconds) {
  let index = 0;
  while (endOf(stretchNumber(path, index)) < seconds) index++;
  return path.stretches[index];
}

const stretchNumber = ({ stretches }, index) => stretches[index] ?? stretches[stretches.push(nextStretch(stretches[index - 1])) - 1];

/* The stretches from the start until `latest`, in order, for whoever looks for the moment the ball gets somewhere. */
export function* stretchesUntil(path, latest) {
  for (let index = 0; ; index++) {
    const stretch = stretchNumber(path, index);
    if (stretch.begins > latest) return;
    yield stretch;
  }
}

export const endOf = ({ begins, lasts }) => begins + lasts;

export function motionWithin(stretch, elapsed) {
  const motion = pushedAlong(stretch, elapsed);
  if (motion.height < 0) motion.height = 0;
  return motion;
}

// Only where it is by then, for those who do not ask how it moves.
export function placeWithin({ motion: { position, velocity, height, verticalVelocity }, push }, elapsed) {
  const half = elapsed * elapsed / 2;
  return { x: position.x + velocity.x * elapsed + push.x * half, y: position.y + velocity.y * elapsed + push.y * half, height: max(0, height + verticalVelocity * elapsed + push.up * half) };
}

function pushedAlong({ motion, push, twist }, elapsed) {
  const { position, velocity, height, verticalVelocity, spin } = motion, half = elapsed * elapsed / 2;
  return { position: { x: position.x + velocity.x * elapsed + push.x * half, y: position.y + velocity.y * elapsed + push.y * half },
    velocity: { x: velocity.x + push.x * elapsed, y: velocity.y + push.y * elapsed },
    height: height + verticalVelocity * elapsed + push.up * half, verticalVelocity: verticalVelocity + push.up * elapsed,
    spin: { x: spin.x + twist.x * elapsed, y: spin.y + twist.y * elapsed, up: faded(spin.up, twist.up * elapsed) } };
}

/* Where the air alone takes the ball in that time, as if there were no grass under it: for whoever works out how to strike it. */
export function flownFor(motion, seconds) {
  let flown = motion;
  for (let left = seconds; left > 0; left -= air.stretchSeconds) flown = pushedAlong({ motion: flown, ...flight(flown) }, Math.min(left, air.stretchSeconds));
  return flown;
}

const faded = (value, loss) => sign(value) * max(0, abs(value) - loss);

function nextStretch(last) {
  const end = motionWithin(last, last.lasts);
  return stretchFrom(last.arrives ? last.arrives(end) : end, endOf(last));
}

function stretchFrom(motion, begins) {
  return { begins, motion, ...(motion.height > 0 || motion.verticalVelocity > 0 ? flight(motion) : ground(motion)) };
}

/* Through the air: the push halfway along stands for the whole stretch. */
function flight(motion) {
  const { velocity, verticalVelocity, spin } = motion, half = air.stretchSeconds / 2, first = airPush({ x: velocity.x, y: velocity.y, up: verticalVelocity }, spin);
  const push = airPush({ x: velocity.x + first.x * half, y: velocity.y + first.y * half, up: verticalVelocity + first.up * half }, spin), landing = secondsDownTo({ motion, push }, 0);
  const fade = 1 / air.spinFadeSeconds, twist = { x: -spin.x * fade, y: -spin.y * fade, up: abs(spin.up) * fade };
  return landing <= air.stretchSeconds ? { lasts: landing, push, twist, arrives: bounceOffTurf } : { lasts: air.stretchSeconds, push, twist };
}

// Drag holds it back, the more so once it is slow; the spin pushes it to the side its front turns to.
function airPush({ x, y, up }, spin) {
  const speed = sqrt(x * x + y * y + up * up);
  if (!speed) return { x: 0, y: 0, up: -gravity };
  const sideX = spin.y * up - spin.up * y, sideY = spin.up * x - spin.x * up, sideUp = spin.x * y - spin.y * x, turning = sqrt(sideX * sideX + sideY * sideY + sideUp * sideUp);
  const drag = -AIR_SHARE * dragShare(speed) * speed, lift = turning ? AIR_SHARE * speed ** 2 * liftShare(radius * turning / speed ** 2) / turning : 0;
  return { x: drag * x + lift * sideX, y: drag * y + lift * sideY, up: drag * up + lift * sideUp - gravity };
}

const dragShare = speed => air.drag.fast + (air.drag.slow - air.drag.fast) / (1 + exp((speed - air.drag.crisisSpeed) / air.drag.crisisWidth));
const liftShare = spinRatio => air.lift.most * (1 - exp(-spinRatio / air.lift.spinScale));

// How long it takes to come down to a height at this push; not a number when it never is so high.
export function secondsDownTo({ motion: { height, verticalVelocity }, push }, level) {
  const root = sqrt(verticalVelocity ** 2 - 2 * push.up * (height - level));
  if (push.up < 0) return (verticalVelocity + root) / -push.up;
  return verticalVelocity < 0 ? 2 * (height - level) / (root - verticalVelocity) : Infinity;
}

function bounceOffTurf({ position, velocity, verticalVelocity, spin }) {
  const bounced = bounceOff({ velocity: { ...velocity, up: verticalVelocity }, spin }, { normal: UPWARDS, restitution: turf.restitution, friction: turf.friction });
  if (!bounced) return { position, velocity, height: 0, verticalVelocity: 0, spin };
  const { velocity: { x, y, up } } = bounced;
  return { position, velocity: { x, y }, height: 0, verticalVelocity: up < turf.settlesBelow ? 0 : up, spin: bounced.spin };
}

/* On the grass: as long as its underside slips the turf brakes it and turns it, from then on it rolls. */
function ground({ velocity, spin }) {
  const slip = { x: velocity.x - spin.y * radius, y: velocity.y + spin.x * radius }, slipping = hypot(slip.x, slip.y);
  return slipping > LEAST_SLIP ? sliding(slip, slipping) : rolling(velocity);
}

function sliding(slip, slipping) {
  const brake = turf.slidingFriction * gravity / slipping, push = { x: -slip.x * brake, y: -slip.y * brake, up: 0 }, turn = slipCoupling / radius;
  return { lasts: slipping / SLIP_FADES, push, twist: { x: turn * push.y, y: -turn * push.x, up: turf.swivelDeceleration }, arrives: startRolling };
}

const startRolling = motion => ({ ...motion, spin: { ...rollingSpin(motion.velocity), up: motion.spin.up } });

function rolling(velocity) {
  const speed = hypot(velocity.x, velocity.y);
  if (!speed) return { lasts: Infinity, push: NOTHING, twist: { x: 0, y: 0, up: turf.swivelDeceleration } };
  const brake = rollingDeceleration / speed, push = { x: -velocity.x * brake, y: -velocity.y * brake, up: 0 };
  return { lasts: secondsToStop(speed), push, twist: { ...rollingSpin(push), up: turf.swivelDeceleration }, arrives: lieStill };
}

const lieStill = motion => ({ ...motion, velocity: { x: 0, y: 0 }, spin: { x: 0, y: 0, up: motion.spin.up } });

const NOTHING = Object.freeze({ x: 0, y: 0, up: 0 });
export const isFlying = ({ motion }) => motion.height > 0 || motion.verticalVelocity > 0;
