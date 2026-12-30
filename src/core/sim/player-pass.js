import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { groundPassRun } from './pass-pace.js';
import { deliveryContact } from './cross-delivery.js';
import { evaluateSimulationPass, isInTime, passWay, preparePassEvaluation } from './pass-evaluation.js';
import { clearanceOfPass } from './pass-lane.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { lobSeconds } from './known-lobs.js';
import { crossPlaces, crossWorth } from './player-cross.js';
import { missedThroughCost, throughPlaces, throughWorth } from './through-ball.js';

const { lead, arrival, openness: { enoughMetres, unreachableCost }, cross, usualPower, meantPlace } = PASS_DATA, { minPass, passGain } = SANTRA_DATA.derby, { pitch } = MATCH_SIM_DATA, MOST_OPENNESS = 1;

const asPromised = (scene, plan, { promise }) => promise, none = () => 0;

/* What the player asks for with each way of passing: where the ball may go, how it is struck, and what makes one place better than
   another. No place is worth more than it promises, apart from its openness. Without a kind it is a firm ball along the grass into his man's run. */
const KINDS = {
  usual: { places: scene => placesInRun(scene, lead.shares), worth: asPromised, missedCost: none, struck: power => ({ arrivalSpeed: between(arrival, power) }) },
  inside: { places: scene => placesInRun(scene, lead.toFeetShares), worth: asPromised, missedCost: none, struck: power => ({ arrivalSpeed: between(arrival, power) }) },
  loft: { places: scene => placesInRun(scene, lead.shares), worth: asPromised, missedCost: none, struck: () => ({ lofted: true }) },
  through: { places: throughPlaces, worth: throughWorth, missedCost: missedThroughCost, struck: () => ({ called: 'run' }) },
  cross: { places: scene => crossPlaces(scene, secondsToCome), worth: crossWorth, missedCost: none, struck: () => ({ lofted: true, cross: true, waitSeconds: cross.waitSeconds }) },
};

const between = ({ tapSpeed, fullSpeed }, power) => tapSpeed + (fullSpeed - tapSpeed) * power;

/* The player's pass to one of his men, the best of the ways it can be played. `worth` says how good it is, to be compared with the same
   pass to another man. `from` is where it will be struck when the ball is not there yet. */
export const planPlayerPass = (simulation, passer, { receiver, ...asked }) => planPassToOneOf(simulation, passer, { receivers: [receiver], ...asked });

/* The best of the places in which any of them can have it. The way of the ball takes long to find out, and how much room it has even longer:
   nothing is asked about a place that cannot be better than the best so far. `usefulness` is what else counts, told by who is there when. */
export function planPassToOneOf(simulation, passer, { receivers, request, from, meant, usefulness = () => 0 }) {
  const kind = KINDS[request?.kind] ?? KINDS.usual, scenes = receivers.map(receiver => sceneOf(simulation, passer, { receiver, request, from, kind, meant }));
  const places = scenes.flatMap(scene => kind.places(scene).map(place => promisedIn(scene, place, usefulness))).toSorted((left, right) => right.promise - left.promise);
  let best = null;
  for (const place of places) {
    const toBeat = best?.worth ?? -Infinity;
    if (MOST_OPENNESS + place.promise <= toBeat) break;
    best = betterPass(place, { kind, toBeat }) ?? best;
  }
  return best && { ...best.option, ...evaluateSimulationPass(simulation, best.option, best.race), clearMetres: best.clearMetres, worth: best.worth };
}

// The pass to that place, or none as soon as it is clear that it does not beat the best one. What takes longest to find out comes last.
function betterPass({ scene, ...place }, { kind, toBeat }) {
  const { option, way } = playedTo(scene, place), race = { ...place.race, way, ballSeconds: way.ballSeconds }, run = { ...option, ...race, reachable: isInTime(option, race) };
  let worth = kind.worth(scene, run, place);
  if (MOST_OPENNESS + worth <= toBeat) return null;
  const clearMetres = clearanceOfPass(way, scene.opponents);
  worth += openness({ ...run, clearMetres });
  if (worth <= toBeat) return null;
  worth -= kind.missedCost(scene, run);
  return worth > toBeat ? { option, race, clearMetres, worth } : null;
}

function promisedIn(scene, place, usefulness) {
  const race = place.race ?? scene.raceTo(place.target);
  return { ...place, scene, race, promise: place.promise + usefulness(race) + (isMeant(scene, place) ? meantPlace.worth : 0) };
}

// Where his body has already turned to: he plays it somewhere else only for something that is clearly better.
const isMeant = ({ meant }, { target }) => !!meant && pointDistance(meant, target) <= meantPlace.withinMetres;

function sceneOf(simulation, passer, { receiver, request, from, kind, meant }) {
  const power = clampSimValue(request?.power ?? usualPower, 0, 1);
  const pass = { fromId: passer.id, toId: receiver.id, called: 'feet', charge: power, powerFactor: minPass + passGain * power, ...(from ? { strikeFrom: { ...from } } : {}), ...kind.struck(power) };
  const opponents = simulation.teams.find(({ id }) => id !== passer.teamId).players.filter(simulationPlayerAvailable);
  const raceTo = target => preparePassEvaluation(simulation, { ...pass, target });
  return { simulation, passer, receiver, request, meant, pass, opponents, raceTo, start: from ?? simulation.ball.position };
}

function playedTo({ simulation, passer, pass }, { target, struck, race }) {
  const option = { ...pass, ...struck, target };
  return { option, way: passWay(simulation, passer, { ...option, distance: race.distance }) };
}

// How much room the ball has on its way, as a share of what is enough: more than enough is no better.
const openness = ({ clearMetres, reachable }) => clampSimValue(clearMetres / enoughMetres, -1, 1) - (reachable ? 0 : unreachableCost);

const placesInRun = (scene, shares) => shares.map(share => ({ target: meetingPlace(scene, share), promise: share * lead.worthSeconds }));

/* Where a man who runs on is when the ball gets there. The ball needs longer the farther he has gone, so it is asked again with every
   guess. `share` is how much of his run the passer gives him. */
function meetingPlace(scene, share) {
  let place = scene.receiver.position;
  for (let guess = 0; guess < lead.guesses; guess++) place = runOn(scene.receiver, share * secondsToCome(scene, place));
  return place;
}

function secondsToCome({ simulation, passer, pass, start }, target) {
  const distance = pointDistance(start, target), option = { ...pass, target };
  if (pass.lofted) return lobSeconds(distance) / pass.powerFactor;
  return groundPassRun(simulation, option, { distance, contact: deliveryContact(simulation, passer, option) }).secondsTo(distance);
}

function runOn({ position, velocity }, seconds) {
  const inside = (value, size) => clampSimValue(value, lead.marginMetres - size / 2, size / 2 - lead.marginMetres);
  return { x: inside(position.x + velocity.x * seconds, pitch.length), y: inside(position.y + velocity.y * seconds, pitch.width) };
}
