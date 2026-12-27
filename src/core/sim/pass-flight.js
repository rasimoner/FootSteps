import MATCH_SIM_DATA from '../../data/match-sim.json';
import { launchToArriveIn, paceToRunOut, struck } from './ball-launch.js';
import { strikeContactOn } from './strike-contact.js';
import { metresUntilStop } from './ball-rolling.js';

const settings = MATCH_SIM_DATA.passing;

/* How a pass leaves the foot: a lob comes down at the target after a time that suits the distance, a ball along the grass is struck as hard
   as the distance asks for. A stronger press, the `powerFactor`, has a lob there sooner and lower. `contact` is where the boot meets the ball. */
export function simulationPassFlight(start, target, { lofted = false, startHeight = 0, arrivalHeight = 0, powerFactor = 1, contact = strikeContactOn(lofted ? 'loft' : 'pass') } = {}) {
  const from = { position: start, height: startHeight }, distance = Math.hypot(target.x - start.x, target.y - start.y);
  if (!distance) return struck(from, { velocity: { x: 0, y: 0 }, verticalVelocity: 0 }, contact);
  if (lofted) return launchToArriveIn(from, { position: target, height: arrivalHeight }, { seconds: (settings.lobMinimumSeconds + distance * settings.lobSecondsPerMetre) / powerFactor, contact });
  const pace = paceAlongGround(Math.min(settings.maximumSpeed, settings.minimumSpeed + distance * settings.distanceSpeedFactor), contact) * powerFactor / distance;
  return struck(from, { velocity: { x: (target.x - start.x) * pace, y: (target.y - start.y) * pace }, verticalVelocity: 0 }, contact);
}

/* A struck ball slides before it rolls. To get as far as one that rolls from the start at `rollingPace` it has to be struck harder. */
const paceAlongGround = (rollingPace, contact) => paceToRunOut(metresUntilStop(rollingPace), contact);
