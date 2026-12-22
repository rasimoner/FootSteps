import { M } from '../state.js';
import { userSquad } from '../engine/user-team.js';
import { matchEvent } from '../engine/match-support.js';

export function eligibleSubstitutes() {
  return userSquad().filter(player => !M.active.includes(player.id) && !M.out.includes(player.id) && !M.sentOff.includes(player.id) &&
    !['Kirada', 'Transfer oldu'].includes(player.status) && player.injury === 0);
}

export function resolveUnfillableSubstitution() {
  const request = M?.requiredSubstitution;
  if (!request || !M.active.includes(request.playerId) || eligibleSubstitutes().length) return false;
  if (M.experimental) resumeShortHanded(request.playerId);
  else continueLegacyInjury(request.playerId);
  return true;
}

function resumeShortHanded(id) {
  M.active = M.active.filter(player => player !== id);
  M.requiredSubstitution = null;
  matchEvent('order', M.min + '’ Uygun yedek yok; takım eksik devam edecek.', { simulationEvent: true });
}

function continueLegacyInjury(id) {
  const player = userSquad().find(candidate => candidate.id === id);
  if (player) player.fitness = Math.min(player.fitness, 55);
  M.requiredSubstitution = null;
  matchEvent('order', M.min + '’ Yedek oyuncu kalmadı; ' + (player?.name || 'oyuncu') + ' sakatlığına rağmen devam ediyor.', { playerId: id });
}
