import AERIAL from '../../data/aerial-play.json';
import { simulationBallDescentSeconds, predictSimulationBall } from './ball-physics.js';
import { pointDistance } from './geometry.js';
import { highestHead } from './leap-body.js';
import { simulationPlayerArrival } from './player-arrival.js';

const { meeting: settings, leap: { fullRunSpeed } } = AERIAL;

/* How long a ball is still to be headed: until it has come down to the lowest a head goes for it. Null for one that is not in the air, or will not be
   for long enough to go up for. */
export function secondsToHead(ball) {
  const seconds = simulationBallDescentSeconds(ball, settings.lowestMetres);
  return seconds <= settings.horizonSeconds ? seconds : null;
}

/* The first moment on its way down at which a man can have his head to the ball, as high as he gets with a leap: when, where and how high it is then.
   Null when he comes too late for that and has to take it lower. */
export function headMeeting(player, ball, latest = secondsToHead(ball)) {
  if (latest == null || isTooFar(player, predictSimulationBall(ball, latest).position, latest)) return null;
  const highest = highestHead(player, fullRunSpeed), begins = simulationBallDescentSeconds(ball, highest), first = begins <= latest ? begins : 0;
  for (let seconds = first; seconds <= latest; seconds += settings.lookSeconds) {
    const { position, height, velocity } = predictSimulationBall(ball, seconds);
    if (height >= settings.lowestMetres && height <= highest && isThereBy(player, position, seconds)) return { seconds, position, height, velocity };
  }
  return null;
}

const isTooFar = ({ position, limits }, place, seconds) => pointDistance(position, place) > limits.maxSpeed * seconds + settings.nearMetres * 2;

// He has his eyes on the ball already, so it takes him no time to see where it goes.
const isThereBy = (player, place, seconds) => simulationPlayerArrival(player, place, settings.nearMetres) - player.limits.reactionSeconds <= seconds;

/* The same for a man who goes his own way, as the one with the stick on him does: the first moment at which the ball comes to where he will be by then. */
export function meetingOnHisWay({ position, velocity, ...player }, ball, latest = secondsToHead(ball)) {
  if (latest == null) return null;
  const highest = highestHead(player, Math.hypot(velocity.x, velocity.y)), begins = simulationBallDescentSeconds(ball, highest);
  for (let seconds = begins <= latest ? begins : 0; seconds <= latest; seconds += settings.lookSeconds) {
    const coming = predictSimulationBall(ball, seconds), there = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
    if (coming.height >= settings.lowestMetres && coming.height <= highest && pointDistance(there, coming.position) <= settings.besideMetres) return { seconds, position: coming.position, height: coming.height, velocity: coming.velocity };
  }
  return null;
}
