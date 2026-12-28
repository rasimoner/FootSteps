import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { simulationDurationTicks } from './duel-state.js';

const settings = BODY_DATA.balance;
// From what a man shakes off soonest to what takes him the longest to get over.
const WORSE = ['outmuscled', 'wrongFooted', 'lunge', 'knee', 'fall'];

/* A man who has lost his balance needs a moment to find it again: after a tackle at nothing (`lunge`), beaten shoulder to
   shoulder (`outmuscled`), sent the wrong way by a feint (`wrongFooted`), down on one knee (`knee`) or on the grass (`fall`). `thrown` is the way it took him, from
   `sinceTick` on. What is worse takes the place of what is not; the other way round he first gets over what he has. */
export function loseBalance({ tick }, player, { kind, thrown = { x: 0, y: 0 }, sinceTick = tick }) {
  const { duel } = player;
  if (duel.unsteady && WORSE.indexOf(duel.unsteady.kind) >= WORSE.indexOf(kind)) return;
  const { longestSeconds, skillSeconds, grounded } = settings[kind];
  duel.unsteady = { kind, x: thrown.x, y: thrown.y, sinceTick, untilTick: tick + simulationDurationTicks(longestSeconds - skillSeconds * agilityOf(player)) };
  if (grounded) Object.assign(duel, { state: 'grounded', untilTick: duel.unsteady.untilTick, tackle: null });
}

// How fast he can go meanwhile, as a share of what he could.
export const unsteadySpeedRatio = ({ duel }) => duel?.unsteady ? settings[duel.unsteady.kind].speedRatio : 1;

// How badly a push takes him, by the speed it gave him, or a boot against his legs, by the speed it came with.
export const balanceLostTo = (cause, speed) => WORSE.findLast(kind => speed >= settings[kind][cause]) ?? null;

export const agilityOf = ({ attributes }) => (attributes.acceleration + attributes.fitness) / (2 * MATCH_SIM_DATA.attributes.maximum);
