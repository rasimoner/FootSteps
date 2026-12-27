import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';
import { flownFor } from './ball-path.js';
import { struckSpin } from './ball-spin.js';

const { hypot } = Math, { gravity } = MATCH_SIM_DATA.ball, settings = BALL_DATA.launch;

/* How a ball has to leave the foot to come by where it is meant to, once the air has held it back and its spin has bent its way. The first
   guess knows of neither, unless the caller has a better one; every further one makes up for what the last has missed the target by.
   `contact` is where the boot meets the ball (see `struckSpin`). A `start` and a `target` are a position and a height. */
export function launchToArriveIn(start, target, { seconds, contact, guess: launch = straightLaunch(start, target, seconds) }) {
  for (let guess = 0; guess < settings.guesses; guess++) {
    const miss = missOf(flownFor(struck(start, launch, contact), seconds), target);
    if (hypot(miss.x, miss.y, miss.up) < settings.closeEnoughMetres) break;
    correct(launch, miss, seconds);
  }
  return struck(start, launch, contact);
}

function straightLaunch(start, target, seconds) {
  return { velocity: { x: (target.position.x - start.position.x) / seconds, y: (target.position.y - start.position.y) / seconds },
    verticalVelocity: (target.height - start.height) / seconds + gravity * seconds / 2 };
}

export function struck({ position, height }, { velocity, verticalVelocity }, contact) {
  return { position: { ...position }, velocity: { ...velocity }, height, verticalVelocity, spin: struckSpin({ velocity, verticalVelocity }, contact) };
}

const missOf = ({ position, height }, target) => ({ x: target.position.x - position.x, y: target.position.y - position.y, up: target.height - height });

function correct(launch, miss, seconds) {
  const share = settings.correction / seconds;
  launch.velocity.x += miss.x * share;
  launch.velocity.y += miss.y * share;
  launch.verticalVelocity += miss.up * share;
}
