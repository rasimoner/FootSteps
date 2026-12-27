import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';
import { attackingOffsideLine } from './offside-line.js';

const { aheadMetres, towardsGoal, tapMetres, fullMetres, awayFromWishedCost, raceSeconds, behindWorth, offsideCost, marginMetres } = PASS_DATA.through, { pitch } = MATCH_SIM_DATA;

const teamOf = ({ simulation, passer }) => simulation.teams.find(({ id }) => id === passer.teamId);

/* A ball into the room ahead of a man, straight up the pitch or more towards the goal, for him to run onto. */
export function throughPlaces(scene) {
  const { receiver: { position }, pass } = scene, { direction } = teamOf(scene), goal = { x: direction * pitch.length / 2, y: 0 };
  const wished = tapMetres + (fullMetres - tapMetres) * pass.charge;
  return towardsGoal.flatMap(share => aheadMetres.map(ahead => {
    const course = Math.atan2((goal.y - position.y) * share, goal.x - position.x);
    return { target: insidePitch({ x: position.x + Math.cos(course) * ahead, y: position.y + Math.sin(course) * ahead }), offWish: Math.abs(ahead - wished) };
  }));
}

const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, marginMetres - pitch.length / 2, pitch.length / 2 - marginMetres), y: clampSimValue(y, marginMetres - pitch.width / 2, pitch.width / 2 - marginMetres) });

/* It is a good one when he is at the ball before every opponent and has their last line behind him. A man who stands offside cannot have it. */
export function throughWorth(scene, { target, opponentSeconds, receiverSeconds, ballSeconds }, { offWish }) {
  const team = teamOf(scene), { line, threshold } = attackingOffsideLine(scene.simulation, team), ahead = ({ x }) => x * team.direction;
  const lead = clampSimValue(opponentSeconds - Math.max(receiverSeconds, ballSeconds), -raceSeconds, raceSeconds);
  return lead + (ahead(target) > line ? behindWorth : 0) - (ahead(scene.receiver.position) > threshold ? offsideCost : 0) - offWish * awayFromWishedCost;
}
