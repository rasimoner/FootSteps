/* The man himself beside his form: the footballer of the match, drawn live and turned with a finger
   (core/presentation/scenes/player-mirror.js). Until he is there, and on a device that cannot draw him, his portrait
   stands in his place. */
import PLAYER_MIRROR from '../../../data/player-mirror.json';
import { managedClubName, resolveClubIdentity } from '../../../core/clubs/clubs.js';
import { isFacePart } from '../../../core/players/face-edit.js';
import { wornFace } from '../../../core/players/face-look.js';
import { shirtCrest } from '../../../core/presentation/sim/career-scene-teams.js';
import { defineActions } from '../../../ui/actions.js';
import { playerPortrait, shirtOf } from '../../../ui/player-portrait.js';
import { $ } from '../app.js';
import { shirtClub } from './list.js';

const VIEWS = { whole: 'Boy', face: 'Yüz', back: 'Sırt' };
// what is being changed is what should be seen
const SEEN_FROM = { body: 'whole', face: 'face', height: 'whole', weight: 'whole', build: 'whole', pos: 'whole', place: 'whole', name: 'back', number: 'back' };
const RADIANS_PER_PIXEL = .012;

const { marks, views: { whole } } = PLAYER_MIRROR;
const markAt = metres => `${((whole.middle + whole.height / 2 - metres) / whole.height * 100).toFixed(2)}%`;
const ruler = marks.map(metres => `<i style="--at:${markAt(metres)}">${metres.toFixed(2).replace('.', ',')}</i>`).join('');

// `man` is the draft that was asked for last: it may have changed by the time the mirror is there
let canvas = null, mirror = null, man = null;

export function portrait(draft) { return playerPortrait(draft, { size: 'lg', club: shirtClub(draft.place) }); }

export function figure(draft) {
  const views = Object.entries(VIEWS).map(([name, label]) => `<button type=button data-action="figureView" data-view="${name}">${label}</button>`).join('');
  return `<div class=editorfigure><div class=figurestage><div data-part=portrait>${portrait(draft)}</div><div class=figureruler aria-hidden=true>${ruler}</div></div>`
    + `<div class=figureviews role=group aria-label="Oyuncuyu göster">${views}</div></div>`;
}

// as the match would dress him: `key` is his in the match, so he keeps his boots
export function lookInMatch({ id, face, age, name, number, pos, body, place }) {
  const club = shirtClub(place), side = club === managedClubName() ? 'user' : 'opponent';
  const kit = { ...shirtOf({ pos }, club), crest: shirtCrest(resolveClubIdentity('goal', { teamId: club })) };
  return { key: `${side}:${id}`, face: wornFace(face, age), name, number, kit, keeper: pos === 'GK', stature: body };
}

const place = () => $('.editorfigure');
const hang = surface => place().querySelector('.figurestage').prepend(surface);

function showFrom(view) {
  mirror?.look(view);
  place().dataset.view = view;
  for (const button of place().querySelectorAll('.figureviews button')) button.setAttribute('aria-pressed', button.dataset.view === view);
}

// a field or a tab was opened that is about one side of him
export function seeFor(what) {
  const view = isFacePart(what) && !SEEN_FROM[what] ? 'face' : SEEN_FROM[what];
  if (view && view !== place().dataset.view) showFrom(view);
}

function turnWithFinger(surface) {
  let from = null;
  surface.addEventListener('pointerdown', ({ clientX, pointerId }) => { from = clientX; surface.setPointerCapture(pointerId); });
  surface.addEventListener('pointermove', ({ clientX }) => {
    if (from === null) return;
    mirror?.turnBy((clientX - from) * RADIANS_PER_PIXEL);
    from = clientX;
  });
  for (const end of ['pointerup', 'pointercancel']) surface.addEventListener(end, () => { from = null; });
}

export const isFigureLive = () => place()?.dataset.live !== undefined;
const markLive = () => { if (place()) place().dataset.live = ''; };

async function openMirror() {
  const surface = canvas = Object.assign(document.createElement('canvas'), { className: 'figurecanvas', ariaHidden: 'true' });
  mirror = null;
  hang(surface);
  turnWithFinger(surface);
  // a phone that took its graphics memory back leaves his portrait
  surface.addEventListener('webglcontextlost', () => { delete place()?.dataset.live; });
  const { openPlayerMirror } = await import('../../../core/presentation/scenes/player-mirror.js');
  const opened = await openPlayerMirror(surface, markLive);
  if (surface !== canvas || !opened) return;
  mirror = opened;
  mirror.look(place()?.dataset.view ?? 'whole');
  mirror.wear(lookInMatch(man));
}

/* Called when a form is on the page (the tests have none). The canvas of a form that was only drawn again goes on in
   the new one. */
export function showFigure(draft) {
  man = draft;
  if (!place()) return;
  showFrom('whole');
  if (typeof WebGL2RenderingContext === 'undefined') return;
  if (mirror && !mirror.closed) {
    hang(canvas);
    markLive();
    mirror.wear(lookInMatch(man));
  } else openMirror().catch(error => console.warn('Oyuncu 3D çizilemedi', error));
}

export function followFigure(draft, field) {
  man = draft;
  seeFor(field);
  mirror?.wear(lookInMatch(man));
}

defineActions({ figureView: ({ view }) => showFrom(view) });
