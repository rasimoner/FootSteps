import GOAL_SHOW from '../../data/goal-show.json';

const { story } = GOAL_SHOW;
const HEADERS = ['header', 'divingHeader'], VOLLEYS = ['volley', 'halfVolley', 'scissorVolley'];

/* What led to a goal, read from the log of the match: which kind of goal it was, the steps worth a footprint (three at most, the strike
   last) and the moment that prepared it. `goal` is the event, `events` the log that it names its shot in. */
export function tellGoal(events, goal) {
  const shot = events[goal.shotId], kind = goalKind(shot), strike = { kind: 'strike', playerId: goal.fromId, time: momentOf(shot), label: story.labels.strikes[kind] };
  const before = preparation(events, { goal, shot, shotId: goal.shotId }), steps = [...before, strike].map(step => ({ label: story.labels.steps[step.kind], ...step }));
  return { kind, shot, steps, build: steps.find(({ kind: step }) => step !== 'strike' && step !== 'control') ?? null };
}

const momentOf = ({ physicsTime, time }) => physicsTime ?? time;

export function goalKind({ style, penalty, power }) {
  if (penalty || style === 'panenka') return 'penalty';
  if (HEADERS.includes(style)) return 'header';
  if (VOLLEYS.includes(style)) return 'volley';
  if (['bicycle', 'freeKick', 'chip'].includes(style)) return style;
  return power >= story.driveSpeed ? 'drive' : 'placed';
}

function preparation(events, context) {
  const fed = context.goal.assistId == null ? null : feedOf(events, context);
  return fed ? [fed, controlOf(events, fed, context)].filter(Boolean) : ownWork(events, context);
}

// The pass that the log counts as the assist: the last one that came from him to the scorer.
function feedOf(events, { goal, shotId }) {
  for (let index = shotId - 1; index >= 0; index--) {
    const { type, fromId, success } = events[index];
    if (type !== 'pass' || fromId !== goal.assistId || !success || receiverOf(events[index]) !== goal.fromId) continue;
    return { kind: isCross(events, index) ? 'cross' : 'pass', playerId: fromId, receiverId: goal.fromId, time: momentOf(events[index]) };
  }
  return null;
}

export const receiverOf = ({ toId, actualToId }) => actualToId ?? toId;

// The log tells of a cross right beside the pass that it is.
const isCross = (events, index) => events.slice(index, index + 3).some(({ type, time, fromId }) => type === 'cross' && time === events[index].time && fromId === events[index].fromId);

// How he took the pass, if he had the ball for a moment before he struck it.
function controlOf(events, fed, { goal, shot, shotId }) {
  const touch = events.slice(0, shotId).find(({ type, fromId, toId, success, ...event }) => ['firstTouch', 'aerialContact'].includes(type) && success !== false
    && momentOf(event) > fed.time && (type === 'firstTouch' ? toId : fromId) === goal.fromId);
  return touch && momentOf(shot) - momentOf(touch) >= story.controlledSeconds ? { kind: 'control', playerId: goal.fromId, time: momentOf(touch) } : null;
}

/* Nobody passed to him: the ball he or a team-mate won, a shot that came back, the man he went past, or else his run with the ball.
   A free kick and a penalty have nothing but the strike. */
function ownWork(events, { goal, shot, shotId }) {
  if (['freeKick', 'penalty'].includes(goalKind(shot))) return [];
  const until = momentOf(shot) - story.apartSeconds, since = momentOf(shot) - story.preparesWithinSeconds;
  const recent = events.slice(0, shotId).filter(event => momentOf(event) >= since && momentOf(event) <= until && event.teamId === goal.teamId);
  const found = [recent.findLast(isWin), recent.findLast(isRebound), recent.findLast(event => isBeaten(event, goal.fromId))].filter(Boolean).map(workStep);
  const steps = found.toSorted((left, right) => left.time - right.time).filter((step, index, all) => index === 0 || step.time - all[index - 1].time >= story.apartSeconds);
  return steps.length ? steps.slice(-2) : [{ kind: 'run', playerId: goal.fromId, time: momentOf(shot) - story.runSeconds }];
}

const isWin = ({ type, success }) => ['tackle', 'interception'].includes(type) && success;
const isRebound = ({ type }) => type === 'shot';
const isBeaten = ({ type, fromId, success, observed }, scorerId) => fromId === scorerId && (type === 'beat' && success || type === 'skill' && !observed);

const workStep = event => ({ kind: isWin(event) ? 'win' : isRebound(event) ? 'rebound' : 'beat', playerId: event.fromId, time: momentOf(event) });

// The last completed pass so far: if its receiver scores, this is where the goal began.
export function lastCompletedPass(events) {
  const found = events.findLast(({ type, success }) => type === 'pass' && success);
  return found ? { time: momentOf(found), fromId: found.fromId, receiverId: receiverOf(found) } : null;
}

