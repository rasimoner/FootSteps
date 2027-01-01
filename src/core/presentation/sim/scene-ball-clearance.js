import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { kneeWay, reachWithLeg } from '../match3d/newview/leg-reach.js';
import { layToes } from './scene-boot.js';
import { ballGap, drawnLeg, movedLeg, toeOffBall } from './scene-leg-shape.js';
import { heightOver } from './scene-footing-step.js';
import { isOffHisFeet } from './scene-off-feet.js';

const { radius } = MATCH_SIM_DATA.ball, { settle } = DRIBBLE_VIEW, { nearMetres, gapMetres, tries, slideSteps, highestBall } = DRIBBLE_VIEW.clearance, { swingSpeed, touchSpeed, followSeconds, movedMetres } = FOOTING.footing, SIDES = ['Left', 'Right'];

// Whose legs are in its way goes round it; a ball in the air or in a keeper's hands is above that.
export const ballOnGrass = ({ ball }) => ball.heldBy == null && ball.position.y < highestBall ? new THREE.Vector3().copy(ball.position) : null;

// Where a ball that comes down out of the air is now and in a moment, if it is among the legs there; nowhere once it is on the grass.
export function ballComingDown({ ball: { heldBy, position, velocity, verticalVelocity } }) {
  if (heldBy != null || !(verticalVelocity < 0) || position.y <= radius + settle.airMetres) return [];
  const { x, y, z } = position, seconds = settle.seesSeconds, soon = new THREE.Vector3(x + velocity.x * seconds, Math.max(radius, y + verticalVelocity * seconds), z + velocity.z * seconds);
  return [new THREE.Vector3(x, y, z), soon].filter(place => place.y <= highestBall);
}

const isNear = ({ pos }, ball) => Math.hypot(ball.x - pos.x, ball.z - pos.z) < nearMetres;

/* A leg that is in the ball goes round it, or over it, from where the last picture had it, and on to where the boot is
   `bound` for as far as something has a claim on it. Says where its toe is then, or nothing if it was not in the way. */
export function takeLegOffBall(actor, side, { ball, seconds, bound }) {
  if (!isNear(actor, ball)) return null;
  let toe = null;
  for (let count = 0; count < tries; count++) {
    const leg = drawnLeg(actor, side);
    if (ballGap(leg, ball).gap >= 0) break;
    toe = toe || !actor.sceneBoots ? toeOffBall(leg, ball, gapMetres) : slideRound(actor, leg, { ball, seconds, bound });
    if (isUpInTheAir(ball) && actor.sceneBoots) toe = asFarAsItSwings(actor, side, { toe, seconds });
    reachWithLeg(actor, side, { toe, boot: leg.boot, poleWant: kneeWay(actor, side), stays: 1 });
    layToes(actor, side, 0);
  }
  return toe;
}

const isUpInTheAir = ({ y }) => y > radius + settle.airMetres;

// A ball that falls past him is gone in the next picture: it brushes his leg, and his foot does not fly off for it.
function asFarAsItSwings({ sceneBoots, vel }, side, { toe, seconds }) {
  const last = sceneBoots[side].clone().addScaledVector(vel, seconds);
  return toe.clone().sub(last).clampLength(0, touchSpeed * seconds).add(last);
}

// Along the ball, no farther than a leg swings in one picture, and not through the grass.
function slideRound(actor, leg, { ball, seconds, bound = { toe: leg.toe, claim: 1 } }) {
  const goal = leg.toe.clone().lerp(bound.toe, bound.claim), lowest = heightOver(actor, leg.side, { boot: leg.boot, clear: 0 });
  let toe = actor.sceneBoots[leg.side].clone().addScaledVector(actor.vel, seconds);
  for (let count = 0; count < slideSteps; count++) {
    toe.add(goal.clone().sub(toe).clampLength(0, swingSpeed * seconds / slideSteps));
    toe = toeOffBall(movedLeg(actor, leg.side, { toe, boot: leg.boot }), ball, gapMetres);
    toe.y = Math.max(toe.y, lowest);
  }
  return toe;
}

