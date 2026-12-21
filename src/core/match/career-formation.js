import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { positionPenalty } from './lineup-geometry.js';

function relativeFormationPosition(player, formation) {
  const anchor = MATCH_SIM_DATA.formations[formation].find(candidate => candidate.slot === player.slot);
  const [column, row] = CAREER_SIM_DATA.slotPositions[player.slot];
  const scale = CAREER_SIM_DATA.positionScale;
  const percent = value => Math.max(0, Math.min(100, value));
  return [percent(column + (player.anchor.y - anchor.y) * scale), percent(row - (player.anchor.x - anchor.x) * scale)];
}

function projectPlayer(match, player, source) {
  const role = CAREER_SIM_DATA.slotRoles[player.slot][0];
  match.matchRoles[player.id] = role;
  if (player.slot !== 'GK') match.matchPositions[player.id] = relativeFormationPosition(player, match.simulation.teams.find(team => team.id === player.teamId).formation);
  if (source) match.positionSuitability[player.id] = player.positionSuitability ?? positionPenalty(source, role);
}

export function projectCareerFormation(match, squad) {
  const { simulation } = match;
  const team = simulation.teams.find(candidate => candidate.id === 'user');
  // An injured player still has a career slot until his substitute comes on.
  const players = [...team.players, ...simulation.departed.filter(player => player.teamId === team.id && player.injured && !player.replaced)];
  for (const player of players) projectPlayer(match, player, squad.find(candidate => candidate.id === player.id));
}
