import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';
import { goalSidePlace, jockey } from './jockeying.js';

const { rangeMetres, standOffMetres, stickMetres } = PLAYER_DEFENCE.closeMark;

function markTarget({ simulation, player, victim, stick }) {
  if (!stick.strength) return goalSidePlace(victim, standOffMetres, simulation.teams.find(({ id }) => id === player.teamId));
  const reach = stickMetres * stick.strength;
  return { x: player.position.x + stick.x * reach, y: player.position.y + stick.y * reach };
}

export function prepareCareerCloseMark(context) {
  const { player, victim } = context;
  if (!victim || victim.teamId === player.teamId || pointDistance(player.position, victim.position) > rangeMetres) return false;
  jockey(player, victim, markTarget(context));
  return true;
}
