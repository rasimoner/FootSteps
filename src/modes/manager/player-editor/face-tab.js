/* The face tab of the player editor: faces to choose from, and every part of one by itself. */
import PLAYER_EDITOR from '../../../data/player-editor.json';
import FACE_COLORS from '../../../data/face-colors.json';
import { suggestedFaces } from '../../../core/players/player-faces.js';
import { playerPortrait } from '../../../ui/player-portrait.js';
import { valueIn } from './draft.js';
import { shirtClub } from './list.js';

const { face: FACE } = PLAYER_EDITOR;

export const suggestFor = (draft, seed) => [draft.face, ...suggestedFaces(draft, { count: FACE.suggestions, seed })];

const setting = (field, value, pressed) => `type=button aria-pressed=${pressed} data-action="setPlayerField" data-field="${field}" data-value="${value}"`;

function choices(draft, field) {
  const chosen = valueIn(draft, field);
  return `<div class=editorchips>${Object.entries(FACE[field]).map(([value, label]) => `<button ${setting(field, value, value === chosen)}>${label}</button>`).join('')}</div>`;
}

function swatches(draft, field) {
  const chosen = valueIn(draft, field), colors = FACE_COLORS[field === 'eyes' ? 'eyes' : 'hair'];
  return `<div class=editorswatches>${Object.entries(FACE[field]).map(([value, label]) =>
    `<button ${setting(field, value, value === chosen)} aria-label="${label}" title="${label}" style="--swatch:${colors[value]}"></button>`).join('')}</div>`;
}

function sliders(draft, labels) {
  return Object.entries(labels).map(([field, label]) => {
    const value = valueIn(draft, field);
    return `<label class="editorslider facial"><span>${label}</span><input type=range min=0 max=100 value=${value} data-action="setPlayerField" data-field="${field}" style="--filled:${value}%"></label>`;
  }).join('');
}

const suggestions = (draft, faces) => `<div class=editorfaces>${faces.map((face, place) =>
  `<button ${setting('face', face, face === draft.face)} aria-label="${place ? `Öneri ${place}` : 'İlk yüzü'}">${playerPortrait({ ...draft, face }, { size: 'sm', club: shirtClub(draft.place) })}</button>`).join('')}</div>`
  + '<button type=button class=secondary data-size=sm data-action="otherFaces">Başka yüzler öner</button>';

const group = (title, body) => `<div class=editorgroup><h3>${title}</h3>${body}</div>`;

export function faceTab(draft, { faces, featuresOpen }) {
  return group('Yüz', suggestions(draft, faces)) + group('Saç', choices(draft, 'hair')) + group('Saç rengi', swatches(draft, 'hairColor'))
    + group('Sakal', choices(draft, 'beard')) + group('Kaş', choices(draft, 'browShape')) + group('Göz rengi', swatches(draft, 'eyes'))
    + group('Ten', sliders(draft, FACE.skin))
    + `<details class=editorfeatures data-features${featuresOpen ? ' open' : ''}><summary>Yüz hatları</summary><div class=editorgroup>${sliders(draft, FACE.features)}</div></details>`;
}
