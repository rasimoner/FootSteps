/* How each player of a match looks: his face and his body. A match and a recorded moment keep both by player id
   (simulationFaces, simulationBodies), next to the names; one from before that finds them by the players of the two
   clubs. */
import { S } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { bodyOf } from '../players/player-body.js';
import { faceOf } from '../players/player-faces.js';

const byId = (players, lookOf) => Object.fromEntries(players.map(player => [player.id, lookOf(player)]));

export function addMatchLooks(match, players) {
  match.simulationFaces = { ...match.simulationFaces, ...byId(players, faceOf) };
  match.simulationBodies = { ...match.simulationBodies, ...byId(players, bodyOf) };
}

function ourPlayer(id, name) { return userSquad().find(player => player.id === id && player.name === name) ?? { id, name }; }

// an opponent's id is his place in the line-up, so only his name says who he is
function theirPlayer(match, name) {
  const club = match.userHome ? match.away : match.home;
  return S?.opponentSquads?.[club]?.find(player => player.name === name) ?? { club, name };
}

function himself(match, { id, teamId }) {
  const name = match.simulationNames[id] ?? '';
  return teamId === 'user' ? ourPlayer(id, name) : theirPlayer(match, name);
}

export const matchFace = (match, player) => match.simulationFaces?.[player.id] ?? faceOf(himself(match, player));
export const matchBody = (match, player) => match.simulationBodies?.[player.id] ?? bodyOf(himself(match, player));
