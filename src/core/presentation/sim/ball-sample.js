import { simulationWorldPoint } from './scene-frame.js';
import { predictSimulationBall } from '../../sim/ball-physics.js';
import { catchInNet } from './goal-net-catch.js';

/* The ball between two steps of the match: it goes from one observed contact to the next, and a loose one on the very way the match has
   it go, so that it touches the grass where it bounces. After a goal, where the match no longer moves it, the net has it. */
export function sampleSceneBall(previous, current, time) {
  const goal = goalUpTo(current, time);
  if (goal) return worldPointOf(settledBall(goal, time));
  const from = { time: previous.physicsTime, position: previous.ball.position, height: previous.ball.height, loose: isLoose(previous.ball) ? previous.ball : null };
  const to = { time: current.physicsTime, position: current.ball.position, height: current.ball.height };
  const anchors = current.contacts.map(event => contactAnchor(event, previous))
    .filter(anchor => anchor && anchor.time > from.time && anchor.time <= to.time)
    .sort((left, right) => left.time - right.time);
  let start = from;
  for (const anchor of anchors) {
    if (time <= anchor.time) return pointBetween(start, anchor, time);
    start = anchor;
  }
  return pointBetween(start, to, time);
}

/* How it turns meanwhile, in radians a second about the engine's axes; null when somebody has it at his feet or in his hands, for then it
   turns as he takes it along. `observed` is the frame whose ball is the one to be seen. */
export function sampleSceneSpin(current, observed, time) {
  const goal = goalUpTo(current, time);
  if (goal) return settledBall(goal, time).spin;
  if (!isLoose(observed.ball)) return null;
  return predictSimulationBall(observed.ball, Math.max(0, time - observed.physicsTime)).spin;
}

const isLoose = ({ controlledBy, heldBy, restart, keeperPunt }) => controlledBy == null && heldBy == null && !restart && !keeperPunt;

// Goal bookkeeping clears height immediately, but the picture must still reach the measured crossing before settling inside the goal.
function goalUpTo({ phase, contacts }, time) {
  const goal = phase === 'goal' && contacts.findLast(event => event.type === 'goal' && event.toPos && event.height != null);
  return goal && time >= goal.time ? goal : null;
}

const catches = new WeakMap();

function catchOf(goal) {
  if (!catches.has(goal)) catches.set(goal, catchInNet({ ...goal.ballOver, position: goal.toPos, height: goal.height }));
  return catches.get(goal);
}

const settledBall = (goal, time) => catchOf(goal).at(time - goal.time);

/* Where the ball has run into the net, for the net to give way there, null as long as it has not. `pocketAt` says where the ball is at
   any moment from then on and how far it pushes the net out. */
export function sampleNetStrike(current, time) {
  const goal = goalUpTo(current, time), struck = goal && catchOf(goal).struck;
  if (!struck || goal.time + struck.seconds > time) return null;
  return { time: goal.time + struck.seconds, position: worldPointOf(struck), pace: struck.pace, pocketAt: moment => pocketOf(settledBall(goal, moment)) };
}

const pocketOf = ball => ({ centre: worldPointOf(ball), push: { x: ball.push.x, y: ball.push.up, z: ball.push.y } });

function contactAnchor(event, { ball }) {
  const position = ballContactPosition(event), height = event.height ?? (event.strike || event.type === 'shot' ? ball.height : null);
  return position && height != null ? { time: event.time, position, height } : null;
}

const MET_AT_ITS_END = ['goal', 'keeperPunch', 'save', 'post', 'block'], MET_AT_ITS_START = ['firstTouch', 'aerialContact', 'shot', 'keeperPuntDrop', 'keeperDistribution', 'keeperClaim'];

function ballContactPosition(event) {
  // The fromPos of a save or a block is the man's root; toPos is where the ball was met, also when it goes in all the same.
  if (MET_AT_ITS_END.includes(event.type)) return event.toPos;
  return event.strike || MET_AT_ITS_START.includes(event.type) ? event.fromPos : null;
}

/* Where the match says it has got to by the end wins: what a loose ball misses that by, it makes up for on the way. */
function pointBetween(from, to, time) {
  const share = to.time <= from.time ? 1 : Math.min(1, Math.max(0, (time - from.time) / (to.time - from.time)));
  const now = from.loose ? predictSimulationBall(from.loose, (to.time - from.time) * share) : blended(from, to, share), end = from.loose ? predictSimulationBall(from.loose, to.time - from.time) : to;
  return worldPointOf({ position: { x: now.position.x + (to.position.x - end.position.x) * share, y: now.position.y + (to.position.y - end.position.y) * share },
    height: Math.max(0, now.height + (to.height - end.height) * share) });
}

const between = (from, to, share) => from + (to - from) * share;

const blended = (from, to, share) => ({ position: { x: between(from.position.x, to.position.x, share), y: between(from.position.y, to.position.y, share) }, height: between(from.height, to.height, share) });

const worldPointOf = ({ position, height }) => simulationWorldPoint(position, height);
