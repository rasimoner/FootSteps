import MATCH_SIM_DATA from '../../data/match-sim.json';
import { launchToArriveIn, struck } from './ball-launch.js';
import { paceToRunOut } from './ground-run.js';
import { knownLaunch, lineBetween, lobSeconds, nearestKnownContact } from './known-lobs.js';
import { strikeContactOn } from './strike-contact.js';
import { metresUntilStop } from './ball-rolling.js';

const settings = MATCH_SIM_DATA.passing;

/* How a pass leaves the foot: a lob comes down at the target after a time that suits the distance, a ball along the grass is struck as hard
   as the distance asks for. A stronger press, the `powerFactor`, has a lob there sooner and lower. `contact` is where the boot meets the ball. */
export function simulationPassFlight(start, target, { lofted = false, startHeight = 0, arrivalHeight = 0, powerFactor = 1, contact = strikeContactOn(lofted ? 'loft' : 'pass') } = {}) {
  const from = { position: start, height: startHeight }, distance = Math.hypot(target.x - start.x, target.y - start.y);
  if (!distance) return struck(from, { velocity: { x: 0, y: 0 }, verticalVelocity: 0 }, contact);
  if (lofted) return lob(from, { position: target, height: arrivalHeight }, { distance, powerFactor, contact });
  const pace = groundPassPace(distance, { powerFactor, contact }) / distance;
  return struck(from, { velocity: { x: (target.x - start.x) * pace, y: (target.y - start.y) * pace }, verticalVelocity: 0 }, contact);
}

// A usual one is known beforehand, or nearly so.
function lob(from, target, { distance, powerFactor, contact }) {
  const seconds = lobSeconds(distance) / powerFactor;
  if (powerFactor !== 1 || from.height) return launchToArriveIn(from, target, { seconds, contact });
  const near = nearestKnownContact(contact), guess = knownLaunch(lineBetween(from.position, target.position), { arrivalHeight: target.height, contact: near });
  return near.right === contact.right ? struck(from, guess, contact) : launchToArriveIn(from, target, { seconds, contact, guess });
}

/* A struck ball slides before it rolls. To get as far as one that rolls from the start it has to be struck harder. */
export function groundPassPace(distance, { powerFactor = 1, contact }) {
  const rollingPace = Math.min(settings.maximumSpeed, settings.minimumSpeed + distance * settings.distanceSpeedFactor);
  return paceToRunOut(metresUntilStop(rollingPace), contact) * powerFactor;
}