// A boot does not come down where the ball lies.
export const landsOnBall = (actor, side, { toe, boot, ball }) => ballGap(movedLeg(actor, side, { toe, boot }), ball).gap < 0;

// One that comes down out of the air does not go through the leg he stands on, its knee where the last picture had it: that
// leg gets out of its way.
export const fallsOnLeg = (actor, side, { toe, boot, falls }) => falls.some(ball => ballGap(legBeneath(actor, side, { toe, boot }), ball).gap < 0);

function legBeneath(actor, side, { toe, boot }) {
  const leg = movedLeg(actor, side, { toe, boot });
  return { ...leg, knee: actor.sceneKnees?.[side] ?? leg.knee };
}

// Where a boot goes so that the ball comes down beside its leg.
export const outFromUnder = (actor, side, { toe, boot, falls }) => falls.filter(ball => isNear(actor, ball)).reduce((out, ball) => toeOffBall(legBeneath(actor, side, { toe: out, boot }), ball, gapMetres), toe);

/* Whatever has posed him, a trick, a slide or a poke: his boots meet the ball from outside. One he stands on stays where
   it is, and the boot of a strike, or of a keeper who kicks from his hands, goes through the ball. */
export function finishOffBall(actor, { sample, frame, seconds }) {
  const rolling = ballOnGrass(frame), ball = rolling && isNear(actor, rolling) ? rolling : null, went = actor.sceneRoundBall;
  Object.assign(actor, { sceneRoundBall: {}, sceneStanding: ball ? SIDES.filter(side => standsOn(actor, side)) : [], sceneStandsOn: null });
  if (!ball || actor.keeper || strikesNow(sample, frame)) return;
  for (const side of SIDES.filter(side => !actor.sceneStanding.includes(side))) actor.sceneRoundBall[side] = goesRound(actor, side, { ball, seconds, went: went[side] });
}

/* Once everybody is drawn the ball has given way to a boot that stands, and may have come up against one in the air: that
   one stops at it. */
export function stopAtBall(actors, frame) {
  const ball = ballOnGrass(frame);
  for (const sample of ball ? frame.players : []) {
    const actor = actors.get(sample.id);
    if (!actor.sceneStanding || actor.keeper || !isNear(actor, ball) || strikesNow(sample, frame)) continue;
    for (const side of SIDES.filter(side => !actor.sceneStanding.includes(side))) pushLegOffBall(actor, side, ball);
  }
}

function pushLegOffBall(actor, side, ball) {
  const leg = drawnLeg(actor, side);
  if (ballGap(leg, ball).gap >= 0) return;
  reachWithLeg(actor, side, { toe: toeOffBall(leg, ball, gapMetres), boot: leg.boot, poleWant: kneeWay(actor, side), stays: 1 });
  layToes(actor, side, 0);
}

function goesRound(actor, side, { ball, seconds, went }) {
  const comesBack = went && swingBack(actor, side, seconds);
  return !!takeLegOffBall(actor, side, { ball, seconds, bound: actor.sceneBound[side] }) || comesBack;
}

// A boot that went round the ball is back in the slide as soon as a leg swings there, not at once.
function swingBack(actor, side, seconds) {
  const { toe, boot } = drawnLeg(actor, side), from = actor.sceneBoots[side].clone().addScaledVector(actor.vel, seconds), way = toe.sub(from), most = swingSpeed * seconds;
  if (way.length() <= most) return false;
  reachWithLeg(actor, side, { toe: from.add(way.setLength(most)), boot, poleWant: kneeWay(actor, side), stays: 1 });
  return true;
}

// A move stands him on one of his boots, and in his run it is one that has come down and has not been moved since.
function standsOn(actor, side) {
  const plant = actor.scenePlants?.[side], { toe } = drawnLeg(actor, side);
  return !isOffHisFeet(actor) && (actor.sceneStandsOn === side || !!plant && Math.hypot(plant.target.x - toe.x, plant.target.z - toe.z) < movedMetres);
}

const strikesNow = ({ strike }, { physicsTime }) => !!strike && !(strike.contactAt != null && physicsTime - strike.contactAt > followSeconds);
