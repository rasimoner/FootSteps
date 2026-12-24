/* The player editor, under the settings: pick any player of the career and set him as you like, or make a new one and
   give him to a club. The form shows a draft; the career changes when it is saved (career.js). */
import { setModal } from '../../../core/state.js';
import { managedClubName } from '../../../core/clubs/clubs.js';
import { sessionRandom } from '../../../core/random.js';
import { defineActions } from '../../../ui/actions.js';
import { confirmGameDialog, showGameNotice } from '../../../ui/game-dialog.js';
import { $, decorateMainScreen, header } from '../app.js';
import { createPlayer, draftProblem, fittedTo, isClub, isNew, newDraft, openDraft, placeLabel, removalProblem, removePlayer, saveDraft } from './career.js';
import { changeDraft, valueIn } from './draft.js';
import { suggestFor } from './face-tab.js';
import { followFigure, isFigureLive, portrait, seeFor, showFigure } from './figure.js';
import { filled, form, headline, moves, panel } from './form.js';
import { listScreen, playerRows } from './list.js';

// fields that change what else can be chosen, so the tab is drawn again
const RESHAPING = ['pos', 'place', 'type', 'second', 'number', 'build', 'face', 'hair', 'hairColor', 'beard', 'browShape', 'eyes'];

const list = { place: null, query: '', notice: '' };
const PARTS = { headline, moves, portrait };
const view = { tab: 'who', faces: null, featuresOpen: false };
let draft = null, untouched = null, drawn = {};

export function playerEditorSetting() {
  return `<section class="card settings-players"><h2>Oyuncular</h2><p class=muted>İstediğin oyuncuyu değiştir ya da kendi oyuncunu oluşturup bir kulübe ekle.</p>`
    + `<div class=settings-backups><button class=secondary data-action="openPlayerList" data-size="sm">Oyuncu düzenle</button><button class=secondary data-action="newPlayer" data-size="sm">Yeni oyuncu</button></div></section>`;
}

const show = html => { $('#app').innerHTML = html; decorateMainScreen('home'); };

function showList() {
  draft = null;
  setModal('settings');
  list.place ??= managedClubName();
  show(listScreen(list));
  list.notice = '';
}

const offerFaces = () => { view.faces = suggestFor(draft, Math.floor(sessionRandom() * 2 ** 32)); };

// the faces he could have are only thought up once somebody wants to see them
function currentView() {
  if (view.tab === 'face' && !view.faces) offerFaces();
  view.featuresOpen = $('.editorfeatures')?.open ?? view.featuresOpen;
  return view;
}

function showForm() {
  drawn = {};
  const html = form(draft, currentView());
  show(`${header(['Oyuncular', 'openPlayerList'])}<main class=playereditor data-tab="${view.tab}">${html}</main>`);
  showFigure(draft);
}

function openForm(opened) {
  draft = untouched = opened;
  Object.assign(view, { tab: 'who', faces: null, featuresOpen: false });
  showForm();
}

// A part that still says the same is left alone: a picture drawn again would flicker under a moving slider. His
// portrait waits behind the living figure and need not follow it.
function redrawPart(name) {
  if (name === 'portrait' && isFigureLive()) return;
  const html = PARTS[name](draft);
  if (drawn[name] !== html) $(`.playereditor [data-part=${name}]`).innerHTML = drawn[name] = html;
}

const redrawPanel = () => { $('.editorpanel').innerHTML = panel(draft, currentView()); };

// what a change moved is shown at once, and the control under the finger is left alone
function followDraft() {
  Object.keys(PARTS).forEach(redrawPart);
  for (const input of document.querySelectorAll('.playereditor :is([type=range], [type=number])')) {
    const { field } = input.dataset, value = valueIn(draft, field);
    if (input !== document.activeElement || input.type === 'range') input.value = value;
    if (input.type === 'range') input.style.setProperty('--filled', filled(field, value));
  }
}

function setField(field, value) {
  draft = changeDraft(draft, field, value);
  if (field === 'place') draft = fittedTo(draft);
  if (!$('.playereditor')) return showForm();
  if (RESHAPING.includes(field)) redrawPanel();
  followDraft();
  followFigure(draft, field);
}

function openTab(name) {
  view.tab = name;
  const form = $('.playereditor');
  if (!form) return showForm();
  form.dataset.tab = name;
  for (const button of form.querySelectorAll('[role=tab]')) button.setAttribute('aria-selected', button.dataset.tab === name);
  redrawPanel();
  seeFor(name);
}

function otherFaces() {
  offerFaces();
  if ($('.playereditor')) redrawPanel(); else showForm();
}

function saveForm() {
  const problem = draftProblem(draft);
  if (problem) return showGameNotice(problem, 'Oyuncu kaydedilmedi');
  const { name, place } = draft;
  list.notice = isNew(draft) ? `${name} artık ${placeLabel(place)} kadrosunda.` : `${name} kaydedildi.`;
  Object.assign(list, { place, query: '' });
  if (isNew(draft)) createPlayer(draft); else saveDraft(draft);
  showList();
}

function leaveForm() {
  if (!draft || draft === untouched) return showList();
  return confirmGameDialog({ title: 'Değişiklikler kaydedilmedi', message: `${draft.name || 'Oyuncu'} için yaptığın değişiklikler silinsin mi?`, action: 'Sil ve çık' }, showList);
}

function askToRemove() {
  const { id, name } = draft, problem = removalProblem(id);
  if (problem) return showGameNotice(problem, 'Oyuncu silinmedi');
  return confirmGameDialog({ title: 'Oyuncuyu sil', message: `${name} kariyerden silinecek.`, action: 'Sil' }, () => {
    removePlayer(id);
    list.notice = `${name} silindi.`;
    showList();
  });
}

function search(changes) {
  Object.assign(list, changes);
  const rows = $('.editorlist');
  if (rows) rows.innerHTML = playerRows(list); else showList();
}

const startingClub = () => (list.place && isClub(list.place) ? list.place : managedClubName());

defineActions({
  openPlayerList: () => leaveForm(),
  leaveEditor: () => leaveForm(),
  editorPlace: (_data, element) => search({ place: element.value, query: '' }),
  editorQuery: (_data, element) => search({ query: element.value }),
  editPlayer: data => openForm(openDraft(data.id)),
  newPlayer: () => openForm(newDraft(startingClub())),
  anotherPlayer: () => openForm(newDraft(draft.place, draft.pos)),
  editorTab: data => openTab(data.tab),
  otherFaces: () => otherFaces(),
  setPlayerField: (data, element) => setField(data.field, data.value ?? element.value),
  saveEditedPlayer: () => saveForm(),
  deletePlayer: () => askToRemove(),
});

const LIVE = 'input[data-action=setPlayerField]:not([type=number]), input[data-action=editorQuery]';

// sliders, the name and the search answer while they are being used, not only when they are let go
export function installPlayerEditor() {
  if (typeof document === 'undefined' || !document.addEventListener) return;
  document.addEventListener('input', ({ target }) => {
    if (!target.matches?.(LIVE)) return;
    if (target.dataset.action === 'editorQuery') search({ query: target.value }); else setField(target.dataset.field, target.value);
  });
}
