import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';

const { flight: settings } = AERIAL, { attributes: { maximum } } = MATCH_SIM_DATA, FACE_METRES = 5;

const lengthOf = ({ x, y }) => Math.hypot(x, y) || 1;
const unit = vector => { const length = lengthOf(vector); return { x: vector.x / length, y: vector.y / length }; };
const turnBetween = (from, to) => Math.abs(Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y));

/* A ball springs off a forehead as off a wall: to send it from where it comes to where it is to go, he has to look half-way between the two. Gives the
   point he looks at from `place`. */
export function foreheadFace({ place, velocity }, target) {
  const back = unit({ x: -velocity.x, y: -velocity.y }), way = unit({ x: target.x - place.x, y: target.y - place.y }), sum = { x: back.x + way.x, y: back.y + way.y };
  const facing = Math.hypot(sum.x, sum.y) > settings.leastFacing ? unit(sum) : { x: -back.y, y: back.x };
  return { x: place.x + facing.x * FACE_METRES, y: place.y + facing.y * FACE_METRES };
}

// Which way that is.
export function foreheadHeading(contact, target) {
  const { x, y } = foreheadFace(contact, target);
  return Math.atan2(y - contact.place.y, x - contact.place.x);
}

// How far he would have to turn his forehead from the way his body looks, in radians.
export function foreheadTurn({ heading }, contact, target) {
  const face = foreheadFace(contact, target);
  return turnBetween({ x: Math.cos(heading), y: Math.sin(heading) }, { x: face.x - contact.place.x, y: face.y - contact.place.y });
}

// How far the ball turns off its way, in radians: little for one that he only glances on, half a circle for one that he sends back.
export const deflectionOf = ({ place, velocity }, target) => turnBetween(velocity, { x: target.x - place.x, y: target.y - place.y });

/* How fast it leaves his head. What it has along the forehead it nearly keeps, of what it has against it a part springs back, and to that comes what he
   puts into it with his neck and his run, the less the worse he has hit it. */
export function headerSpeed(player, { place, velocity }, { target, quality }) {
  const halfTurn = (Math.PI - deflectionOf({ place, velocity }, target)) / 2, pace = Math.hypot(velocity.x, velocity.y), run = Math.hypot(player.velocity.x, player.velocity.y);
  const neck = (settings.neckSpeed + settings.neckStrengthSpeed * effectiveCareerSkill(player, 'strength') / maximum + settings.runShare * run) * (settings.poorestShare + (1 - settings.poorestShare) * quality);
  return Math.hypot(pace * Math.sin(halfTurn) * settings.glances, pace * Math.cos(halfTurn) * settings.springs + neck);
}
