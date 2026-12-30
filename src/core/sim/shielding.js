import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';

const { atan2, sin, cos, sign, abs, max, hypot, PI } = Math;
const settings = BODY_DATA.shield, STEP = MATCH_SIM_DATA.clock.stepSeconds;

export const angleBetween = (from, to) => atan2(sin(to - from), cos(to - from));
export const bearing = (from, to) => atan2(to.y - from.y, to.x - from.x);

// A man on the run has the ball in front of him until he has braked: only then can he roll it round himself.
export const standsShielding = ({ motionMode, velocity }) => motionMode === 'shield' && hypot(velocity.x, velocity.y) <= settings.standsBelowSpeed;

/* Whoever shields the ball stands side-on: his back to the opponents, the ball at the foot farther from them. When they go
   round him he goes round with them in small steps. Of the two ways to stand like that he takes the one that has the team-mate he looks for,
   the outlet, before him: from the other one he could only play him with his heel. */
export function turnToShield(simulation, owner, outlet) {
  owner.motionMode = 'shield';
  if (!standsShielding(owner)) return;
  const ballBearing = bearing(owner.position, simulation.ball.position), side = outlet ? openSide(owner, ballBearing, outlet) : ballSide(owner, ballBearing);
  const turn = angleBetween(owner.heading, ballBearing - side * settings.sideOnRadians), most = settings.bodyRadiansPerSecond * STEP;
  owner.heading = angleBetween(0, owner.heading + clampSimValue(turn, -most, most));
}

const ballSide = ({ heading }, ballBearing) => sign(angleBetween(heading, ballBearing)) || 1;

// He changes feet only for a team-mate who is behind him as he stands.
function openSide(owner, ballBearing, outlet) {
  const side = ballSide(owner, ballBearing), away = stands => abs(angleBetween(ballBearing - stands * settings.sideOnRadians, bearing(owner.position, outlet)));
  return away(side) > settings.behindHimRadians && away(-side) < away(side) ? -side : side;
}

// Whoever has been shielding it is on his toes: he turns out of it twice as quickly as a man who runs with the ball.
export const hasShielded = ({ defending: { standing } }, { id }) => standing?.playerId === id && standing.turn != null;

/* Where the ball he shields is after this step: it is rolled round him, away from those who want it. He cannot turn the
   other way at once, so whoever changes sides gains on him. */
export function shieldedBallSpot(simulation, owner) {
  const { position } = simulation.ball, stand = simulation.defending.standing ?? {}, from = bearing(owner.position, position), distance = pointDistance(owner.position, position);
  const around = opponentsAround(simulation, owner), rate = turnRate(simulation, owner, around), wanted = clampSimValue(angleBetween(from, safestBearing(owner, around, from)) / STEP, -rate, rate);
  stand.turn = clampSimValue(wanted, (stand.turn ?? 0) - settings.turnGain * STEP, (stand.turn ?? 0) + settings.turnGain * STEP);
  const at = from + stand.turn * STEP, metres = clampSimValue(settings.ballMetres, distance - settings.rollSpeed * STEP, distance + settings.rollSpeed * STEP);
  return { x: owner.position.x + cos(at) * metres, y: owner.position.y + sin(at) * metres };
}

/* He has the ball away from a foot that comes for it quickly, and turns with those who press him as fast as his strength
   and his feet allow; the longer they keep him turning, the later he is. */
function turnRate({ defending, tick }, owner, around) {
  if (!around.some(player => pointDistance(player.position, owner.position) <= settings.pressedMetres)) return settings.freeRadiansPerSecond;
  if (defending.standing) defending.standing.pressedSinceTick ??= tick;
  const skill = (effectiveCareerSkill(owner, 'strength') + effectiveCareerSkill(owner, 'dribbling')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  if (around.some(({ duel }) => duel.tackle?.victimId === owner.id)) return settings.pullRadiansPerSecond * skill;
  const seconds = (tick - (defending.standing?.pressedSinceTick ?? tick)) * STEP;
  return settings.turnRadiansPerSecond * max(settings.tiredShare, 1 - seconds / (settings.tiresSeconds + settings.tiresSkillSeconds * skill));
}

/* The middle of the widest gap between the opponents around him. Of two that are about as wide he keeps the one the ball
   is in. */
function safestBearing(owner, around, ballBearing) {
  if (!around.length) return ballBearing;
  const bearings = around.map(({ position }) => bearing(owner.position, position)).toSorted((left, right) => left - right);
  const gaps = bearings.map((start, index) => ({ start, width: index + 1 < bearings.length ? bearings[index + 1] - start : bearings[0] + 2 * PI - start }));
  const [widest] = gaps.map(({ start, width }) => ({ middle: start + width / 2, width: width - abs(angleBetween(ballBearing, start + width / 2)) * settings.keepsGapShare })).toSorted((left, right) => right.width - left.width);
  return widest.middle;
}

const opponentsAround = ({ teams }, owner) => teams.find(({ id }) => id !== owner.teamId).players
  .filter(player => simulationPlayerAvailable(player) && pointDistance(player.position, owner.position) <= settings.threatMetres);
