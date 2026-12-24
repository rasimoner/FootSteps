/* The player editor's form as HTML: who he is, how he looks and what he can do, one tab each, below the man himself. */
import PLAYER_BODIES from '../../../data/player-bodies.json';
import PLAYER_DATA from '../../../data/players.json';
import PLAYER_EDITOR from '../../../data/player-editor.json';
import PLAYER_FACES from '../../../data/player-faces.json';
import { escapeHTML } from '../../../core/engine/match-support.js';
import { allTeams } from '../../../core/league/league.js';
import { managedClubName } from '../../../core/clubs/clubs.js';
import { attributesOf, typesFor } from '../../../core/players/player-abilities.js';
import { bodyLabel } from '../../../core/players/player-body.js';
import { SKILL_NAMES } from '../../../core/players/move-names.js';
import { KEEPER_ATTRS, PLAYER_TYPES } from '../../../core/players/player-profiles.js';
import { playerPortrait } from '../../../ui/player-portrait.js';
import { listStars, recordMoves } from '../app.js';
import { freeNumbers, isNew, placeLabel, wasCreated } from './career.js';
import { positionText, rangeOf, valueIn } from './draft.js';
import { options, shirtClub } from './list.js';

export const TABS = { who: 'Kimlik', looks: 'Görünüm', skills: 'Yetenek' };
const UNITS = { height: 'cm', weight: 'kg' };
const KEEPER_GROUP = ['Kalecilik', [['reflexes', 'Refleks'], ['handling', 'Top tutma'], ['oneOnOne', 'Birebir']]];

const field = (label, control) => `<label class=editorfield><span>${label}</span>${control}</label>`;
const select = (name, choices) => `<select data-action="setPlayerField" data-field="${name}">${choices}</select>`;

// a slider to feel for a value and a box to type it exactly
function slider(draft, name, label) {
  const [lowest, highest] = rangeOf(name), value = valueIn(draft, name), wiring = `min=${lowest} max=${highest} value=${value} data-action="setPlayerField" data-field="${name}"`;
  return `<div class=editorslider><span>${label}</span><input type=range ${wiring} aria-label="${label}" style="--filled:${filled(name, value)}">`
    + `<span class=editornumber><input type=number inputmode=numeric ${wiring} aria-label="${label}${UNITS[name] ? `, ${UNITS[name]}` : ''}">${UNITS[name] ? `<i>${UNITS[name]}</i>` : ''}</span></div>`;
}

export function filled(name, value) {
  const [lowest, highest] = rangeOf(name);
  return `${Math.round((value - lowest) / (highest - lowest) * 100)}%`;
}

function chips(name, choices, chosen) {
  return `<div class=editorchips>${choices.map(([value, label]) =>
    `<button type=button aria-pressed=${value === chosen} data-action="setPlayerField" data-field="${name}" data-value="${value}">${label}</button>`).join('')}</div>`;
}

const group = (title, body) => `<div class=editorgroup><h3>${title}</h3>${body}</div>`;

function whoTab(draft) {
  const { pos, second } = draft, ours = draft.place === managedClubName(), numbers = freeNumbers(draft);
  const others = PLAYER_EDITOR.positions.filter(position => position !== pos && position !== 'GK');
  return `${isNew(draft) ? field('Kulüp', select('place', options(allTeams(), draft.place))) : ''}`
    + field('Ad soyad', `<input type=text data-action="setPlayerField" data-field=name value="${escapeHTML(draft.name)}" maxlength=${PLAYER_EDITOR.nameLength} autocomplete=off autocapitalize=words spellcheck=false>`)
    + slider(draft, 'age', 'Yaş')
    + group('Mevki', chips('pos', PLAYER_EDITOR.positions.map(position => [position, position]), pos))
    // only our own players are fielded in more than one position
    + (ours && pos !== 'GK' ? field('İkinci mevki', select('second', options(['', ...others], second, value => value || 'Yok'))) : '')
    + (numbers.length ? field('Forma numarası', select('number', options(numbers, draft.number))) : '')
    + (wasCreated(draft) ? '<button type=button class="ghost editordelete" data-action="deletePlayer">Oyuncuyu sil</button>' : '');
}

