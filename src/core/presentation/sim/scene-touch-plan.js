import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { paceToRest, rolled, slowed } from './scene-rolling-ball.js';
import { paceToRoll } from '../../sim/ball-rolling.js';
import { hasToCross, leftOf, stretchTo } from './scene-touch-reach.js';

const { carry: settings, touch: limits, reach } = DRIBBLE_VIEW, { lerp, clamp } = THREE.MathUtils;
const STYLES = ['low', 'heel', 'sole'], sideSign = { Left: 1, Right: -1 }, otherSide = { Left: 'Right', Right: 'Left' }, STAYS = new THREE.Vector3();

/* The next touch of a dribble: with which boot, when, where the ball is then and which way it is sent. A ball that
   will still lie well a step later is left to roll. */
export function planTouch(ball, path) {
  if (staysWell(ball, path)) return null;
  const moments = touchMoments(ball, path).filter(({ side }) => !isDrawnUp(path.actor, side) && !carriesHisPoke(path.actor, side));
  return easiestTouch(ball, path, moments.filter(({ side }) => side !== ball.lifted)) ?? easiestTouch(ball, path, moments.filter(moment => swingsRound(ball, moment)));
}

const easiestTouch = (ball, path, moments) => moments.map(moment => describeTouch(ball, path, moment)).filter(Boolean).reduce((best, touch) => !best || touch.cost < best.cost ? touch : best, null);

/* The boot that has just played it has to come down first. If no other gets to the ball he does not run past it all the same: this one
   plays it again as soon as it has swung all the way round. */
const swingsRound = (ball, { side, after }) => side === ball.lifted && (ball.touch?.side === side || after >= limits.swingsRoundSeconds);

// A leg that comes out of a strike is let down first.
const isDrawnUp = ({ sceneBoots }, side) => sceneBoots?.[side].y > limits.highestBoot;

// He stands on it until the boot that has won him the ball is back.
const carriesHisPoke = ({ scenePokePlant }, side) => side === scenePokePlant?.side && scenePokePlant.weight > 0;

// A touch that has been planned keeps its boot, the part of it he plays the ball with, and its moment, whatever he does in the meantime.
export const keepTouch = (ball, path, { side, style, after, half, stretched }) => describeTouch(ball, path, { side, after, half, stretched, cost: 0, styles: [style], slack: reach.begunSlack });

function staysWell(ball, path) {
  const stands = !path.setsOff && path.velocityAt(settings.lookAheadSeconds).length() < settings.slowSpeed, [, second] = path.steps;
  if (stands) return rests(ball, path);
  return liesWell(ball, path, path.runs && second ? second.after : settings.lookAheadSeconds);
}

/* At the end of a step comes easiest, unless he brakes and nobody can tell when that will be; a ball that gets away from
   him before that is played with a step of its own, and rather with the boot that is in the air than with the one he
   stands on. While he goes straight on, a ball that lies well at his next step waits for it: played sooner each time, it
   would creep away from him. */
function touchMoments(ball, path) {
  const { actor, steps, runs, brakes, steady } = path, half = runs && steps.length ? steps[0].half : limits.dragSeconds;
  const ends = runs && !brakes ? steps.filter(({ after }) => after >= limits.quickestSeconds).map(step => ({ ...step, cost: step.after - limits.stepBonus })) : [];
  if (steady && ends.length && liesWell(ball, path, ends[0].after)) return ends;
  const own = ['Left', 'Right'].flatMap(side => limits.stepSeconds.map(after => ({ side, half, after, hurried: true, cost: limits.hurryCost + unsteadyCost(actor, side) })));
  return [...ends, ...own];
}

// Rather with the boot that is in the air than with the one he stands on, and rather while he stands on the other.
const unsteadyCost = ({ scenePlants }, side) => (scenePlants[side] ? limits.standingCost : 0) + (scenePlants[otherSide[side]] ? 0 : limits.airborneCost);

export function liesWell(ball, path, after) {
  const off = rolled(ball, after).sub(spotAhead(path, after)), direction = path.wayAt(after);
  const ahead = off.dot(direction), [behind, before] = path.knocksOn ? settings.openAheadMetres : path.steady ? settings.steadyAheadMetres : settings.aheadMetres;
  return ahead > behind && ahead < before && Math.abs(off.dot(leftOf(direction))) < settings.acrossMetres;
}

// A man who stands leaves the ball alone if it comes to a stop beside him by itself.
function rests(ball, path) {
  if (path.velocityAt(0).length() >= limits.leastPush) return false;
  const off = rolled(ball, Infinity).sub(path.positionAt(0)).setY(0), distance = off.length();
  return path.guarded ? off.distanceTo(path.guarded) < settings.guardedMetres : distance > settings.restNear && distance < settings.restFar && off.dot(path.facing) > 0;
}

function describeTouch(ball, path, { side, after, half, cost, hurried, slack, stretched = path.setsOff, styles = STYLES }) {
  const met = rolled(ball, after), start = slowed(ball.velocity, after), close = limits.closeCost * ranUpon(path, { met, after, start });
  const touches = styles.map(style => {
    const { aimed, straight } = wantedVelocity({ met, path, after, half, side }), leaves = leavesBoot({ style, path, after }, { velocity: start, aimed }), sent = leaves.clone().sub(start), push = sent.clone().normalize();
    const stretch = sent.length() >= limits.leastPush && !hasToCross(path.actor.sceneBoots?.[side], { style, ball, push }) ? stretchTo(path, { style, side, after, met, push, stretched }, slack) : Infinity;
    return { side, style, after, half, hurried, stretched, met, push, stretch, cost: cost + close + limits.styleCost[style] + limits.stretchCost * stretch ** 2 + limits.astrayCost * leaves.distanceTo(straight) };
  });
  return touches.find(({ stretch }) => stretch < 1) ?? null;
}

