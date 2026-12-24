/* The formation screen of the career: our eleven on the pitch, everybody else on the bench below it. It is used like the
   substitution screen of a match: a substitute is carried onto the man he replaces, or that man onto the bench
   (lineup-drag.js), or the two are picked by touch. Here the change is made at once and can be taken back the same way.
   A starter who is picked can also be told how to play, with the orders a match has for his role. */
import { S } from '../../core/state.js';
import { save } from '../../core/save.js';
import { orderBehind } from '../../core/engine/match-support.js';
import { roleAtSlot } from '../../core/match/career-match-state.js';
import { positionPenalty } from '../../core/match/lineup-geometry.js';
import { defineActions } from '../../ui/actions.js';
import { playerById, render } from './app.js';
import { orderChoices, orderNamed, orderNote, playerSheet } from './lineup-orders.js';
import { benchPlayer, carriedFrom, lineupBench, lineupGuide, lineupPitch, marksFit, nameTag, outOfPosition, pitchPlayer, roleTag } from './lineup-pitch.js';
import { SLOT_POS, openSlots } from './lineup-slots.js';

const elevenSize = 11, departed = ['Transfer oldu', 'Kirada'];
const idOf = ({ id }) => id;
const roleOf = ({ id }) => roleAtSlot(null, S.positions[id]);
const suits = (player, role) => positionPenalty(player, role) >= 1;
const isSlot = place => Object.hasOwn(SLOT_POS, place);

// who is picked, a starter by his id or an empty place by its slot, and what the last change was
let picked = {}, lastChange = '';
export function beginFormationVisit() { picked = {}; lastChange = ''; }

// the places left by starters who were sold or loaned
const emptyPlaces = () => openSlots(S.xi.map(id => S.positions[id])).slice(0, elevenSize - S.xi.length);
const givenOrder = player => orderBehind(S.instructions[player.id], roleOf(player));

function lineup() {
  const starters = S.xi.map(playerById), reserves = S.players.filter(({ id, status }) => !S.xi.includes(id) && !departed.includes(status));
  return { starters, reserves, places: emptyPlaces(), starter: starters.find(({ id }) => id === picked.starter), reserve: reserves.find(({ id }) => id === picked.reserve) };
}

function takenBy(role, { reserves, reserve }) {
  return carriedFrom('pitch', reserves.filter(player => suits(player, role)).map(idOf)) + marksFit(reserve && suits(reserve, role));
}

function starterOnPitch(player, line) {
  const role = roleOf(player);
  return pitchPlayer(player, { place: S.positions[player.id], position: roleTag(role, suits(player, role)), action: 'pickStarter', selected: player === line.starter,
    attributes: takenBy(role, line), note: orderNote(givenOrder(player), role) });
}

function emptyPlace(slot, line) {
  const [left, top] = SLOT_POS[slot], role = roleAtSlot(null, SLOT_POS[slot]);
  return `<button class=pc style="left:${left}%;top:${top}%" data-action="pickStarter" data-id="${slot}" aria-pressed=${slot === picked.starter} data-empty${takenBy(role, line)}>`
    + `<span class=portrait data-size=sm aria-hidden=true>+</span><span class=pcname><b>Boş yer</b><small>${role}</small></span></button>`;
}

function reserveOnBench(player, { starters, places, reserve }) {
  const fitting = [...starters.filter(starter => suits(player, roleOf(starter))).map(idOf), ...places.filter(slot => suits(player, roleAtSlot(null, SLOT_POS[slot])))];
  const waits = picked.starter !== undefined, fits = fitting.includes(picked.starter);
  return benchPlayer(player, { action: 'pickReserve', selected: player === reserve, attributes: carriedFrom('bench', fitting) + marksFit(fits), note: waits && !fits ? outOfPosition : '' });
}

function status({ starter, reserve, places }) {
  if (starter) return lineupGuide.onPitch(starter, roleOf(starter));
  if (isSlot(picked.starter)) return `Boş yer (${roleAtSlot(null, SLOT_POS[picked.starter])}): bir yedek seç.`;
  if (reserve) return lineupGuide.onBench(reserve);
  if (lastChange) return lastChange;
  return places.length ? 'Boş yer var: bir yedeği oraya sürükle.' : lineupGuide.start;
}

function sheetOf(player) {
  return playerSheet(player, { place: S.positions[player.id], facts: `${player.pos} • OVR ${player.overall} • Moral ${player.morale}`, close: 'letGo',
    content: orderChoices(player, { role: roleOf(player), given: givenOrder(player), action: 'giveOrder' }) });
}

export function formationScreen() {
  const line = lineup(), { starters, reserves, places, starter } = line;
  return `<section class="lineupscreen formation" data-drop="changeStarter" aria-label="Saha ve diziliş">`
    + `<div class="row between"><h1>Saha & Diziliş</h1>${S.event?.kind === 'matchday' ? '<button class=goldbtn data-action="startMatch">Maça Geç</button>' : ''}</div>`
    + `<p role=status>${status(line)}</p>`
    + lineupPitch([...starters.map(player => starterOnPitch(player, line)), ...places.map(slot => emptyPlace(slot, line))], starter && sheetOf(starter))
    + lineupBench(reserves.map(player => reserveOnBench(player, line)))
    + `<div class="card lineupplan"><span class=pill>${S.plan.mentality}</span><span class=pill>${S.plan.press} pres</span></div></section>`;
}

// Whoever is picked first waits for the other; a second touch lets go of him.
function pick(side, who) {
  picked = picked[side] === who ? {} : { ...picked, [side]: who };
  lastChange = '';
  if (picked.starter === undefined || picked.reserve === undefined) return render();
  changeStarter(picked.starter, picked.reserve);
}

function toldChange(incoming, leaving, role) {
  const change = leaving ? `${nameTag(incoming)} girdi, ${nameTag(leaving)} yedeğe geçti.` : `${nameTag(incoming)} sahaya girdi.`;
  return suits(incoming, role) ? change : `${change} ⚠ Mevki dışı`;
}

function changeStarter(place, reserveId) {
  const leaving = isSlot(place) ? null : playerById(place), incoming = playerById(reserveId), spot = leaving ? S.positions[place] : SLOT_POS[place];
  if (leaving) S.xi[S.xi.indexOf(place)] = reserveId;
  else S.xi.push(reserveId);
  delete S.positions[place];
  S.positions[reserveId] = [...spot];
  S.history.push(leaving ? `İlk 11 değişikliği: ${incoming.name}, ${leaving.name} yerine.` : `İlk 11 değişikliği: ${incoming.name} boş yere geçti.`);
  picked = {};
  lastChange = toldChange(incoming, leaving, roleAtSlot(null, spot));
  save();
  render();
}

function giveOrder(id, key) {
  const player = playerById(id), { label } = orderNamed(key, roleOf(player));
  S.instructions[id] = label;
  S.history.push(`${player.name} oyuncu talimatı: ${label}.`);
  save();
  render();
}

const placeNamed = id => (isSlot(id) ? id : Number(id));
defineActions({
  pickStarter: ({ id }) => pick('starter', placeNamed(id)),
  pickReserve: ({ id }) => pick('reserve', Number(id)),
  changeStarter: ({ outId, inId }) => changeStarter(placeNamed(outId), Number(inId)),
  giveOrder: ({ id, key }) => giveOrder(Number(id), key),
  letGo: () => { beginFormationVisit(); render(); },
});
