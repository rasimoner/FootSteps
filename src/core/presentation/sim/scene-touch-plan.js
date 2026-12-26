import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { hasToCross, leftOf, stretchTo } from './scene-touch-reach.js';

const { carry: settings, touch: limits, reach } = DRIBBLE_VIEW, { rollingDeceleration } = MATCH_SIM_DATA.ball, { lerp, clamp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), STYLES = ['low', 'sole'], sideSign = { Left: 1, Right: -1 }, otherSide = { Left: 'Right', Right: 'Left' };

/* The next touch of a dribble: with which boot, when, where the ball is then and which way it is sent. A ball that
   will still lie well a step later is left to roll. */
export function planTouch(ball, path) {
  if (staysWell(ball, path)) return null;
  const touches = touchMoments(path).filter(({ side }) => side !== ball.lifted && !isDrawnUp(path.actor, side) && !carriesHisPoke(path.actor, side)).flatMap(moment => describeTouch(ball, path, moment)).filter(Boolean);
  return touches.reduce((best, touch) => !best || touch.cost < best.cost ? touch : best, null);
}

// A leg that comes out of a strike is let down first.
const isDrawnUp = ({ sceneBoots }, side) => sceneBoots?.[side].y > limits.highestBoot;

// He stands on it until the boot that has won him the ball is back.
const carriesHisPoke = ({ scenePokePlant }, side) => side === scenePokePlant?.side && scenePokePlant.weight > 0;

// A touch that has been planned keeps its boot, the part of it he plays the ball with, and its moment, whatever he does in the meantime.
export const keepTouch = (ball, path, { side, style, after, half }) => describeTouch(ball, path, { side, after, half, cost: 0, styles: [style], slack: reach.begunSlack });

function staysWell(ball, path) {
  const stands = path.velocityAt(settings.lookAheadSeconds).length() < settings.slowSpeed, [, second] = path.steps;
  if (stands) return rests(ball, path);
  return liesWell(ball, path, path.runs && second ? second.after : settings.lookAheadSeconds);
}

/* At the end of a step comes easiest; a ball that gets away from him before that is played with a step of its own, and
   rather with the boot that is in the air than with the one he stands on. */
function touchMoments({ actor, steps, runs }) {
  const half = runs && steps.length ? steps[0].half : limits.dragSeconds;
  const ends = runs ? steps.filter(({ after }) => after >= limits.quickestSeconds).map(step => ({ ...step, cost: step.after - limits.stepBonus })) : [];
  const own = ['Left', 'Right'].flatMap(side => limits.stepSeconds.map(after => ({ side, half, after, hurried: true, cost: limits.hurryCost + unsteadyCost(actor, side) })));
  return [...ends, ...own];
}

// Rather with the boot that is in the air than with the one he stands on, and rather while he stands on the other.
const unsteadyCost = ({ scenePlants }, side) => (scenePlants[side] ? limits.standingCost : 0) + (scenePlants[otherSide[side]] ? 0 : limits.airborneCost);

export function liesWell(ball, path, after) {
  const off = rolled(ball, after).sub(spotAhead(path, after)), direction = path.bodyAt(after);
  const ahead = off.dot(direction), [behind, before] = path.steady ? settings.steadyAheadMetres : settings.aheadMetres;
  return ahead > behind && ahead < before && Math.abs(off.dot(leftOf(direction))) < settings.acrossMetres;
}

// A man who stands leaves the ball alone if it comes to a stop beside him by itself.
function rests(ball, path) {
  if (path.velocityAt(0).length() >= limits.leastPush) return false;
  const off = rolled(ball, Infinity).sub(path.positionAt(0)).setY(0), distance = off.length();
  return path.guarded ? off.distanceTo(path.guarded) < settings.guardedMetres : distance > settings.restNear && distance < settings.restFar && off.dot(path.facing) > 0;
}

