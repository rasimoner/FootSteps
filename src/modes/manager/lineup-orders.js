/* What a man picked on the pitch is told, on the formation screen before a match and on the substitution screen in it:
   the orders his role has, over the half of the pitch he is not in, and the note of the one he plays by. */
import { matchOrderOptions } from '../../core/engine/match-support.js';
import { nameTag, playerNote } from './lineup-pitch.js';

const halfway = 50;

export const orderNamed = (key, role) => matchOrderOptions(role).find(order => order.key === key);

// under his name on the pitch, unless he just plays his role
export function orderNote(key, role) {
  const order = orderNamed(key, role);
  return order && key !== 'balanced' ? playerNote(order.label) : '';
}

// given: the key of the order he plays by; action: gives another one
export function orderChoices({ id }, { role, given, action }) {
  const choice = ({ key, label }) => `<button aria-pressed=${key === given} data-action="${action}" data-id="${id}" data-key="${key}">${label}</button>`;
  return `<div class="choicechips orderchoices">${matchOrderOptions(role).map(choice).join('')}</div><p>${orderNamed(given, role)?.desc ?? ''}</p>`;
}

// The sheet leaves him and the bench in sight. close: the action that lets go of him.
export function playerSheet(player, { place: [, top], facts, content, close }) {
  return `<section class=starterorders data-side=${top < halfway ? 'below' : 'above'} aria-label="Oyuncu talimatı"><h2>${nameTag(player)} <small>${facts}</small></h2>`
    + `<button class=ghost data-action="${close}" aria-label="Kapat">✕</button>${content}</section>`;
}