/* How much nearer than it lies well for him he lets the ball come, when he runs straight on or it is played at him: soon he
   would run over it. */
function ranUpon(path, { met, after, start }) {
  const way = path.wayAt(after);
  return path.steady || start.dot(way) < -settings.slowSpeed ? Math.max(0, spotAhead(path, after).sub(met).dot(way)) : 0;
}

/* How the ball leaves the boot: so that it lies where he can play it again when he takes his next step but one, his next one
   while he turns or brakes, or a few steps later when he has the open pitch before him. For a man who stands it is played so softly that it
   comes to rest there: one that rolls on is a stride away when he sets off the other way. */
export const velocityAfter = ({ velocity, ...touch }) => leavesBoot(touch, { velocity, aimed: wantedVelocity(touch).aimed });

// A boot on the grass can send it on or aside; only a sole holds it back.
function leavesBoot({ style, path, after }, { velocity, aimed }) {
  const direction = path.wayAt(after), back = velocity.clone().sub(aimed).dot(direction);
  return style === 'low' && back > 0 && back < limits.rollsOut ? aimed.clone().addScaledVector(direction, back) : aimed;
}

function wantedVelocity({ met, path, after, half, side }) {
  const turns = path.wayAt(after).dot(path.wayAt(after + 2 * half)) < Math.cos(settings.straightRadians) || path.velocityAt(after + half).distanceTo(path.velocityAt(after)) > settings.steadySpeed;
  const seconds = turns ? Math.max(half, limits.turnSeconds) : (path.knocksOn ? settings.openSteps : settings.closeSteps) * half, straight = spotAhead(path, after + seconds, turns ? otherSide[side] : side).sub(met).setY(0);
  const way = roundThem({ straight, before: path.wayAt(after + seconds / 2) }, inTheWay(path, { met, side, after, seconds })), stands = !path.setsOff && path.velocityAt(after + seconds).length() < settings.slowSpeed;
  const covers = metres => metres.clone().setLength(metres.length() > 0 ? Math.min(paceToRoll(metres.length(), seconds), stands ? paceToRest(metres.length()) : Infinity) : 0);
  return { aimed: covers(way), straight: covers(straight) };
}

// Where the ball lies well for a man at that moment: ahead of him, a little to the side of the boot that plays it next.
export function spotAhead(path, after, side) {
  if (path.guarded) return path.positionAt(after).add(path.guarded);
  const direction = path.wayAt(after), ahead = (path.knocksOn ? settings.openLeadMetres : leadAt(path.velocityAt(after).length())) * sizeOf(path.actor);
  return path.positionAt(after).addScaledVector(direction, ahead).addScaledVector(leftOf(direction), side ? sideSign[side] * settings.sideMetres : 0);
}

function leadAt(speed) {
  const next = settings.leads.findIndex(([pace]) => pace >= speed);
  if (next < 1) return settings.leads.at(next)[1];
  const [from, low] = settings.leads[next - 1], [to, high] = settings.leads[next];
  return lerp(low, high, clamp((speed - from) / (to - from), 0, 1));
}

/* What the ball does not go through on its way: he himself, who `goes` on meanwhile, and the boot he stands on while he
   plays it with the other. All seen from the ball. */
function inTheWay(path, { met, side, after, seconds }) {
  const plant = path.actor.scenePlants?.[otherSide[side]], here = path.positionAt(after), himself = { spot: here.clone().sub(met).setY(0), goes: path.positionAt(after + seconds).sub(here), clear: settings.bodyMetres };
  if (!plant) return [himself];
  const toe = plant.target.clone().sub(met).setY(0), looks = new THREE.Vector3(Math.sin(plant.facing), 0, Math.cos(plant.facing));
  return [himself, ...settings.bootMetres.map(metres => ({ spot: toe.clone().addScaledVector(looks, metres), goes: STAYS, clear: settings.bootClearMetres }))];
}

/* The way past everything that is in the way, on the side that is the shorter one, or where he looks to meanwhile if both
   are as long and open to it; no further aside than he gets at it again. */
function roundThem({ straight, before }, obstacles) {
  const ahead = obstacles.map(obstacle => seenOn(straight, obstacle)).filter(({ passed, length }) => passed > 0 && passed < length);
  if (!ahead.some(({ aside, clear }) => Math.abs(aside) < clear)) return straight.clone();
  const [left, right] = [1, -1].map(sign => ahead.map(obstacle => pastIt(obstacle, sign)).reduce((most, way) => way.metres > most.metres ? way : most)), longer = left.radians - right.radians;
  const isEven = Math.abs(longer) < settings.evenRadians && Math.max(left.metres, right.metres) <= settings.farthestAside;
  const goesLeft = isEven ? leftOf(straight).dot(before) > 0 : longer < 0, { aside, metres } = goesLeft ? left : right;
  return straight.clone().addScaledVector(aside, Math.min(metres, settings.farthestAside));
}

function seenOn(way, { spot, goes, clear }) {
  const seen = way.clone().sub(goes), length = seen.length(), along = seen.normalize(), left = leftOf(along);
  return { length, left, passed: spot.dot(along), aside: spot.dot(left), clear };
}

// How far aside the ball ends that goes close by something, on its left for a `sign` of 1.
function pastIt({ length, left, passed, aside, clear }, sign) {
  const slope = Math.max(0, sign * aside + clear) / passed;
  return { aside: left.clone().multiplyScalar(sign), metres: slope * length, radians: Math.atan(slope) };
}