function describeTouch(ball, path, { side, after, half, cost, hurried, slack, styles = STYLES }) {
  const met = rolled(ball, after), start = slowed(ball.velocity, after), close = limits.closeCost * ranUpon(path, { met, after });
  const touches = styles.map(style => {
    const sent = velocityAfter({ met, velocity: start, path, after, half, side, style }).sub(start), push = sent.clone().normalize();
    const stretch = sent.length() >= limits.leastPush && !hasToCross(path.actor.sceneBoots?.[side], { style, ball, push }) ? stretchTo(path, { style, side, after, met, push }, slack) : Infinity;
    return { side, style, after, half, hurried, met, push, stretch, cost: cost + close + limits.styleCost[style] + limits.stretchCost * stretch ** 2 };
  });
  return touches.find(({ stretch }) => stretch < 1) ?? null;
}

// How much nearer than it lies well for him a man who runs straight on lets the ball come: soon he would run over it.
const ranUpon = (path, { met, after }) => path.steady ? Math.max(0, spotAhead(path, after).sub(met).dot(path.bodyAt(after))) : 0;

/* How the ball leaves the boot: so that it lies where he can play it again when he takes his next step but one, or his
   next one while he turns or brakes. A boot on the grass can send it on or aside; only a sole holds it back. */
export function velocityAfter({ style, velocity, path, after, ...touch }) {
  const sent = wantedVelocity({ path, after, ...touch }), direction = path.bodyAt(after), back = velocity.clone().sub(sent).dot(direction);
  return style === 'low' && back > 0 && back < limits.rollsOut ? sent.addScaledVector(direction, back) : sent;
}

function wantedVelocity({ met, path, after, half, side }) {
  const turns = path.bodyAt(after).dot(path.bodyAt(after + 2 * half)) < Math.cos(settings.straightRadians) || path.velocityAt(after + half).distanceTo(path.velocityAt(after)) > settings.steadySpeed;
  const seconds = turns ? half : 2 * half, body = path.positionAt(after + seconds), from = met.clone().sub(path.positionAt(after)).setY(0);
  const to = spotAhead(path, after + seconds, turns ? otherSide[side] : side).sub(body), way = roundBody(from, to).add(body).sub(met).setY(0);
  return way.divideScalar(seconds).addScaledVector(way.clone().normalize(), rollingDeceleration * seconds / 2);
}

// Where the ball lies well for a man at that moment: ahead of him, a little to the side of the boot that plays it next.
export function spotAhead(path, after, side) {
  if (path.guarded) return path.positionAt(after).add(path.guarded);
  const direction = path.bodyAt(after), ahead = leadAt(path.velocityAt(after).length()) * sizeOf(path.actor);
  return path.positionAt(after).addScaledVector(direction, ahead).addScaledVector(leftOf(direction), side ? sideSign[side] * settings.sideMetres : 0);
}

function leadAt(speed) {
  const next = settings.leads.findIndex(([pace]) => pace >= speed);
  if (next < 1) return settings.leads.at(next)[1];
  const [from, low] = settings.leads[next - 1], [to, high] = settings.leads[next];
  return lerp(low, high, clamp((speed - from) / (to - from), 0, 1));
}

/* The ball never goes through the man himself: from behind or beside him it goes past him first, as close as it can, on
   the side that is nearer. Both places are seen from him. */
function roundBody(from, to) {
  const way = to.clone().sub(from), share = clamp(-from.dot(way) / Math.max(way.lengthSq(), Number.EPSILON), 0, 1), nearest = from.clone().addScaledVector(way, share);
  if (nearest.length() > settings.bodyMetres || share === 0) return to;
  const distance = from.length(), turn = Math.asin(Math.min(1, settings.bodyMetres / distance)), inward = from.clone().normalize().negate();
  const [past, other] = [turn, -turn].map(angle => inward.clone().applyAxisAngle(up, angle));
  return from.clone().addScaledVector(past.dot(way) > other.dot(way) ? past : other, Math.sqrt(Math.max(0, distance ** 2 - settings.bodyMetres ** 2)) + settings.bodyMetres);
}

export function rolled({ position, velocity }, seconds) {
  const speed = velocity.length(), rolls = Math.min(seconds, speed / rollingDeceleration);
  return speed > 0 ? position.clone().addScaledVector(velocity, rolls - rollingDeceleration * rolls ** 2 / (2 * speed)) : position.clone();
}

export const slowed = (velocity, seconds) => velocity.clone().setLength(Math.max(0, velocity.length() - rollingDeceleration * seconds));
