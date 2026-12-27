import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';
import { flownFor } from './ball-path.js';
import { predictSimulationBall } from './ball-physics.js';
import { struckSpin } from './ball-spin.js';

const { hypot, sqrt } = Math, { gravity } = MATCH_SIM_DATA.ball, settings = BALL_DATA.launch, UNTIL_IT_LIES_SECONDS = 60;

/* How a ball has to leave the foot to come by where it is meant to, once the air has held it back and its spin has bent its way. The first
   guess knows of neither; every further one makes up for what the last has missed the target by. `contact` is where the boot meets the
   ball (see `struckSpin`). A `start` and a `target` are a position and a height. */
export function launchToArriveIn(start, target, { seconds, contact }) {
  const launch = straightLaunch(start, target, seconds);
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

/* How fast a ball has to leave the foot along the grass to lie still after so many metres. What it loses while it slides before it rolls
   grows as the rest of its way does, with the square of its pace. */
export function paceToRunOut(metres, contact) {
  const slowBall = struck({ position: { x: 0, y: 0 }, height: 0 }, { velocity: { x: 1, y: 0 }, verticalVelocity: 0 }, { above: contact.above });
  return sqrt(metres / predictSimulationBall(slowBall, UNTIL_IT_LIES_SECONDS).position.x);
}
