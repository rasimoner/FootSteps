import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { attackingOffsideLine, standsOffside } from './offside-line.js';
import { isThereAfter } from './pass-meeting.js';

const { aheadMetres, towardsGoal, arrivalSpeeds, rollOnMetres, unreachableCost, tapMetres, fullMetres, awayFromWishedCost, raceSeconds, lateBallCost, farMetres, farMetreCost, behindWorth, pastManWorth, backwardsCost, offsideCost, chip, marginMetres } = PASS_DATA.through, { pitch } = MATCH_SIM_DATA;

// One that dies in the room, a firmer one that is past the others before they can turn, and one over their heads.
const WAYS = [...arrivalSpeeds.map(arrivalSpeed => ({ arrivalSpeed, waitSeconds: rollOnMetres / arrivalSpeed })), { lofted: true, waitSeconds: chip.waitSeconds }];

const teamOf = ({ simulation, passer }) => simulation.teams.find(({ id }) => id === passer.teamId);

/* A ball into the room ahead of a man, straight up the pitch or more towards the goal, for him to run onto. */
export function throughPlaces(scene) {
  const { receiver: { position }, request, pass } = scene, goal = { x: teamOf(scene).direction * pitch.length / 2, y: 0 };
  const ways = WAYS.filter(({ lofted = false }) => request?.lofted == null || lofted === request.lofted);
  const wished = tapMetres + (fullMetres - tapMetres) * pass.charge, promiseOf = promises(scene);
  return towardsGoal.flatMap(share => aheadMetres.flatMap(ahead => {
    const course = Math.atan2((goal.y - position.y) * share, goal.x - position.x);
    const target = insidePitch({ x: position.x + Math.cos(course) * ahead, y: position.y + Math.sin(course) * ahead });
    const race = scene.raceTo(target), promise = promiseOf(race) - Math.abs(ahead - wished) * awayFromWishedCost;
    return ways.map(struck => ({ target, struck, race, promise: promise - (struck.lofted ? chip.cost : 0) }));
  }));
}

const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, marginMetres - pitch.length / 2, pitch.length / 2 - marginMetres), y: clampSimValue(y, marginMetres - pitch.width / 2, pitch.width / 2 - marginMetres) });

/* What a place is worth when the ball is there as soon as he is: he should be there before every opponent, and have left as many of them behind
   as he can, their last line too. One back towards his own goal and one to a man who stands offside are none, and one over half the pitch
   is hardly meant. */
function promises(scene) {
  const { simulation, start, receiver } = scene, ahead = ({ x }) => x * teamOf(scene).direction;
  const tooFar = Math.max(0, pointDistance(start, receiver.position) - farMetres) * farMetreCost, offside = standsOffside(simulation, receiver) ? offsideCost : 0;
  const leftBehind = menLeftBehind(scene, ahead);
  return ({ target, opponentSeconds, receiverSeconds }) => Math.min(raceSeconds, opponentSeconds - receiverSeconds) + leftBehind(target)
    - tooFar - offside - (ahead(target) > ahead(start) ? 0 : backwardsCost);
}

function menLeftBehind(scene, ahead) {
  const { line } = attackingOffsideLine(scene.simulation, teamOf(scene)), before = scene.opponents.map(({ position }) => ahead(position)).filter(metres => metres > ahead(scene.start));
  return target => before.filter(metres => metres < ahead(target)).length * pastManWorth + (ahead(target) > line ? behindWorth : 0);
}

// What the way of the ball takes from it: one that comes after him lets the opponents come nearer and makes him stop.
export function throughWorth(scene, { opponentSeconds, receiverSeconds, ballSeconds }, { promise }) {
  const late = Math.max(0, ballSeconds - receiverSeconds), lead = opponentSeconds - receiverSeconds;
  return promise - (Math.min(raceSeconds, lead) - Math.min(raceSeconds, lead - late)) - late * lateBallCost;
}

// And he must get to it at all, with the run he has.
export const missedThroughCost = ({ receiver }, { target, reachable, ballSeconds, waitSeconds }) => reachable && isThereAfter(receiver, target, ballSeconds + waitSeconds) ? 0 : unreachableCost;
