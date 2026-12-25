import { simulationWorldPoint } from './scene-frame.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

// Interpolate through observed contacts in time order. Goal bookkeeping clears height immediately,
// but the picture must still reach the measured crossing before settling inside the goal.
export function sampleSceneBall(previous, current, time) {
  const from = { time: previous.physicsTime, position: previous.ball.position, height: previous.ball.height };
  const to = { time: current.physicsTime, position: current.ball.position, height: current.ball.height };
  const goal = current.phase === 'goal' && current.contacts.findLast(event => event.type === 'goal' && event.toPos && event.height != null);
  if (goal && time >= goal.time) return settleGoalBall(goal, time);
  const anchors = current.contacts.map(event => contactAnchor(event, from.height))
    .filter(anchor => anchor && anchor.time > from.time && anchor.time <= to.time)
    .sort((left, right) => left.time - right.time);
  let start = from;
  for (const anchor of anchors) {
    if (time <= anchor.time) return interpolateBallPoints(start, anchor, time);
    start = anchor;
  }
  return interpolateBallPoints(start, to, time);
}

function contactAnchor(event, previousHeight) {
  const position = ballContactPosition(event);
  const height = event.height ?? (event.strike || event.type === 'shot' ? previousHeight : null);
  return position && height != null ? { time: event.time, position, height } : null;
}

function ballContactPosition(event) {
  // A save's fromPos is the keeper's root; toPos is the actual ball/glove contact.
  if (event.type === 'goal' || event.type === 'keeperPunch' || event.type === 'save' && event.success) return event.toPos;
  if (event.strike) return event.fromPos;
  return ['firstTouch', 'aerialContact', 'shot', 'keeperPuntDrop', 'keeperDistribution'].includes(event.type) ? event.fromPos : null;
}

function settleGoalBall(goal, time) {
  const age = Math.max(0, time - goal.time), settings = SIM_VIEW_DATA.goalCelebration;
  const progress = 1 - (1 - Math.min(1, age / settings.ballSettleSeconds)) ** 2;
  const x = goal.toPos.x + Math.sign(goal.toPos.x) * settings.netDepth * progress;
  const height = Math.max(0, goal.height - MATCH_SIM_DATA.ball.gravity * age ** 2 / 2);
  return simulationWorldPoint({ x, y: goal.toPos.y }, height);
}

function interpolateBallPoints(from, to, time) {
  const alpha = to.time <= from.time ? 1 : Math.min(1, Math.max(0, (time - from.time) / (to.time - from.time)));
  return simulationWorldPoint({ x: from.position.x + (to.position.x - from.position.x) * alpha,
    y: from.position.y + (to.position.y - from.position.y) * alpha }, from.height + (to.height - from.height) * alpha);
}
