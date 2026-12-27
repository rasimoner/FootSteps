import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { ACTIONS } from '../match3d/newview/actions.js';

const { gestures: settings } = KEEPER_VIEW, ORDERS_FOR = ['corner', 'freeKick'];

/* What a keeper lets others see while the ball is dead: a fist after a save he had to go a long way for, and orders to his men when the
   others are about to bring the ball in near him. */
export function keeperGesture(sample, { ball: { restart, position }, physicsTime: time }) {
  if (!sample.keeperPresentation?.attempts || restart?.sinceTick == null) return null;
  const since = restart.sinceTick * MATCH_SIM_DATA.clock.stepSeconds, pride = sample.keeperPresentation.attempts.findLast(isProudOf);
  const fist = pride && gestureAt('keeperFist', Math.max(since, pride.upAt)), orders = needsOrders(sample, { restart, position }) && gestureAt('keeperOrders', Math.max(since + settings.ordersAfterSeconds, fist ? fist.t0 + ACTIONS.keeperFist.dur : 0));
  return [fist, orders].find(gesture => gesture && time >= gesture.t0 && time < gesture.t0 + ACTIONS[gesture.name].dur) ?? null;
}

const gestureAt = (name, t0) => ({ name, t0 });

const isProudOf = ({ saved, upAt, lateral }) => saved && upAt != null && lateral >= settings.proudFromMetres;

const needsOrders = ({ teamId, position: { x, z } }, { restart: { teamId: takers, kind }, position }) => takers !== teamId && ORDERS_FOR.includes(kind) && Math.hypot(position.x - x, position.z - z) < settings.ordersWithinMetres;
