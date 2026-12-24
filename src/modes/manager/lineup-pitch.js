/* What the formation and the substitution screen draw alike: the pitch seen from behind our own goal with every player
   at his place, and the bench. A player shows his portrait, his position and how fit he is. */
import BALANCE from '../../data/balance.json';
import { escapeHTML } from '../../core/engine/match-support.js';
import { playerPortrait } from '../../ui/player-portrait.js';

const { fresh, tired } = BALANCE.fitnessShown;

// Without a viewBox the shares follow the pitch while the centre circle stays round.
const markings = `<svg class=pitchlines aria-hidden=true><line x1=0 y1=50% x2=100% y2=50%></line><circle cx=50% cy=50% r=46></circle>`
  + `<rect x=20% y=-1% width=60% height=16%></rect><rect x=35% y=-1% width=30% height=7%></rect>`
  + `<rect x=20% y=85% width=60% height=16%></rect><rect x=35% y=94% width=30% height=7%></rect></svg>`;

function fitnessTone({ fitness }) {
  if (fitness >= fresh) return 'fresh';
  return fitness >= tired ? 'tired' : 'spent';
}

export function fitnessMark(player) { return `<i class=fitness data-tone=${fitnessTone(player)}>%${Math.round(player.fitness)}</i>`; }

// as on the back of a shirt: Ibrahima Şahin plays as I. Şahin
export function shirtName(name) {
  const [first, ...rest] = name.split(' ');
  return rest.length ? `${first[0]}. ${rest.join(' ')}` : name;
}

export const nameTag = ({ name }) => `<b>${escapeHTML(shirtName(name))}</b>`;
export const playerNote = text => `<em>${escapeHTML(text)}</em>`;
export const outOfPosition = '<em title="Pozisyon uyumsuzluğu">⚠ Mevki dışı</em>';
export const roleTag = (role, suits) => (suits ? role : `<span class=misplaced>⚠ ${role}</span>`);

// what the line above the pitch asks for
export const lineupGuide = {
  start: 'Yedeği sahaya sürükle, talimat için dokun.',
  onPitch: (player, role) => `${nameTag(player)} (${role}): yedeğini seç ya da talimat ver.`,
  onBench: player => `${nameTag(player)} (${player.pos}) giriyor. Şimdi çıkacak oyuncuyu seç.`,
};

// what the drag reads (lineup-drag.js): the side somebody is carried from, and whom he suits on the other
export const carriedFrom = (side, suited) => ` data-carry="${side}" data-suits="${suited.join(' ')}"`;
export const marksFit = fits => (fits ? ' data-fits' : '');

// position: what is written as the one he plays in; attributes: more of the button's, for the screen that draws it
export function pitchPlayer(player, { place: [left, top], position, action, selected, attributes = '', note = '' }) {
  return `<button class=pc style="left:${left}%;top:${top}%" data-action="${action}" data-id="${player.id}" aria-pressed=${selected}${attributes}>${playerPortrait(player, { size: 'sm' })}`
    + `<span class=pcname>${nameTag(player)}<small>${position} ${fitnessMark(player)}</small>${note}</span></button>`;
}

export function benchPlayer(player, { action, selected, attributes = '', note = '' }) {
  return `<button class="secondary benchplayer"${attributes} aria-pressed=${selected} data-action="${action}" data-id="${player.id}">${playerPortrait(player, { size: 'sm' })}`
    + `${nameTag(player)}<small><span>${player.pos}</span> ${fitnessMark(player)}</small>${note}</button>`;
}

// sheet: what lies over the pitch while somebody on it is picked (lineup-orders.js)
export function lineupPitch(players, sheet = '') { return `<div class=pitchstage><div class=pitch>${markings}${players.join('')}</div>${sheet}</div>`; }

export function lineupBench(players) {
  return `<div class=card><h3>Yedekler</h3><div class=bench>${players.join('') || '<p>Uygun yedek oyuncu yok.</p>'}</div></div>`;
}
