/* The substitution screen: our side as it stands on the pitch, the bench below it. Who is picked on the pitch goes
   off, who is then picked on the bench comes on in his place at the next stoppage. */
import { M, S } from '../../core/state.js';
import { escapeHTML } from '../../core/engine/match-support.js';
import { matchClock } from '../../core/engine/live-match.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { playerPortrait } from '../../ui/player-portrait.js';
import { fitnessMark, lineupPitch, pitchPlayer, shirtName } from './lineup-pitch.js';

const requested = () => M.simulation?.commands.substitutions ?? [];
// a match saved by an older release can lack the place of a player
const placeOf = id => M.matchPositions?.[id] ?? S.positions[id] ?? [50, 50];
const note = text => `<em>${escapeHTML(text)}</em>`;

function playerOnPitch(player, { outgoing, bench }) {
  const incoming = requested().find(({ outId }) => outId === player.id)?.player.id;
  const replacement = incoming !== undefined && bench.find(({ id }) => id === incoming);
  return pitchPlayer(player, { place: placeOf(player.id), position: M.matchRoles[player.id], action: 'subOut', selected: player.id === outgoing?.id,
    note: replacement ? note(`⇄ ${shirtName(replacement.name)}`) : '' });
}

const suits = (player, outgoing) => positionPenalty(player, M.matchRoles[outgoing.id]) >= 1;

function benchNote(player, outgoing) {
  if (requested().some(command => command.player.id === player.id)) return note('Girecek');
  return outgoing && !suits(player, outgoing) ? '<em title="Pozisyon uyumsuzluğu">⚠ Mevki dışı</em>' : '';
}

function playerOnBench(player, outgoing) {
  const fits = outgoing && suits(player, outgoing) ? ' data-fits' : '';
  return `<button class="secondary benchplayer"${fits} ${outgoing ? '' : 'disabled'} data-action="doSub" data-id="${player.id}">${playerPortrait(player, { size: 'sm' })}`
    + `<b>${escapeHTML(shirtName(player.name))}</b><small>${player.pos}</small><small>${fitnessMark(player)}</small>${benchNote(player, outgoing)}</button>`;
}

function instruction(outgoing) {
  if (!outgoing) return 'Önce çıkacak oyuncuyu seç.';
  return `<b>${escapeHTML(shirtName(outgoing.name))}</b> (${M.matchRoles[outgoing.id]}) çıkıyor. Şimdi gireni yedeklerden seç.`;
}

export function substitutionScreen({ onPitch, bench, outgoing }) {
  return `<section class="playerorderoverlay substitution" role=dialog aria-modal=true aria-label="Oyuncu değişikliği">`
    + `<div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div>`
    + `<h1>Oyuncu Değişikliği</h1><p role=status>${instruction(outgoing)}</p>`
    + lineupPitch(onPitch.map(player => playerOnPitch(player, { outgoing, bench })))
    + `<div class=card><h3>Yedekler</h3><div class=bench>${bench.map(player => playerOnBench(player, outgoing)).join('') || '<p>Uygun yedek oyuncu yok.</p>'}</div></div></section>`;
}
