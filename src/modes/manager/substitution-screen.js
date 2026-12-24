/* The substitution screen: our side as it stands on the pitch, the bench below it. A substitute is carried onto the man
   he comes on for, or that man onto the bench (substitution-drag.js); picking the two by touch, in either order, asks
   for the same change. It is made at the next stoppage. */
import { M, S } from '../../core/state.js';
import { escapeHTML } from '../../core/engine/match-support.js';
import { matchClock } from '../../core/engine/live-match.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { playerPortrait } from '../../ui/player-portrait.js';
import { fitnessMark, lineupPitch, pitchPlayer, shirtName } from './lineup-pitch.js';

const requested = () => M.simulation?.commands.substitutions ?? [];
const isWaiting = ({ id }) => requested().some(({ outId, player }) => outId === id || player.id === id);
const suits = (substitute, outgoing) => positionPenalty(substitute, M.matchRoles[outgoing.id]) >= 1;
// a match saved by an older release can lack the place of a player
const placeOf = id => M.matchPositions?.[id] ?? S.positions[id] ?? [50, 50];
const note = text => `<em>${escapeHTML(text)}</em>`;

// an injured player goes off before anyone else can
function canGoOff(player) {
  const injured = M.requiredSubstitution?.playerId;
  return !isWaiting(player) && (!M.active.includes(injured) || player.id === injured);
}

// what the drag reads: the side he is carried from, and whom he suits on the other
const carriedFrom = (side, suited) => ` data-carry="${side}" data-suits="${suited.map(({ id }) => id).join(' ')}"`;

function playerOnPitch(player, { outgoing, incoming, bench }) {
  const coming = requested().find(({ outId }) => outId === player.id)?.player.id, replacement = bench.find(({ id }) => id === coming);
  const carry = canGoOff(player) ? carriedFrom('pitch', bench.filter(substitute => !isWaiting(substitute) && suits(substitute, player))) : '';
  return pitchPlayer(player, { place: placeOf(player.id), position: M.matchRoles[player.id], action: 'subOut', selected: player.id === outgoing?.id,
    attributes: carry + (incoming && suits(incoming, player) ? ' data-fits' : ''), note: replacement ? note(`⇄ ${shirtName(replacement.name)}`) : '' });
}

function benchNote(player, outgoing) {
  if (isWaiting(player)) return note('Girecek');
  return outgoing && !suits(player, outgoing) ? '<em title="Pozisyon uyumsuzluğu">⚠ Mevki dışı</em>' : '';
}

function playerOnBench(player, { outgoing, incoming, onPitch }) {
  const carry = isWaiting(player) ? '' : carriedFrom('bench', onPitch.filter(man => canGoOff(man) && suits(player, man)));
  return `<button class="secondary benchplayer"${carry}${outgoing && suits(player, outgoing) ? ' data-fits' : ''} aria-pressed=${player.id === incoming?.id} `
    + `data-action="doSub" data-id="${player.id}">${playerPortrait(player, { size: 'sm' })}`
    + `<b>${escapeHTML(shirtName(player.name))}</b><small>${player.pos}</small><small>${fitnessMark(player)}</small>${benchNote(player, outgoing)}</button>`;
}

function instruction(outgoing, incoming) {
  const named = (player, position) => `<b>${escapeHTML(shirtName(player.name))}</b> (${position})`;
  if (outgoing) return `${named(outgoing, M.matchRoles[outgoing.id])} çıkıyor. Şimdi gireni yedeklerden seç.`;
  if (incoming) return `${named(incoming, incoming.pos)} giriyor. Şimdi çıkacak oyuncuyu seç.`;
  return 'Yedeği, çıkacak oyuncunun üstüne sürükle.';
}

export function substitutionScreen({ onPitch, bench, outgoing, incoming }) {
  const change = { onPitch, bench, outgoing, incoming };
  return `<section class="playerorderoverlay substitution" role=dialog aria-modal=true aria-label="Oyuncu değişikliği">`
    + `<div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div>`
    + `<h1>Oyuncu Değişikliği</h1><p role=status>${instruction(outgoing, incoming)}</p>`
    + lineupPitch(onPitch.map(player => playerOnPitch(player, change)))
    + `<div class=card><h3>Yedekler</h3><div class=bench>${bench.map(player => playerOnBench(player, change)).join('') || '<p>Uygun yedek oyuncu yok.</p>'}</div></div></section>`;
}
