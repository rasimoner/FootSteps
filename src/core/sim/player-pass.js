import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { groundPassRun } from './pass-pace.js';
import { deliveryContact } from './cross-delivery.js';
import { evaluateSimulationPass, passWay } from './pass-evaluation.js';
import { clearanceOfPass } from './pass-lane.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { lobSeconds } from './known-lobs.js';
import { crossPlaces, crossWorth } from './player-cross.js';
import { throughPlaces, throughWorth } from './through-ball.js';

const { lead, arrival, openness: { enoughMetres, unreachableCost }, through, cross, usualPower } = PASS_DATA, { minPass, passGain } = SANTRA_DATA.derby, { pitch } = MATCH_SIM_DATA;

/* What the player asks for with each way of passing: where the ball may go, how it is struck, and what makes one place better than
   another. Without a kind it is a firm ball along the grass into his man's run. */
const KINDS = {
  usual: { places: scene => placesInRun(scene, lead.shares), worth: leadWorth, struck: power => ({ arrivalSpeed: between(arrival, power) }) },
  inside: { places: scene => placesInRun(scene, lead.toFeetShares), worth: leadWorth, struck: power => ({ arrivalSpeed: between(arrival, power) }) },
  loft: { places: scene => placesInRun(scene, lead.shares), worth: leadWorth, struck: () => ({ lofted: true }) },
  through: { places: throughPlaces, worth: throughWorth, struck: power => ({ arrivalSpeed: between(through, power), waitSeconds: through.waitSeconds }) },
  cross: { places: scene => crossPlaces(scene, secondsToCome), worth: crossWorth, struck: () => ({ lofted: true, cross: true, waitSeconds: cross.waitSeconds }) },
};

const between = ({ tapSpeed, fullSpeed }, power) => tapSpeed + (fullSpeed - tapSpeed) * power;

/* The player's pass to one of his men, the best of the ways it can be played. `worth` says how good it is, to be compared with the same
   pass to another man. `from` is where it will be struck when the ball is not there yet. */
export function planPlayerPass(simulation, passer, { receiver, request, from }) {
  const power = clampSimValue(request?.power ?? usualPower, 0, 1), kind = KINDS[request?.kind] ?? KINDS.usual;
  const pass = { fromId: passer.id, toId: receiver.id, called: true, charge: power, powerFactor: minPass + passGain * power, ...(from ? { strikeFrom: { ...from } } : {}), ...kind.struck(power) };
  const scene = { simulation, passer, receiver, pass, start: from ?? simulation.ball.position };
  const opponents = simulation.teams.find(({ id }) => id !== passer.teamId).players.filter(simulationPlayerAvailable);
  const plans = kind.places(scene).map(({ target, ...place }) => {
    const option = { ...pass, target }, plan = { ...pass, ...evaluateSimulationPass(simulation, option), clearMetres: clearanceOfPass(passWay(simulation, passer, { ...option, distance: pointDistance(scene.start, target) }), opponents) };
    return { ...plan, worth: openness(plan) + kind.worth(scene, plan, place) };
  });
  return plans.reduce((best, next) => next.worth > best.worth ? next : best);
}

// How much room the ball has on its way, as a share of what is enough: more than enough is no better.
export const openness = ({ clearMetres, reachable }) => clampSimValue(clearMetres / enoughMetres, -1, 1) - (reachable ? 0 : unreachableCost);

function leadWorth(scene, plan, { share }) { return share * lead.worthSeconds; }

const placesInRun = (scene, shares) => shares.map(share => ({ share, target: meetingPlace(scene, share) }));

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