function looksTab(draft) {
  const club = shirtClub(draft.place), faces = PLAYER_FACES.faces.map((_look, face) => face);
  return slider(draft, 'height', 'Boy') + slider(draft, 'weight', 'Kilo')
    + group('Yapı', chips('build', PLAYER_BODIES.builds.map(({ id, label }) => [id, label]), draft.body.build))
    + group('Yüz', `<div class=editorfaces>${faces.map(face =>
      `<button type=button aria-label="Yüz ${face + 1}" aria-pressed=${face === draft.face} data-action="setPlayerField" data-field=face data-value=${face}>${playerPortrait({ face, pos: draft.pos }, { size: 'sm', club })}</button>`).join('')}</div>`);
}

function skillsTab(draft) {
  const groups = attributesOf(draft.pos).includes(KEEPER_ATTRS[0]) ? [KEEPER_GROUP, ...PLAYER_DATA.attributeGroups] : PLAYER_DATA.attributeGroups;
  return slider(draft, 'overall', 'Genel güç (OVR)') + slider(draft, 'potential', 'Potansiyel (POT)')
    + group('Oyuncu tipi', chips('type', typesFor(draft.pos).map(type => [type, PLAYER_TYPES[type].label]), draft.abilities.type))
    + groups.map(([title, attributes]) => group(title, attributes.map(([name, label]) => slider(draft, name, label)).join(''))).join('');
}

export const panel = (draft, tab) => ({ who: whoTab, looks: looksTab, skills: skillsTab })[tab](draft);

// his stars, and the moves he could make with these abilities
export function moves({ pos, abilities }) {
  const { overall, attributes } = abilities, skill = recordMoves({ pos, overall, ...attributes, shooting: attributes.finishing });
  return `${listStars(skill)}${skill.moves.length ? `<p class=muted>${skill.moves.map(move => SKILL_NAMES[move] ?? move).join(', ')}</p>` : ''}`;
}

export function portrait(draft) { return playerPortrait(draft, { size: 'lg', club: shirtClub(draft.place) }); }

export function headline(draft) {
  const { overall, potential, type } = draft.abilities;
  return `<small>${[...(isNew(draft) ? ['YENİ OYUNCU'] : []), positionText(draft), `${draft.age} yaş`, ...(isNew(draft) ? [] : [escapeHTML(placeLabel(draft.place))])].join(' • ')}</small>`
    + `<h1>${draft.number ? `<span class=shirtno>${draft.number}</span> ` : ''}${escapeHTML(draft.name || 'İsimsiz')}</h1>`
    + `<p><b>${PLAYER_TYPES[type].label}</b> • <span class=nowrap>OVR ${overall} • POT ${potential}</span></p><p class=bodyline>${bodyLabel(draft)}</p>`;
}

const tabs = open => Object.entries(TABS).map(([tab, label]) => `<button type=button role=tab aria-selected=${tab === open} data-action="editorTab" data-tab="${tab}">${label}</button>`).join('');

export function form(draft, tab) {
  return `<section class="card profilehero editorhero"><div class=profilehead><div data-part=headline>${headline(draft)}</div><div data-part=portrait>${portrait(draft)}</div></div><div data-part=moves>${moves(draft)}</div>`
    + `${isNew(draft) ? '<button type=button class=secondary data-action="anotherPlayer">Başka biri öner</button>' : ''}</section>`
    + `<section class="card editorform"><div class=editortabs role=tablist>${tabs(tab)}</div><div class=editorpanel>${panel(draft, tab)}</div></section>`
    + `<div class=editoractions><button type=button class=secondary data-size=md data-action="leaveEditor">Vazgeç</button>`
    + `<button type=button data-size=md data-action="saveEditedPlayer">${isNew(draft) ? 'Kulübe ekle' : 'Kaydet'}</button></div>`;
}
