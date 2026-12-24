/* The substitution screen of a match: our side as it stands on the pitch, the bench below it. It is used like the
   formation screen of the career: a substitute is carried onto the man he comes on for, or that man onto the bench
   (lineup-drag.js), or the two are picked by touch, and a man who is picked on the pitch can be told how to play. A
   change is made at the next stoppage, at once when the game stands still; until then it can be taken back. */
import { M, S } from '../../core/state.js';
import { save } from '../../core/save.js';
import { queueExperimentalSubstitution, withdrawExperimentalSubstitution } from '../../core/engine/experimental-match.js';
import { matchClock } from '../../core/engine/live-match.js';
import { beginMatchOverlay, finite, orderKey } from '../../core/engine/match-support.js';
import { eligibleSubstitutes } from '../../core/match/career-substitution.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { defineActions } from '../../ui/actions.js';
import { confirmGameDialog, showGameNotice } from '../../ui/game-dialog.js';
import { $, playerById } from './app.js';
import { orderChoices, orderNote, playerSheet } from './lineup-orders.js';
import { benchPlayer, carriedFrom, lineupBench, lineupGuide, lineupPitch, marksFit, nameTag, outOfPosition, pitchPlayer, playerNote, roleTag, shirtName } from './lineup-pitch.js';
import { closeMatchOverlay } from './match-panel.js';
import { orderInMatch } from './match-orders.js';

// who is picked: the one to go off, and the one to come on while nobody is picked to go off; and what was done last
export let subOut = null;
let subIn = null, lastChange = '';
export function setSubOut(id) { return subOut = id; }
export function beginSubstitutionVisit() { subOut = subIn = null; lastChange = ''; }

const idOf = ({ id }) => id;
const waitingChange = id => M.simulation?.commands.substitutions.find(({ outId, player }) => outId === id || player.id === id);
const isFree = ({ id }) => !waitingChange(id);
const roleOf = ({ id }) => M.matchRoles[id];
const suits = (player, role) => positionPenalty(player, role) >= 1;
// a match saved by an older release can lack the place of a player
const placeOf = ({ id }) => M.matchPositions?.[id] ?? S.positions[id] ?? [50, 50];

// injured: the man who has to go off before anyone else can
function lineup() {
  const onPitch = S.players.filter(({ id }) => M.active.includes(id)), bench = eligibleSubstitutes();
  const injured = onPitch.find(({ id }) => id === M.requiredSubstitution?.playerId);
  return { onPitch, bench, injured, outgoing: injured ?? onPitch.find(({ id }) => id === subOut), incoming: bench.find(({ id }) => id === subIn) };
}
const canGoOff = (player, { injured }) => isFree(player) && (!injured || player === injured);

function playerOnPitch(player, line) {
  const role = roleOf(player), isOpen = canGoOff(player, line), suited = line.bench.filter(substitute => isFree(substitute) && suits(substitute, role));
  const coming = playerById(waitingChange(player.id)?.player.id);
  return pitchPlayer(player, { place: placeOf(player), position: roleTag(role, suits(player, role)), action: 'subOut', selected: player === line.outgoing,
    attributes: isOpen ? carriedFrom('pitch', suited.map(idOf)) + marksFit(suited.includes(line.incoming)) : '',
    note: coming ? playerNote(`⇄ ${shirtName(coming.name)}`) : orderNote(orderKey(player), role) });
}

function playerOnBench(player, line) {
  const { onPitch, outgoing, incoming } = line, isAsked = outgoing && isFree(outgoing), fits = isAsked && suits(player, roleOf(outgoing));
  if (!isFree(player)) return benchPlayer(player, { action: 'doSub', selected: false, note: playerNote('Girecek') });
  const suited = onPitch.filter(man => canGoOff(man, line) && suits(player, roleOf(man)));
  return benchPlayer(player, { action: 'doSub', selected: player === incoming, attributes: carriedFrom('bench', suited.map(idOf)) + marksFit(fits), note: isAsked && !fits ? outOfPosition : '' });
}

function toldChange({ leaving, coming, waits }) {
  return waits ? `İlk duruşta ${nameTag(coming)} girecek, ${nameTag(leaving)} çıkacak.` : `${nameTag(coming)} girdi, ${nameTag(leaving)} çıktı.`;
}

function status({ outgoing, incoming, injured }) {
  if (injured) return `${nameTag(injured)} sakatlandı. Yerine gireni yedeklerden seç.`;
  const change = outgoing && waitingChange(outgoing.id);
  if (change) return toldChange({ leaving: outgoing, coming: playerById(change.player.id), waits: true });
  if (outgoing) return lineupGuide.onPitch(outgoing, roleOf(outgoing));
  if (incoming) return lineupGuide.onBench(incoming);
  return lastChange || lineupGuide.start;
}

