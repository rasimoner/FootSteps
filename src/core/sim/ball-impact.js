import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';

const { radius } = MATCH_SIM_DATA.ball, { slipCoupling } = BALL_DATA, { hypot, min } = Math;
/* A hollow ball that is gripped gives up this much of its slip and turns with it from then on; the rest goes into its spin. */
const GRIP_SHARE = 1 / (1 + slipCoupling), STILL = Object.freeze({ x: 0, y: 0, up: 0 });

const dot = (a, b) => a.x * b.x + a.y * b.y + a.up * b.up;
const cross = (a, b) => ({ x: a.y * b.up - a.up * b.y, y: a.up * b.x - a.x * b.up, up: a.x * b.y - a.y * b.x });
const add = (a, b, share = 1) => ({ x: a.x + b.x * share, y: a.y + b.y * share, up: a.up + b.up * share });

/* What a surface does to a ball that runs into it, turf, post and body alike: it throws the ball back with a part of its pace and grips
   it, so that pace becomes spin and spin becomes pace. `normal` points from the surface to the ball; `moving` is how fast the surface goes
   itself. Returns null when the ball is on its way off already. */
export function bounceOff({ velocity, spin }, { normal, restitution, friction, moving = STILL }) {
  const approach = add(velocity, moving, -1), inwards = -dot(approach, normal);
  if (inwards <= 0) return null;
  const thrown = (1 + restitution) * inwards, grip = gripOn({ velocity: approach, spin }, normal, friction * thrown);
  return { velocity: add(add(velocity, normal, thrown), grip.push), spin: grip.spin };
}

// The surface drags at the side it touches until that side no longer slips, or as hard as it can.
function gripOn({ velocity, spin }, normal, strongest) {
  const arm = { x: -radius * normal.x, y: -radius * normal.y, up: -radius * normal.up }, touching = add(velocity, cross(spin, arm));
  const slip = add(touching, normal, -dot(touching, normal)), slipping = hypot(slip.x, slip.y, slip.up);
  if (!slipping) return { push: STILL, spin };
  const share = min(strongest / slipping, GRIP_SHARE), push = { x: -slip.x * share, y: -slip.y * share, up: -slip.up * share };
  return { push, spin: add(spin, cross(arm, push), slipCoupling / radius ** 2) };
}

const velocityOf = ({ velocity, verticalVelocity }) => ({ x: velocity.x, y: velocity.y, up: verticalVelocity });

// The same for the ball of the match: it is where it was, and on another way.
export function thrownBack(ball, surface) {
  const bounced = bounceOff({ velocity: velocityOf(ball), spin: ball.spin }, surface);
  return bounced ? { ...ball, velocity: { x: bounced.velocity.x, y: bounced.velocity.y }, verticalVelocity: bounced.velocity.up, spin: bounced.spin } : { ...ball };
}

/* A hand, a head or a foot that sends the ball another way pushes at one side of it, and drags at that side as any surface does: the way is
   the one it chooses, the spin follows from the push. */
export function knocked(ball, { velocity, verticalVelocity }) {
  const push = add(velocityOf({ velocity, verticalVelocity }), velocityOf(ball), -1), strength = hypot(push.x, push.y, push.up);
  if (!strength) return { ...ball };
  const normal = { x: push.x / strength, y: push.y / strength, up: push.up / strength }, { spin } = gripOn({ velocity: velocityOf(ball), spin: ball.spin }, normal, BALL_DATA.body.friction * strength);
  return { ...ball, velocity: { ...velocity }, verticalVelocity, spin };
}
