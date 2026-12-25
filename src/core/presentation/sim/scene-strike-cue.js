import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { isOnTheRun, lastStepEnd } from '../../sim/strike-run.js';

/* What the picture knows about a player's strike at a moment: the swing the motor has announced, or the contact it
   has recorded. The contact carries the exact time, so it replaces the announcement as soon as it is there. `dueAt` is
   when to expect the contact: a man who stands under a held button may be there for any time. */
export function sceneStrikeCue(playerId, current, time) {
  const announced = current.ball.strike;
  if (announced?.playerId === playerId && announced.beganAt <= time) return { ...announced, point: null, dueAt: announced.contactAt ?? expectedContact(announced, current) };
  const contact = current.contacts.findLast(event => event.strike && event.fromId === playerId
    && event.strike.beganAt <= time && time <= event.time + STRIKE_VIEW.followSeconds);
  return contact ? recordedStrike(contact) : null;
}

function expectedContact(strike, { players }) {
  return isOnTheRun(players.find(player => player.id === strike.playerId)) ? lastStepEnd(strike) : Infinity;
}

function recordedStrike({ type, time, style, fromPos, toPos, strike }) {
  return { ...strike, action: type, style, contactAt: time, dueAt: time, point: fromPos, target: toPos };
}
