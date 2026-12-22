import { M } from '../state.js';
import { opponentPlayer } from '../league/opponents-v731.js';
import { beginMatchOverlay, escapeHTML } from '../engine/match-support.js';
import { matchClock } from '../engine/live-match.js';

export function openOpponentPlayer(id) {
  const player = opponentPlayer(id);
  if (!M || !player) return;
  beginMatchOverlay();
  document.querySelector('#app').innerHTML = `<section class=playerorderoverlay role=dialog aria-modal=true aria-label="Rakip oyuncu bilgisi"><div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()}</span></div><div class=playerhero><small>${escapeHTML(M.userHome ? M.away : M.home)}</small><h1>${escapeHTML(player.name)}</h1><p>${player.position} • OVR ${player.overall}<br>Yaş ${player.age} • Fitness %${Math.round(player.fitness)}<br>Hız ${player.pace} • Pas ${player.passing} • Top sürme ${player.dribbling}</p></div></section>`;
}
