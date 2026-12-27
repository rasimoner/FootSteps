import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';
import { flownFor } from './ball-path.js';
import { launchToArriveIn } from './ball-launch.js';

/* Every team-mate is looked at for a lob, again and again. Lobs of the same length fly alike whichever way they go, so those of round
   lengths are worked out once, launch and way, and one in between is taken from the two next to it: a few centimetres off, never more. */
const { lobMinimumSeconds, lobSecondsPerMetre } = MATCH_SIM_DATA.passing, { reachableHeight } = MATCH_SIM_DATA.ball;
const { gridMetres, gridContactMetres, samples } = BALL_DATA.launch.knownLobs, known = new Map();

export const lobSeconds = distance => lobMinimumSeconds + distance * lobSecondsPerMetre;

// The boot decides how a ball curls: between the round spots on it the known launch is a first guess, on them it is the answer.
export const nearestKnownContact = ({ right = 0, above }) => ({ right: Math.round(right / gridContactMetres) * gridContactMetres, above });

export function knownLaunch(line, kind) {
  const { near, far, share } = neighbours(line.distance, kind), { along, aside, height } = between(near.launch, far.launch, share);
  return { velocity: { x: line.cosine * along - line.sine * aside, y: line.sine * along + line.cosine * aside }, verticalVelocity: height };
}

/* Such a lob on its way: how long it takes, from when until when it is over everybody's head, and where it is after a while. */
export function knownWay(line, kind) {
  const { near, far, share } = neighbours(line.distance, kind), ballSeconds = lobSeconds(line.distance), pieceSeconds = ballSeconds / samples;
  return { ballSeconds, highFrom: Math.max(near.rises, far.rises) * pieceSeconds, highUntil: Math.min(near.falls, far.falls) * pieceSeconds, placeAfter(seconds) {
    const { along, aside, height } = between(partOfWay(near, seconds / pieceSeconds), partOfWay(far, seconds / pieceSeconds), share);
    return { x: line.start.x + line.cosine * along - line.sine * aside, y: line.start.y + line.sine * along + line.cosine * aside, height };
  } };
}

function partOfWay({ way }, pieces) {
  const piece = Math.min(Math.floor(pieces), samples - 1);
  return between(way[piece], way[piece + 1], pieces - piece);
}

export function lineBetween(start, target) {
  const x = target.x - start.x, y = target.y - start.y, distance = Math.sqrt(x * x + y * y);
  return { start, distance, cosine: x / (distance || 1), sine: y / (distance || 1) };
}

function neighbours(distance, kind) {
  const step = Math.floor(distance / gridMetres), lobs = lobsOf(kind);
  for (const steps of [step, step + 1]) lobs[steps] ??= workedOut(steps * gridMetres, kind);
  return { near: lobs[step], far: lobs[step + 1], share: distance / gridMetres - step };
}

// By their length in steps.
const lobsOf = ({ arrivalHeight, contact: { right, above } }) => keptIn(keptIn(keptIn(known, arrivalHeight, newMap), right, newMap), above, newList);

function keptIn(map, key, make) {
  if (!map.has(key)) map.set(key, make());
  return map.get(key);
}

const newMap = () => new Map(), newList = () => [];

function workedOut(metres, { arrivalHeight, contact }) {
  const seconds = lobSeconds(metres), flight = launchToArriveIn({ position: { x: 0, y: 0 }, height: 0 }, { position: { x: metres, y: 0 }, height: arrivalHeight }, { seconds, contact });
  const way = wayInPieces(flight, seconds / samples);
  const isHigh = ({ height }) => height > reachableHeight, last = way.findLastIndex(isHigh);
  return { launch: { along: flight.velocity.x, aside: flight.velocity.y, height: flight.verticalVelocity }, way, rises: last < 0 ? samples : way.findIndex(isHigh), falls: last < 0 ? 0 : last };
}

function wayInPieces(flight, pieceSeconds) {
  const motions = [flight];
  while (motions.length <= samples) motions.push(flownFor(motions.at(-1), pieceSeconds));
  return motions.map(({ position, height }) => ({ along: position.x, aside: position.y, height }));
}

const between = (near, far, share) => ({ along: near.along + (far.along - near.along) * share, aside: near.aside + (far.aside - near.aside) * share, height: near.height + (far.height - near.height) * share });
