import { M, S } from '../state.js';
import { createCareerSimulation, careerSimulationPlayer } from '../match/career-input.js';
import { opponentPlayer } from '../league/opponents-v731.js';
import { oppRadarPos } from '../match/lineup-geometry.js';
import { orderKey } from './match-support.js';
import { matchSeed } from '../match/career-match-state.js';
import { commandSimulationInstruction } from '../sim/team-commands.js';
import { userOpponent, userSquad } from './user-team.js';
import { createSimulationPlayback } from '../match/continuous-playback.js';
import { refreshPlaybackFrame } from '../match/playback-frames.js';
import { relocateTeamsToKickoff } from '../sim/match-lifecycle.js';
import { matchDurationSeconds } from '../match/duration-setting.js';
import { matchFaces } from '../match/match-faces.js';

export function initializeExperimentalMatch() {
  const own = userSquad().filter(player => M.active.includes(player.id)).map(player => ({ ...player, role: M.matchRoles[player.id], lineupPosition: M.matchPositions[player.id] }));
  const opponent = M.oppIds.map((id, index) => ({ ...opponentPlayer(id), id, number: opponentPlayer(id).number ?? index + 1,
    role: opponentPlayer(id).position, lineupPosition: oppositeLineupPosition(id) }));
  M.experimental = true;
  M.simulationCursor = 0;
  M.simulationNames = Object.fromEntries([...own, ...opponent].map(player => [player.id, player.name]));
  M.simulationFaces = matchFaces([...own, ...opponent]);
  M.simulationTeams = Object.fromEntries([...own.map(player => [player.id, 'user']), ...opponent.map(player => [player.id, 'opponent'])]);
  M.simulation = createCareerSimulation({ seed: matchSeed(), durationSeconds: matchDurationSeconds(S.matchDurationMinutes),
    userHome: M.userHome, user: { players: own, tactics: M }, opponent: { players: opponent, coachStyle: userOpponent()?.[2] ?? 'balanced' } });
  for (const player of M.simulation.teams.find(team => team.id === 'user').players) M.positionSuitability[player.id] = player.positionSuitability ?? 1;
  for (const player of own) commandSimulationInstruction(M.simulation, { teamId: 'user', playerId: player.id, key: orderKey(player) });
  M.simulationPlayback = createSimulationPlayback(M.simulation);
}

export function prepareExperimentalOpening(match) {
  const simulation = match.simulation;
  if (simulation.tick !== 0 || simulation.match.phase !== 'kickoff') return false;
  relocateTeamsToKickoff(simulation);
  refreshPlaybackFrame(match.simulationPlayback, simulation);
  return true;
}

function oppositeLineupPosition(id) {
  const point = oppRadarPos(Number(id.slice(1)));
  return [point[0], 100 - point[1]];
}

export function prepareExperimentalSubstitute(player, teamId, role) {
  M.simulationNames[player.id] = player.name;
  M.simulationFaces = { ...M.simulationFaces, ...matchFaces([player]) };
  M.simulationTeams[player.id] = teamId;
  const prepared = careerSimulationPlayer(player);
  const instruction = teamId === 'user' ? orderKey(player, role) : M.oppOrders?.[player.id];
  if (instruction && instruction !== 'balanced') prepared.instruction = instruction;
  return prepared;
}

export function experimentalSourcePlayer(id) {
  return typeof id === 'number' ? userSquad().find(player => player.id === id) : opponentPlayer(id);
}

export function experimentalOpponentBench() {
  const squad = S.opponentSquads[M.userHome ? M.away : M.home];
  const used = new Set(Object.values(M.oppLineup));
  return squad.map((player, index) => ({ ...player, number: player.number ?? index + 1 }))
    .filter(player => !used.has(player.id) && !(player.injury > 0));
}
