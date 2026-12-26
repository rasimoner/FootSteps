import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationDurationTicks } from './duel-state.js';

const settings = BODY_DATA.push;

/* Keeps what a push did to a man: who gave it, which way it went and how much speed it was, added up while it lasts. One
   that is hard enough has him stagger; the speed it took is all he loses by it, he runs on as he likes. `blow`
   is how hard the other one ran into him, as his share of the speed that one came with, and `punished` once it was called a foul. */
export function notePush({ tick }, player, { push, by, blow }) {
  const last = player.push, goesOn = last?.byId === by.id && tick - last.lastTick <= simulationDurationTicks(settings.memorySeconds);
  const before = goesOn ? last : { x: 0, y: 0, blow: 0, sinceTick: tick, staggers: false }, x = before.x + push.x, y = before.y + push.y;
  player.push = { ...before, byId: by.id, x, y, lastTick: tick, blow: Math.max(blow, before.blow ?? 0), staggers: before.staggers || Math.hypot(x, y) >= settings.staggerSpeed };
}
