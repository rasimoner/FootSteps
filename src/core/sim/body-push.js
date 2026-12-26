import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationDurationTicks } from './duel-state.js';

const settings = BODY_DATA.push;

/* Keeps what a push did to a man: who gave it, which way it went and how much speed it was, added up while it lasts. One
   that is hard enough has him stagger; the speed it took is all he loses by it, he runs on as he likes. */
export function notePush({ tick }, player, { push, by }) {
  const before = player.push, goesOn = before?.byId === by.id && tick - before.lastTick <= simulationDurationTicks(settings.memorySeconds);
  const x = push.x + (goesOn ? before.x : 0), y = push.y + (goesOn ? before.y : 0);
  player.push = { byId: by.id, x, y, sinceTick: goesOn ? before.sinceTick : tick, lastTick: tick, staggers: Math.hypot(x, y) >= settings.staggerSpeed || goesOn && before.staggers };
}
