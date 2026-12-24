/* Whose face each player of a match wears. A match and a recorded moment keep the faces by player id
   (simulationFaces), next to the names; one from before that finds them by the players of the two clubs. */
import { S } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { faceOf } from '../players/player-faces.js';

export function matchFaces(players) {
  return Object.fromEntries(players.map(player => [player.id, faceOf(player)]));
}

function ourPlayer(id, name) { return userSquad().find(player => player.id === id && player.name === name) ?? { id, name }; }

// an opponent's id is his place in the line-up, so only his name says who he is
function theirPlayer(match, name) {
  const club = match.userHome ? match.away : match.home;
  return S?.opponentSquads?.[club]?.find(player => player.name === name) ?? { club, name };
}

export function matchFace(match, { id, teamId }) {
  const name = match.simulationNames[id] ?? '';
  return match.simulationFaces?.[id] ?? faceOf(teamId === 'user' ? ourPlayer(id, name) : theirPlayer(match, name));
}
