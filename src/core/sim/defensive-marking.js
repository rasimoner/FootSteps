import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { goalSideOf, metresFromOwnGoal, placeFromOwnGoal } from './own-goal.js';

const settings = DEFENCE_DATA.marking, box = MATCH_SIM_DATA.boxDefending;

/* Shares the opponents near the goal out among the defenders, so that everyone has a man of his own and nobody two: the one nearest
   to the goal first, whoever has a man keeps him, the back line takes those who are up against it and the midfield those before it. */
export function shareOutMen({ simulation, team, available, lineMetres }, carrierId) {
  const men = simulation.teams.find(({ id }) => id !== team.id).players.filter(man => man.id !== carrierId && isDangerous(man, team, lineMetres))
    .toSorted((left, right) => metresFromOwnGoal(left.position, team) - metresFromOwnGoal(right.position, team));
  const free = new Set(available), marks = [];
  for (const man of men) {
    const player = cheapest([...free], candidate => costOf(candidate, man, { team, lineMetres }));
    if (player) { free.delete(player); marks.push({ man, player }); }
  }
  return marks;
}

function cheapest(players, costOfPlayer) {
  let best, least = settings.farthestMetres;
  for (const player of players) {
    const cost = costOfPlayer(player);
    if (cost < least) { best = player; least = cost; }
  }
  return best;
}

function isDangerous({ slot, sentOff, position }, team, lineMetres) {
  return slot !== 'GK' && !sentOff && Math.abs(position.y) <= settings.besideMetres && metresFromOwnGoal(position, team) <= Math.min(settings.withinMetres, lineMetres + settings.aheadOfLineMetres);
}

function costOf(player, man, { team, lineMetres }) {
  const ahead = metresFromOwnGoal(man.position, team) - lineMetres, keeps = player.role === 'mark' && player.laneTargetId === man.id;
  return pointDistance(player.position, man.position) - (keeps ? settings.keepsManMetres : 0) + placeCost(player, ahead);
}

function placeCost({ line }, ahead) {
  if (line === 'defence') return Math.max(0, ahead - settings.leavesLineMetres) * settings.outOfLineCost;
  return (line === 'attack' ? settings.attackerCost : 0) + (ahead < 0 ? settings.midfieldInTheLineCost : 0);
}

const soonAt = ({ position, velocity }) => ({ x: position.x + velocity.x * settings.leadSeconds, y: position.y + velocity.y * settings.leadSeconds });

/* Between his man and the goal, so near that he has both before him; the better he reads the game, the nearer. A man of the back
   line leaves it a step for his man and lets him run off behind it, where he is offside, until the ball itself is near the goal. */
export function markingPlace(simulation, player, { man, team, lineMetres }) {
  const gap = box.markDistance + (1 - effectiveCareerSkill(player, 'positioning') / MATCH_SIM_DATA.attributes.maximum) * box.markSkillDistance;
  const place = goalSideOf(soonAt(man), gap, team), metres = Math.max(box.goalMargin, metresFromOwnGoal(place, team));
  if (player.line !== 'defence') return placeFromOwnGoal(metres, place.y, team);
  const holds = metresFromOwnGoal(simulation.ball.position, team) > settings.letsRunFromMetres;
  return placeFromOwnGoal(clampSimValue(metres, holds ? lineMetres - settings.followsMetres : 0, lineMetres + settings.leavesLineMetres), place.y, team);
}
