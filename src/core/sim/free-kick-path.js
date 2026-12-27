import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { launchToArriveIn } from './ball-launch.js';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { bentContact } from './shot-contact.js';

const settings = SANTRA_DATA.careerFreeKick, { guide } = settings;
const numeric = value => Number.isFinite(value) ? value : 0;

export const freeKickAimMetres = aim => clampSimValue(numeric(aim), -settings.wideAimMetres, settings.wideAimMetres);

// How far the player bends it, from -1, all the way to the left, to 1.
export const freeKickBend = curve => clampSimValue(numeric(curve), -1, 1);

/* The way over the ground of a free kick that is aimed and bent like this, as so many points from the ball to the goal line. */
export function freeKickWay(spot, { direction, aim, curve }, pieces) {
  const goalX = direction * MATCH_SIM_DATA.pitch.length / 2, target = { position: { x: goalX, y: direction * aim }, height: guide.heightMetres };
  const flight = launchToArriveIn({ position: spot, height: 0 }, target, { seconds: pointDistance(spot, target.position) / guide.metresPerSecond, contact: bentContact(freeKickBend(curve)) });
  const seconds = simulationBallSecondsToLine(flight, goalX);
  return Array.from({ length: pieces + 1 }, (_, index) => predictSimulationBall(flight, seconds * index / pieces).position);
}
