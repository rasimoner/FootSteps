import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance, subtractPoints, vectorLength } from './geometry.js';
import { faceSimulationPlayer } from './player-movement.js';

const { rangeMetres, standOffMetres } = SANTRA_DATA.careerCloseMark;

function goalSideTarget(simulation, player, victim) {
  const team = simulation.teams.find(side => side.id === player.teamId);
  const goal = { x: -team.direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  const offset = subtractPoints(goal, victim.position);
  const scale = standOffMetres / Math.max(standOffMetres, vectorLength(offset));
  return { x: victim.position.x + offset.x * scale, y: victim.position.y + offset.y * scale };
}

function markTarget(context) {
  const { simulation, player, victim, stick } = context;
  if (!stick.strength) return goalSideTarget(simulation, player, victim);
  const reach = SANTRA_DATA.stick.reach * stick.strength;
  return { x: player.position.x + stick.x * reach, y: player.position.y + stick.y * reach };
}

export function prepareCareerCloseMark(context) {
  const { player, victim } = context;
  if (!victim || victim.teamId === player.teamId || pointDistance(player.position, victim.position) > rangeMetres) return false;
  player.motionMode = 'jockey';
  player.gait = 'jog';
  player.target = markTarget(context);
  player.facingTarget = victim.position;
  // When already in the desired lane, there is no movement step to turn the body.
  if (pointDistance(player.position, player.target) <= MATCH_SIM_DATA.movement.arrivalRadius) {
    faceSimulationPlayer(player, victim.position);
  }
  return true;
}
