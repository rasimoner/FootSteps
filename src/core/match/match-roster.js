/* Shared match roster lookups: the career holds player identity, not a particular engine. */
import { M } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { opponentPlayer } from '../league/opponents-v731.js';
export function isKeeper(side,id) {
  if (M.simulation) {
    const team = M.simulation.teams.find(candidate => candidate.id === (side === 'user' ? 'user' : 'opponent'));
    return team?.players.some(player => player.id === id && player.slot === 'GK' && !player.sentOff) ?? false;
  }
  return side === 'user' ? M.matchRoles[id] === 'GK' : id === 'o0';
}
export function playerAtMarker(id,side){return side==='user'?userSquad().find(p=>p.id===id):opponentPlayer(id);}
export function playerRecord(id,side){return side==='user'?userSquad().find(x=>x.id===Number(id)):opponentPlayer(id);}

export function matchTeamName(side) {
  return side === 'user' ? (M.userHome ? M.home : M.away) : (M.userHome ? M.away : M.home);
}
