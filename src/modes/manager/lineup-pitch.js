/* The formation as it is drawn on the tactics and the substitution screen: the pitch seen from behind our own goal,
   every player at his place with his portrait, his position and how fit he is. */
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

// position: the one he plays in now, when that is not his own; attributes: more of the button's, for the screen that draws it
export function pitchPlayer(player, { place: [left, top], position = player.pos, action, selected, attributes = '', note = '' }) {
  const pressed = selected === undefined ? '' : ` aria-pressed=${selected}`;
  return `<button class=pc style="left:${left}%;top:${top}%" data-action="${action}" data-id="${player.id}"${pressed}${attributes}>${playerPortrait(player, { size: 'sm' })}`
    + `<span class=pcname><b>${escapeHTML(shirtName(player.name))}</b><small>${position} ${fitnessMark(player)}</small>${note}</span></button>`;
}

export function lineupPitch(players) { return `<div class=pitch>${markings}${players.join('')}</div>`; }
