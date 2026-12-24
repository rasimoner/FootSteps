/* The player editor's first screen: a club or list to look through, or a name to look for in all of them. */
import { escapeHTML } from '../../../core/engine/match-support.js';
import { bodyOf } from '../../../core/players/player-body.js';
import { managedClubName } from '../../../core/clubs/clubs.js';
import { playerPortrait } from '../../../ui/player-portrait.js';
import { header } from '../app.js';
import { isClub, placeLabel, places, playersAt } from './career.js';

const FEWEST_LETTERS = 2, MOST_FOUND = 30;

// typed without Turkish letters or accents a name is still found
const plain = text => text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');

function found(query) {
  const wanted = plain(query.trim()), everyone = places().flatMap(place => playersAt(place).map(player => ({ place, player })));
  return everyone.filter(({ player }) => plain(player.name).includes(wanted)).slice(0, MOST_FOUND);
}

const isSearch = query => query.trim().length >= FEWEST_LETTERS;

// the shirt he is shown in: his club's, or ours for someone on the transfer list or in the academy
export const shirtClub = place => (isClub(place) ? place : managedClubName());

function row({ place, player }, withPlace) {
  const facts = [player.pos ?? player.position, `${player.age} yaş`, `${bodyOf(player).height} cm`, ...(withPlace ? [placeLabel(place)] : [])];
  return `<button class=editorrow data-action="editPlayer" data-id="${escapeHTML(player.id)}">${playerPortrait(player, { size: 'sm', club: shirtClub(place) })}`
    + `<span><b>${escapeHTML(player.name)}</b><small>${facts.map(escapeHTML).join(' • ')}</small></span><em>${player.overall}</em></button>`;
}

export function playerRows({ place, query }) {
  const searching = isSearch(query), rows = searching ? found(query) : playersAt(place).map(player => ({ place, player }));
  return rows.length ? rows.map(entry => row(entry, searching)).join('') : '<p class=muted>Bu isimde bir oyuncu yok.</p>';
}

const option = (value, label, chosen) => `<option value="${escapeHTML(value)}"${value === chosen ? ' selected' : ''}>${escapeHTML(label)}</option>`;
export const options = (values, chosen, label = String) => values.map(value => option(value, label(value), chosen)).join('');

export function listScreen({ place, query, notice }) {
  return `${header(['Ayarlar', 'showSettings'])}<div class="row between"><h1>Oyuncular</h1><button data-action="newPlayer">Yeni oyuncu</button></div>`
    + `${notice ? `<p class=editornotice role=status>${escapeHTML(notice)}</p>` : ''}`
    + `<section class="card editorsearch"><label><span>Kulüp</span><select data-action="editorPlace">${options(places(), place, placeLabel)}</select></label>`
    + `<label><span>İsimle ara</span><input type=search data-action="editorQuery" value="${escapeHTML(query)}" placeholder="Bütün oyuncularda" autocomplete=off enterkeyhint=search></label></section>`
    + `<div class=editorlist>${playerRows({ place, query })}</div>`;
}
