import MATCH_SIM_DATA from '../../../data/match-sim.json';
import BALL_DATA from '../../../data/ball-physics.json';
import NET_VIEW from '../../../data/goal-net-view.json';
import { ballOnWay } from '../../sim/ball-walls.js';
import { wayIntoNet } from '../../sim/goal-net.js';

const { give, grass, air } = NET_VIEW, { radius } = MATCH_SIM_DATA.ball, { goalWidth, goalHeight, length } = MATCH_SIM_DATA.pitch, { depthMetres, backHeightMetres } = BALL_DATA.net;
const DROP = goalHeight - backHeightMetres, ROOF_LENGTH = Math.hypot(depthMetres, DROP);

/* The ball in the net as it is drawn, in the axes of the match. The match stops it dead where the net hangs; here the net gives: it is
   pushed out as far as the ball's pace takes it, slows it down meanwhile and lets it drop inside. `entering` is how it comes over the
   line. Until it touches the net it goes the very way the match has it go. */
export function catchInNet(entering) {
  const way = wayIntoNet(entering);
  if (!way.struck) return { struck: null, at: seconds => ({ ...ballOnWay(way, seconds), push: NO_PUSH }) };
  const begins = Math.max(0, way.struck.seconds - give.closesInSeconds), moments = [momentOf(ballOnWay(way, begins))], panels = panelsOf(Math.sign(entering.position.x));
  while (moments.length * give.stepSeconds < give.watchedSeconds) moments.push(nextMoment(moments.at(-1), panels));
  const first = moments.findIndex(({ push }) => push !== NO_PUSH), touched = moments[first];
  return { struck: { seconds: begins + first * give.stepSeconds, position: touched.position, height: touched.height, pace: paceOf(moments[Math.max(0, first - 1)]) },
    at: seconds => seconds < begins ? { ...ballOnWay(way, seconds), push: NO_PUSH } : between(moments, (seconds - begins) / give.stepSeconds) };
}

const NO_PUSH = Object.freeze({ x: 0, y: 0, up: 0 }), paceOf = ({ velocity, verticalVelocity }) => Math.hypot(velocity.x, velocity.y, verticalVelocity);

const momentOf = ({ position, height, velocity, verticalVelocity, spin }) => ({ position, height, velocity, verticalVelocity, spin, push: NO_PUSH });

// The back of the net, its sides and its sloping roof: which way each faces outwards, and how far beyond it the front of a ball is.
function panelsOf(end) {
  const roof = { x: end * DROP / ROOF_LENGTH, y: 0, up: depthMetres / ROOF_LENGTH };
  return [
    { out: { x: end, y: 0, up: 0 }, beyond: ({ position }) => position.x * end + radius - length / 2 - depthMetres },
    { out: { x: 0, y: 1, up: 0 }, beyond: ({ position }) => position.y + radius - goalWidth / 2 },
    { out: { x: 0, y: -1, up: 0 }, beyond: ({ position }) => -position.y + radius - goalWidth / 2 },
    { out: roof, beyond: ({ position, height }) => (position.x * end - length / 2) * roof.x * end + (height + radius - goalHeight) * roof.up + radius },
  ];
}

function nextMoment(moment, panels) {
  const pushes = panels.map(panel => pushBy(panel, moment)).filter(Boolean), isHeld = pushes.length > 0, seconds = give.stepSeconds;
  const sum = axis => pushes.reduce((total, { out, force }) => total - out[axis] * force, 0), slide = isHeld ? Math.exp(-give.slide * seconds) : 1;
  const velocity = { x: (moment.velocity.x + sum('x') * seconds) * slide, y: (moment.velocity.y + sum('y') * seconds) * slide };
  const fallen = onGrass({ velocity, verticalVelocity: (moment.verticalVelocity + (sum('up') - air.gravity) * seconds) * slide, height: moment.height });
  return { ...fallen, position: { x: moment.position.x + fallen.velocity.x * seconds, y: moment.position.y + fallen.velocity.y * seconds }, spin: spinOf(moment.spin, fallen), push: isHeld ? pushedOut(pushes) : NO_PUSH };
}

// Like a spring that swallows the blow: it only ever pushes, and comes back slowly, so that the ball drops in it and is not thrown out.
function pushBy({ out, beyond }, moment) {
  const metres = Math.min(give.farthestMetres, beyond(moment));
  if (metres <= 0) return null;
  const outwards = moment.velocity.x * out.x + moment.velocity.y * out.y + moment.verticalVelocity * out.up;
  return { out, metres, force: Math.max(0, give.stiffness * metres + (outwards > 0 ? give.damping : give.returnDamping) * outwards) };
}

const pushedOut = pushes => Object.fromEntries(['x', 'y', 'up'].map(axis => [axis, pushes.reduce((total, { out, metres }) => total + out[axis] * metres, 0)]));

function onGrass({ velocity, verticalVelocity, height }) {
  const fallen = height + verticalVelocity * give.stepSeconds;
  if (fallen > 0) return { velocity, verticalVelocity, height: fallen };
  const bounce = -verticalVelocity * grass.restitution, pace = Math.hypot(velocity.x, velocity.y), left = Math.max(0, pace - grass.rollingDeceleration * give.stepSeconds), share = left > grass.restsBelow ? left / pace : 0;
  return { velocity: { x: velocity.x * share, y: velocity.y * share }, verticalVelocity: bounce > air.gravity * give.stepSeconds ? bounce : 0, height: 0 };
}

// On the grass it rolls; in the air the net takes its spin off.
function spinOf(spin, { height, velocity }) {
  if (height === 0) return { x: -velocity.y / radius, y: velocity.x / radius, up: 0 };
  const share = Math.exp(-air.spinFadesPerSecond * give.stepSeconds);
  return { x: spin.x * share, y: spin.y * share, up: spin.up * share };
}

function between(moments, steps) {
  const last = moments.length - 1, index = Math.min(last - 1, Math.floor(steps)), share = Math.min(1, steps - index), from = moments[index], to = moments[index + 1];
  const mix = (left, right) => left + (right - left) * share, mixed = key => Object.fromEntries(Object.keys(from[key]).map(axis => [axis, mix(from[key][axis], to[key][axis])]));
  return { position: mixed('position'), height: mix(from.height, to.height), velocity: mixed('velocity'), verticalVelocity: mix(from.verticalVelocity, to.verticalVelocity), spin: mixed('spin'), push: mixed('push') };
}
