/* Shared match roster lookups: the career holds player identity, not a particular engine. */
import { M } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { opponentPlayer } from '../league/opponents-v731.js';
export function isKeeper(side,id){return side==='user'?M.matchRoles[id]==='GK':id==='o0';}
export function playerAtMarker(id,side){return side==='user'?userSquad().find(p=>p.id===id):opponentPlayer(id);}
export function playerRecord(id,side){return side==='user'?userSquad().find(x=>x.id===Number(id)):opponentPlayer(id);}
