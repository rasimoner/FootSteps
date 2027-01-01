import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { foreheadHeight, secondsUpTo } from './leap-body.js';
import { predictSimulationBall } from './ball-physics.js';

const { leap: settings } = AERIAL, { clock: { stepSeconds }, ball: { gravity } } = MATCH_SIM_DATA;

/* A leap is known from the moment he bends his knees for it: when he leaves the ground, when he is as high as he gets, when he means to have his head
   to the ball, where that is, and when he is down again. It lies with the rest of what his body is busy with, so that a saved match goes on with it.
   An acrobatic strike is a leap of another `kind`, that is off the ground for as long as it takes. */
export function beginLeap(player, { kind, ...leap }) {
  player.duel.leap = kind ? { kind, ...leap, apexAt: leap.contactAt, lift: 0, runs: false } : upToHead(player, leap);
}

function upToHead(player, { contactAt, place, height, face, mistimed = 0, runs = false }) {
  const lift = Math.max(0, height - foreheadHeight(player)), up = lift > settings.leastMetres ? secondsUpTo(lift) : 0, apexAt = contactAt + mistimed;
  return { takeoffAt: apexAt - up, apexAt, landsAt: apexAt + up, contactAt, lift: up ? lift : 0, height, place: { ...place }, face: { ...face }, runs };
}

export const isLeaping = ({ duel }) => !!duel?.leap;

// How long before he meets the ball he has to make up his mind.
export const leapLeadSeconds = lift => settings.crouchSeconds + secondsUpTo(Math.max(0, lift));

export function liftAt({ apexAt, lift }, time) {
  return Math.max(0, lift - gravity / 2 * (time - apexAt) ** 2);
}

export const headHeightAt = (player, time) => foreheadHeight(player) + (isLeaping(player) ? liftAt(player.duel.leap, time) : 0);

/* What he does in the step that begins at `time`: before he takes off he corrects his steps so that he comes down on the ball, in the air nothing changes
   his way any more, and once he has landed he catches himself. `stand` is where he wants to be by then. Says whether he is still busy with it. */
export function followLeap(player, time, stand = standOf(player.duel.leap)) {
  const { leap } = player.duel;
  if (time >= leap.landsAt + settings.landingSeconds) { delete player.duel.leap; return false; }
  if (time < leap.takeoffAt) player.velocity = stepsTo(player, stand, leap.contactAt - time);
  else if (time >= leap.landsAt) player.velocity = { x: player.velocity.x * settings.landingKeeps, y: player.velocity.y * settings.landingKeeps };
  Object.assign(player, { motionMode: 'leap', facingTarget: { ...leap.face }, target: { ...player.position }, gait: 'run' });
  return true;
}

// How he goes on from here to be there in so many seconds, as far as his legs can still change it in this step.
export function stepsTo({ position, velocity }, stand, secondsLeft) {
  const seconds = Math.max(stepSeconds, secondsLeft), wanted = noFaster({ x: (stand.x - position.x) / seconds, y: (stand.y - position.y) / seconds }, settings.fastest), change = noFaster({ x: wanted.x - velocity.x, y: wanted.y - velocity.y }, settings.pushOff * stepSeconds);
  return { x: velocity.x + change.x, y: velocity.y + change.y };
}

export const standOf = ({ place, face, standsOffMetres }) => standBefore(place, face, standsOffMetres);

// The ball meets his forehead a little ahead of where he stands.
export function standBefore(place, face, metres = settings.standsOffMetres) {
  const away = pointDistance(place, face) || 1, share = metres / away;
  return { x: place.x - (face.x - place.x) * share, y: place.y - (face.y - place.y) * share };
}

function noFaster({ x, y }, most) {
  const share = Math.min(1, most / (Math.hypot(x, y) || 1));
  return { x: x * share, y: y * share };
}

// The clock adds up tenths, so a moment on the edge between two steps can lie a hair outside both of them.
const HAIR = 1e-6;

/* The share of this step after which his forehead is at the ball, null when it is not in this step or the ball is not where he has gone up for it. */
export function leapContactFraction(player, previous, { before, startTime, seconds = stepSeconds }) {
  const { leap } = player.duel, share = (leap.contactAt - startTime) / seconds, fraction = clampSimValue(share, 0, 1);
  if (leap.isLost || Math.abs(share - fraction) > HAIR) return null;
  const { position, height } = predictSimulationBall(before, fraction * seconds), head = leap.kind ? leap.height : headHeightAt(player, leap.contactAt);
  const place = { x: previous.x + (player.position.x - previous.x) * fraction, y: previous.y + (player.position.y - previous.y) * fraction };
  return shareOfReach(player, place, position) <= 1 && isAsHighAs(head, height) ? fraction : null;
}

export const isAsHighAs = (head, height) => height <= head + settings.overHeadMetres && height >= head - settings.underHeadMetres;

/* How much of his reach a ball takes that is there when he is at `place`: more than 1 and he does not get to it. He bends forward to one that is ahead of
   him, a little to the side and hardly at all backwards. */
export function shareOfReach({ heading, duel: { leap } }, place, ball) {
  if (leap.kind) return pointDistance(place, ball) / (settings.headReachMetres.ahead + Math.abs(leap.standsOffMetres));
  const x = ball.x - place.x, y = ball.y - place.y, ahead = x * Math.cos(heading) + y * Math.sin(heading), aside = y * Math.cos(heading) - x * Math.sin(heading);
  const { ahead: far, behind, aside: wide } = settings.headReachMetres;
  return Math.hypot(ahead / (ahead > 0 ? far : behind), aside / wide);
}
