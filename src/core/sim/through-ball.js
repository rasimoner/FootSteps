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
  const wished = tapMetres + (fullMetres - tapMetres) * pass.charge;
  return towardsGoal.flatMap(share => aheadMetres.flatMap(ahead => {
    const course = Math.atan2((goal.y - position.y) * share, goal.x - position.x);
    const target = insidePitch({ x: position.x + Math.cos(course) * ahead, y: position.y + Math.sin(course) * ahead }), offWish = Math.abs(ahead - wished);
    return ways.map(struck => ({ target, struck, offWish }));
  }));
}

const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, marginMetres - pitch.length / 2, pitch.length / 2 - marginMetres), y: clampSimValue(y, marginMetres - pitch.width / 2, pitch.width / 2 - marginMetres) });

/* It is a good one when he is at the ball before every opponent, when he need not stop and wait for it, and when it has left as many of them behind as it can, their last line too.
   One he does not get to, one back towards his own goal and one to a man who stands offside are none, and one over half the pitch is
   hardly meant. */
export function throughWorth(scene, plan, { offWish }) {
  const ahead = ({ x }) => x * teamOf(scene).direction;
  return Math.min(raceSeconds, plan.opponentSeconds - Math.max(plan.receiverSeconds, plan.ballSeconds)) + menLeftBehind(scene, plan, ahead)
    - offWish * awayFromWishedCost - Math.max(0, plan.ballSeconds - plan.receiverSeconds) * lateBallCost
    - Math.max(0, pointDistance(scene.start, scene.receiver.position) - farMetres) * farMetreCost - (plan.lofted ? chip.cost : 0) - spoiled(scene, plan, ahead);
}

function menLeftBehind(scene, { target }, ahead) {
  const { opponents, start } = scene, { line } = attackingOffsideLine(scene.simulation, teamOf(scene));
  const past = opponents.filter(({ position }) => ahead(position) > ahead(start) && ahead(position) < ahead(target)).length;
  return past * pastManWorth + (ahead(target) > line ? behindWorth : 0);
}

function spoiled({ simulation, receiver, start }, { target, reachable, ballSeconds, waitSeconds }, ahead) {
  const isThere = reachable && isThereAfter(receiver, target, ballSeconds + waitSeconds);
  return (isThere ? 0 : unreachableCost) + (ahead(target) > ahead(start) ? 0 : backwardsCost) + (standsOffside(simulation, receiver) ? offsideCost : 0);
}
