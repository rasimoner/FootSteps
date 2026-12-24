/* The orders a man on the pitch is given during a match: from his own page, from the substitution screen and as one of
   the manager's decisions. The engine hears of them through the 'order' event. */
import { M } from '../../core/state.js';
import { save } from '../../core/save.js';
import { matchSecond } from '../../core/engine/live-match.js';
import { matchEvent, matchOrderOptions, orderKey } from '../../core/engine/match-support.js';
import { playerById, render } from './app.js';
import { closeMatchOverlay } from './match-panel.js';

// While the match stands, the last order to a man is the one that counts, and the only one told.
function forgetEarlierOrder(playerId) {
  const last = M.events.at(-1);
  if (last?.type !== 'order' || last.playerId !== playerId || last.gameSecond !== Math.floor(matchSecond()) || M.story.at(-1) !== last.text) return;
  M.events.pop();
  M.story.pop();
}

export function orderInMatch(id, key) {
  if (!M || M.finished || !M.active.includes(id)) return;
  const player = playerById(id), order = matchOrderOptions(M.matchRoles[id]).find(option => option.key === key);
  if (!order || orderKey(player) === key) return;
  M.orderKeys[id] = key;
  M.playerOrders[id] = order.label;
  forgetEarlierOrder(id);
  matchEvent('order', `🧠 ${M.min}' ${player.name}: ${order.label}.`, { playerId: id });
  save();
}

export function setMatchOrder(id, key) {
  orderInMatch(id, key);
  closeMatchOverlay();
}

export function playerInstruction(key, id) {
  orderInMatch(id, key === 'central' ? 'creator' : key);
  render();
}
