/* The substitution screen: our side as it stands on the pitch, the bench below it. A substitute is carried onto the man
   he comes on for, or that man onto the bench (lineup-drag.js); picking the two by touch, in either order, asks for the
   same change. It is made at the next stoppage. */
import { M, S } from '../../core/state.js';
import { matchClock } from '../../core/engine/live-match.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { benchPlayer, carriedFrom, lineupBench, lineupPitch, marksFit, nameTag, outOfPosition, pitchPlayer, playerNote, shirtName } from './lineup-pitch.js';

const requested = () => M.simulation?.commands.substitutions ?? [];
const isWaiting = ({ id }) => requested().some(({ outId, player }) => outId === id || player.id === id);
const suits = (substitute, outgoing) => positionPenalty(substitute, M.matchRoles[outgoing.id]) >= 1;
const idOf = ({ id }) => id;
// a match saved by an older release can lack the place of a player
const placeOf = id => M.matchPositions?.[id] ?? S.positions[id] ?? [50, 50];

// an injured player goes off before anyone else can
function canGoOff(player) {
  const injured = M.requiredSubstitution?.playerId;
  return !isWaiting(player) && (!M.active.includes(injured) || player.id === injured);
}

function playerOnPitch(player, { outgoing, incoming, bench }) {
  const coming = requested().find(({ outId }) => outId === player.id)?.player.id, replacement = bench.find(({ id }) => id === coming);
  const carry = canGoOff(player) ? carriedFrom('pitch', bench.filter(substitute => !isWaiting(substitute) && suits(substitute, player)).map(idOf)) : '';
  return pitchPlayer(player, { place: placeOf(player.id), position: M.matchRoles[player.id], action: 'subOut', selected: player.id === outgoing?.id,
    attributes: carry + marksFit(incoming && suits(incoming, player)), note: replacement ? playerNote(`⇄ ${shirtName(replacement.name)}`) : '' });
}

function benchNote(player, outgoing) {
  if (isWaiting(player)) return playerNote('Girecek');
  return outgoing && !suits(player, outgoing) ? outOfPosition : '';
}

function playerOnBench(player, { outgoing, incoming, onPitch }) {
  const carry = isWaiting(player) ? '' : carriedFrom('bench', onPitch.filter(man => canGoOff(man) && suits(player, man)).map(idOf));
  return benchPlayer(player, { action: 'doSub', selected: player.id === incoming?.id, attributes: carry + marksFit(outgoing && suits(player, outgoing)), note: benchNote(player, outgoing) });
}

function instruction(outgoing, incoming) {
  if (outgoing) return `${nameTag(outgoing)} (${M.matchRoles[outgoing.id]}) çıkıyor. Şimdi gireni yedeklerden seç.`;
  if (incoming) return `${nameTag(incoming)} (${incoming.pos}) giriyor. Şimdi çıkacak oyuncuyu seç.`;
  return 'Yedeği, çıkacak oyuncunun üstüne sürükle.';
}

export function substitutionScreen({ onPitch, bench, outgoing, incoming }) {
  const change = { onPitch, bench, outgoing, incoming };
  return `<section class="playerorderoverlay substitution lineupscreen" data-drop="dropSub" role=dialog aria-modal=true aria-label="Oyuncu değişikliği">`
    + `<div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div>`
    + `<h1>Oyuncu Değişikliği</h1><p role=status>${instruction(outgoing, incoming)}</p>`
    + lineupPitch(onPitch.map(player => playerOnPitch(player, change)))
    + lineupBench(bench.map(player => playerOnBench(player, change))) + '</section>';
}
