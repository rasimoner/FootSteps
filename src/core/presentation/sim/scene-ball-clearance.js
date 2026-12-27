import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { kneeWay, reachWithLeg } from '../match3d/newview/leg-reach.js';
import { layToes } from './scene-boot.js';
import { ballGap, drawnLeg, movedLeg, toeOffBall } from './scene-leg-shape.js';
import { isOffHisFeet } from './scene-off-feet.js';

const { radius } = MATCH_SIM_DATA.ball, { settle } = DRIBBLE_VIEW, { nearMetres, gapMetres, tries, slideSteps, highestBall } = DRIBBLE_VIEW.clearance, { swingSpeed, followSeconds, movedMetres } = FOOTING.footing, SIDES = ['Left', 'Right'];

// Whose legs are in its way goes round it; a ball in the air or in a keeper's hands is above that.
export const ballOnGrass = ({ ball }) => ball.heldBy == null && ball.position.y < highestBall ? new THREE.Vector3().copy(ball.position) : null;

const isNear = ({ pos }, ball) => Math.hypot(ball.x - pos.x, ball.z - pos.z) < nearMetres;

/* A leg that is in the ball goes round it, or over it, from where the last picture had it. Says where its toe is then,
   or nothing if it was not in the way. */
export function takeLegOffBall(actor, side, { ball, seconds }) {
  if (!isNear(actor, ball)) return null;
  let toe = null;
  for (let count = 0; count < tries; count++) {
    const leg = drawnLeg(actor, side);
    if (ballGap(leg, ball).gap >= 0) break;
    toe = toe || !actor.sceneBoots ? toeOffBall(leg, ball, gapMetres) : slideRound(actor, leg, { ball, seconds });
    reachWithLeg(actor, side, { toe, boot: leg.boot, poleWant: kneeWay(actor, side), stays: 1 });
    layToes(actor, side, 0);
  }
  return toe;
}

// Along the ball towards where the boot was wanted, no farther than a leg swings in one picture.
function slideRound(actor, leg, { ball, seconds }) {
  let toe = actor.sceneBoots[leg.side].clone().addScaledVector(actor.vel, seconds);
  for (let count = 0; count < slideSteps; count++) {
    toe.add(leg.toe.clone().sub(toe).clampLength(0, swingSpeed * seconds / slideSteps));
    toe = toeOffBall(movedLeg(actor, leg.side, { toe, boot: leg.boot }), ball, gapMetres);
  }
  return toe;
}

// A boot does not come down where the ball lies.
export const landsOnBall = (actor, side, { toe, boot, ball }) => ballGap(movedLeg(actor, side, { toe, boot }), ball).gap < 0;

// One that comes down out of the air does not go through the leg he stands on: that leg gets out of its way.
export const fallsOnLeg = (actor, side, { toe, boot, ball }) => ball.y > radius + settle.airMetres && landsOnBall(actor, side, { toe, boot, ball });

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
  return !!takeLegOffBall(actor, side, { ball, seconds }) || comesBack;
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
