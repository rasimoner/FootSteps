import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, valueInTable } from './geometry.js';
import { agilityOf } from './unsteady.js';

// Bind once: hot steps also run in an isolated VM for deterministic acceptance tests.
const { max, min, abs, atan2, sin, cos, hypot, sqrt } = Math, settings = MATCH_SIM_DATA.sharpTurn;

/* A man with the ball who wants to go quite another way than he runs plants a foot. First he brakes, as hard as his agility
   and what is left of his strength let him, then the same foot pushes him off the new way. The faster he comes, the longer
   that takes. `turning` says he is in the middle of it already: he is until he no longer slides the old way and a plain run
   gains him as much speed. */
export function turnsSharply({ velocity, heading, powers }, { way, pace, turning }) {
  const forth = forthOf(velocity, way), goes = hypot(velocity.x, velocity.y) > settings.leastSpeed ? atan2(velocity.y, velocity.x) : heading;
  if (abs(wrap(way - goes)) > settings.sharpRadians) return true;
  return turning && (abs(asideOf(velocity, way)) > settings.slidesSpeed || forth < pace && pushOff(powers, forth) > powers.acceleration);
}

export function turnPowers(player) {
  const agility = agilityOf(player), { brake, push, turnRate } = settings;
  return { brake: brake.base + brake.agility * agility, push: push.base + push.agility * agility, turnRate: turnRate.base + turnRate.agility * agility, fullSpeed: player.limits.maxSpeed, acceleration: player.limits.acceleration };
}

/* One moment of it. Nobody pushes himself on harder the faster he already goes, and what a foot can hold on the grass goes
   into the braking and the new way together. His body comes round with that: it never looks the new way while he still
   slides the old one. It goes in short slices, so that the motor and the view, which takes smaller steps, get him to the
   same place. */
export function turnStep(moment, wanted, seconds) {
  const slices = Math.ceil(seconds / settings.sliceSeconds);
  return Array.from({ length: slices }).reduce(last => turnSlice(last, wanted, seconds / slices), moment);
}

function turnSlice({ velocity, heading }, { way, pace, powers }, seconds) {
  const next = velocityAfter(velocity, { way, pace, powers, ready: readiness({ velocity, heading }, way) }, seconds);
  return { velocity: next, heading: headingAfter(heading, { way, velocity: next, turnRate: powers.turnRate }, seconds) };
}

/* How much of his push he can use for that way, 0 to 1. A runner has a foot beside him to push himself off sideways with;
   whoever stands has to look there first, and nobody pushes himself off backwards. */
const readiness = ({ velocity, heading }, way) => clampSimValue(cos(way - heading) + hypot(velocity.x, velocity.y) / settings.runsSpeed, 0, 1);

// Once he is slow enough on the old way his boot has the ball going the new one, before he does so himself.
export const takesBallAlong = (velocity, way) => forthOf(velocity, way) > -settings.takesBallBelowSpeed;

function velocityAfter(velocity, { way, pace, powers, ready }, seconds) {
  const { brake } = powers, forth = forthOf(velocity, way), aside = asideOf(velocity, way);
  const pushes = max(ready * max(pushOff(powers, max(0, forth)), powers.acceleration), brake * max(0, -forth) / max(hypot(forth, aside), Number.EPSILON)), holds = sqrt(max(0, brake ** 2 - pushes ** 2)) * seconds;
  const going = forth > pace ? max(pace, forth - brake * seconds) : min(pace, forth + pushes * seconds), slides = aside - clampSimValue(aside, -holds, holds);
  return { x: cos(way) * going - sin(way) * slides, y: sin(way) * going + cos(way) * slides };
}

function headingAfter(heading, { way, velocity, turnRate }, seconds) {
  const travel = atan2(velocity.y, velocity.x), most = max(valueInTable(settings.turnedAway, hypot(velocity.x, velocity.y)), abs(wrap(heading - travel)));
  const turned = heading + clampSimValue(wrap(way - heading), -turnRate * seconds, turnRate * seconds);
  return wrap(travel + clampSimValue(wrap(turned - travel), -most, most));
}

const pushOff = ({ push, fullSpeed }, forth) => push * max(0, 1 - forth / fullSpeed);

const forthOf = ({ x, y }, way) => x * cos(way) + y * sin(way);

const asideOf = ({ x, y }, way) => y * cos(way) - x * sin(way);

const wrap = angle => atan2(sin(angle), cos(angle));
