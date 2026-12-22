// Historical career match entry and roster transitions; not used by V2 matches.
import { M, S } from '../state.js';
import { currentPitchState, emitPitchKickoff, resetPitchHalf } from './pitch-v73.js';
import { setUserOwner } from './match-minute.js';
import { resolveUnfillableSubstitution } from '../match/career-substitution.js';
import { matchEvent } from './match-support.js';

export function legacyCareerKickoff() { emitPitchKickoff('user'); }
export function legacyCareerStatistics() { return currentPitchState().eventStatistics; }
export function legacyCareerScore() { return currentPitchState().eventScore; }

export function legacyCareerSecondHalf() {
  if (M.requiredSubstitution) resolveUnfillableSubstitution();
  if (M.requiredSubstitution && M.active.includes(M.requiredSubstitution.playerId)) {
    alert("Sakatlanan oyuncu devam edemiyor. Önce oyuncu değişikliği yapın.");
    return false;
  }
  M.pause = false;
  M.reason = '';
  M.lifecycle = 'RUNNING_SECOND_HALF';
  M.matchElapsedSeconds = 2700;
  resetPitchHalf();
  emitPitchKickoff('opp');
  return true;
}

export function applyLegacySubstitution(out,incoming,{role,pen}) {
 const id=incoming.id;
 replaceLegacyRoster(out.id,id,{role,pen});
 resolveLegacyInjury(out,incoming,pen);
 replaceLegacyPitchPlayer(out.id,id);
 recordLegacySubstitution(out,incoming);
}
function replaceLegacyRoster(outId,id,{role,pen}){
 const index=M.active.indexOf(outId);M.active[index]=id;M.out.push(outId);M.matchPositions[id]=[...(M.matchPositions[outId]||S.positions[outId]||[50,50])];M.matchRoles[id]=role;
 M.positionSuitability[id]=pen;
}
function resolveLegacyInjury(out,incoming,pen){
 const injuryResolved=M.requiredSubstitution?.playerId===out.id;
 if(injuryResolved){M.requiredSubstitution=null;if(M.reason!=='half'){M.reason='manual';M.lifecycle='PAUSED';}M.injuryFeedback=`🔄 ${M.min}' ${out.name} ↔ ${incoming.name}. ${pen<1?`${incoming.name} doğal pozisyonunun dışında oynayacak. Tahmini performans etkisi -%${Math.round((1-pen)*100)}. `:''}DEĞİŞİKLİK TAMAMLANDI`;}
}
function replaceLegacyPitchPlayer(outId,id){
 if(M.ballSide==='user'&&M.ballOwner===outId)setUserOwner(id);
 if(M.dynamicPositions?.[String(outId)]){M.dynamicPositions[String(id)]=M.dynamicPositions[String(outId)];delete M.dynamicPositions[String(outId)];}
 if(M.pitchMotion){delete M.pitchMotion[String(outId)];M.pitchMotion[String(id)]={vx:0,vy:0,until:0,target:null,action:'shape'};}
 M.playerStats[id]??={rating:6.5,goals:0,shots:0,minutes:0,saves:0};
}
function recordLegacySubstitution(out,incoming){
 const id=incoming.id;
 M.substitutions.push({minute:M.min,out:out.id,in:id});matchEvent('sub',`🔄 ${M.min}' ${incoming.name} (${incoming.pos}, %${Math.round(incoming.fitness)}), ${out.name} (${out.pos}, %${Math.round(out.fitness)}) yerine oyunda.`,{outId:out.id,inId:id});
}