function sheetOf(player) {
  const content = isFree(player) ? orderChoices(player, { role: roleOf(player), given: orderKey(player), action: 'giveMatchOrder' })
    : `<div class="choicechips orderchoices"><button data-action="takeBackChange" data-id="${player.id}">Değişikliği geri al</button></div>`;
  return playerSheet(player, { place: placeOf(player), content, close: 'letGoInMatch',
    facts: `${player.pos} • OVR ${player.overall} • Puan ${finite(M.playerStats[player.id]?.rating, 6.5).toFixed(1)}` });
}

function substitutionScreen(line) {
  const { onPitch, bench, outgoing, injured } = line;
  return `<section class="playerorderoverlay substitution lineupscreen" data-drop="dropSub" role=dialog aria-modal=true aria-label="Oyuncu değişikliği">`
    + `<div class=playerorderhead><button class=ghost data-action="closeMatchOverlay">‹ Maça dön</button><span>⏸ ${matchClock()} • ${M.hg}–${M.ag}</span></div>`
    + `<h1>Oyuncu Değişikliği</h1><p role=status>${status(line)}</p>`
    + lineupPitch(onPitch.map(player => playerOnPitch(player, line)), outgoing && !injured ? sheetOf(outgoing) : '')
    + lineupBench(bench.map(player => playerOnBench(player, line))) + '</section>';
}

export function subUI() {
  if (!M || M.finished) return;
  beginMatchOverlay();
  const line = lineup();
  subOut = line.outgoing?.id ?? null;
  subIn = line.incoming?.id ?? null;
  $('#app').innerHTML = substitutionScreen(line);
}

/* With both known the change is asked for. Refused, the one on the pitch stays picked. */
function pick(outgoing, incoming) {
  const isAsked = outgoing !== null && incoming !== null;
  subOut = outgoing;
  subIn = isAsked ? null : incoming;
  lastChange = '';
  subUI();
  if (isAsked) doSub(incoming, undefined, () => tellChange(outgoing, incoming));
}

// Whoever is picked first waits for the other; a second touch lets go of him. A change that waits is opened by either.
function pickOnPitch(id) {
  if (id === subOut) return pick(null, null);
  pick(id, waitingChange(id) ? null : subIn);
}
function pickOnBench(id) {
  if (id === subIn) return pick(null, null);
  const change = waitingChange(id);
  if (change) return pick(change.outId, null);
  pick(waitingChange(subOut) ? null : subOut, id);
}

function tellChange(outId, inId) {
  const [leaving, coming] = [playerById(outId), playerById(inId)];
  lastChange = toldChange({ leaving, coming, waits: !!waitingChange(outId) }) + (suits(coming, roleOf(leaving)) ? '' : ' ⚠ Mevki dışı');
  subUI();
}

function takeBackChange(outId) {
  withdrawExperimentalSubstitution(outId);
  beginSubstitutionVisit();
  lastChange = `${nameTag(playerById(outId))} sahada kalıyor, değişiklik geri alındı.`;
  save();
  subUI();
}

function confirmMisfit({ incoming, role, fit }, onAccepted) {
  const message = `${incoming.name} (${incoming.pos}), ${role} rolüne tam uyumlu değil. Tahmini performans etkisi -%${Math.round((1 - fit) * 100)}.`;
  return confirmGameDialog({ title: 'Pozisyon uyumu', message, action: 'Yine de oynat', fallbackMessage: `${message} YİNE DE OYNAT?` }, onAccepted);
}

/* The one picked to go off (subOut) is replaced; onAccepted: what follows on the screen, unless told the match itself. */
export function doSub(id, approvedOutId, onAccepted = closeMatchOverlay) {
  if (!M || M.finished) return false;
  const incoming = eligibleSubstitutes().find(player => player.id === id);
  if (!M.active.includes(subOut)) { showGameNotice('Önce çıkacak oyuncuyu seç.'); return false; }
  if (!incoming) return false;
  const role = M.matchRoles[subOut], fit = positionPenalty(incoming, role), outId = subOut;
  if (fit < 1 && approvedOutId !== outId) return confirmMisfit({ incoming, role, fit }, () => doSub(id, outId, onAccepted));
  if (waitingChange(outId) || waitingChange(id)) { showGameNotice('Bu oyuncunun değişikliği ilk oyun duruşunu bekliyor.'); return false; }
  queueExperimentalSubstitution({ outId, inId: id });
  subOut = null;
  save();
  onAccepted();
  return true;
}

defineActions({
  subUI: () => { beginSubstitutionVisit(); subUI(); },
  changeMatchPlayer: ({ id }) => { beginSubstitutionVisit(); pick(Number(id), null); },
  subOut: ({ id }) => pickOnPitch(Number(id)),
  doSub: ({ id }) => pickOnBench(Number(id)),
  dropSub: ({ outId, inId }) => pick(Number(outId), Number(inId)),
  giveMatchOrder: ({ id, key }) => { orderInMatch(Number(id), key); subUI(); },
  takeBackChange: ({ id }) => takeBackChange(Number(id)),
  letGoInMatch: () => pick(null, null),
});
