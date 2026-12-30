import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';
import { clampSimValue } from './geometry.js';
import { keeperReachDifficulty } from './keeper-reach.js';
import { isWrongFooted, wrongSide } from './keeper-early-dive.js';
import { chooseSaveTechnique } from './keeper-save-technique.js';
import { simulationShotGoalProjection } from './shot-trajectory.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const { technique: settings, hands } = SAVES, { stepSeconds } = MATCH_SIM_DATA.clock;
const { abs, sign, min, max, ceil } = Math;

export const fieldSideOf = (simulation, { teamId }) => simulation.teams.find(({ id }) => id === teamId).direction;

/* He meets the ball with his hands in front of his body, not where he stands. At a penalty they are beside him more than before him, for
   he throws himself along his line. */
export const handsPlane = (simulation, keeper, x) => usesCareerGameplayRules(simulation) ? x + fieldSideOf(simulation, keeper) * handsForward(simulation) : x;

const handsForward = ({ ball }) => ball.shot?.penalty ? hands.penaltyForwardMetres : hands.forwardMetres;

/* How the keeper is going to meet the shot: when and where the ball passes him, what he does to get there and whether he does. It is
   worked out anew each step until the ball is there, and the view draws him from it, so that his hands and the ball arrive together. The
   ball and he are where they are `now`: in the middle of a step that is where the last one has left them. */
export function foreseeKeeperMeeting(simulation, keeper, now = simulation.time - stepSeconds) {
  if (!usesCareerGameplayRules(simulation)) return;
  const arrival = ballAtHands(simulation, keeper, now);
  if (arrival) noteKeeperMeeting(simulation, keeper, arrival);
}

// He goes for a shot once: after that he is on his way to the grass, with the ball behind him.
export const hasThrownHimself = ({ events, ball: { shot } }) => events[shot.eventIndex].keeper?.meeting?.landing != null;

function ballAtHands(simulation, keeper, now) {
  const { ball } = simulation, plane = handsPlane(simulation, keeper, keeper.position.x);
  if ((plane - ball.position.x) * ball.velocity.x <= 0) return null;
  const seconds = simulationBallSecondsToLine(ball, plane);
  if (!(seconds < settings.longestSeconds)) return null;
  const arrival = { touching: predictSimulationBall(ball, seconds), time: now + seconds, position: keeperThen(keeper, now, seconds) };
  if (canReach(simulation, keeper, arrival)) return arrival;
  const time = ceil(arrival.time / stepSeconds) * stepSeconds, next = { touching: predictSimulationBall(ball, time - now), time, position: keeperThen(keeper, now, time - now) };
  return comesIntoArms(simulation, keeper, next) ? next : arrival;
}

const canReach = (simulation, keeper, arrival) => keeperReachDifficulty(simulation, keeper, arrival).difficulty <= 1;

/* A ball that goes past in front of him comes level with his hands out of his reach, and is at him at the next step, when it is between
   them and his body. */
export function comesIntoArms(simulation, keeper, next) {
  return isInsideHisArms({ from: next.touching.position.x, plane: handsPlane(simulation, keeper, keeper.position.x), body: keeper.position.x }) && canReach(simulation, keeper, next);
}

export const isInsideHisArms = ({ from, plane, body }) => (plane - from) * (body - from) < 0;

// Where he will stand himself: he starts for the ball's side once he has reacted.
function keeperThen({ position, target, velocity, limits, keeper }, now, seconds) {
  const active = max(0, seconds - max(0, keeper.reactionAt - now)), way = target.y - position.y;
  const run = max(0, velocity.y * sign(way)) * active + limits.acceleration * active * active / 2;
  return { x: position.x, y: position.y + sign(way) * min(abs(way), run) };
}

/* What is known about the meeting: before the ball is there as it is foreseen, from then on as it was. A keeper who has begun to dive
   does not change his mind in the air. */
export function noteKeeperMeeting(simulation, keeper, arrival) {
  const { touching, time, position } = arrival, { shotIndex, reactionAt } = keeper.keeper, record = simulation.events[shotIndex].keeper, { difficulty } = keeperReachDifficulty(simulation, keeper, arrival);
  const offset = touching.position.y - position.y, ball = { touching, lateral: abs(offset), difficulty, seconds: time - reactionAt };
  const known = { keeperId: keeper.id, time, startsAt: reactionAt, forward: fieldSideOf(simulation, keeper), reached: difficulty <= 1, from: { ...position } };
  if (difficulty > 1 && isWrongFooted(simulation, keeper)) record.meeting = { ...known, ...otherWay(arrival) };
  else {
    const before = time - simulation.time < settings.keepsWithinSeconds ? record.meeting?.technique : null;
    record.meeting = { ...known, technique: techniqueFor(simulation, ball, before), side: sign(offset) || 1, ...(isCaughtOut(ball) ? flinchedPoint(ball, position) : reachedPoint(ball, position)) };
  }
  return record.meeting;
}

// He throws himself at the corner the ball does not go to.
function otherWay({ touching, position }) {
  const point = wrongSide({ position }, touching.position), lateral = abs(point.y - position.y);
  return { technique: 'dive', side: sign(point.y - position.y), point: { x: touching.position.x, y: point.y }, lateral, height: min(touching.height, settings.chestHeight) };
}

// The ball is past him before he has begun.
const isCaughtOut = ({ difficulty, seconds }) => difficulty > 1 && seconds < settings.rootedSeconds;

// The one he sees going wide he leaves, and one that catches him out only makes him throw up an arm or put a leg out.
function techniqueFor(simulation, ball, before) {
  const { touching, lateral, difficulty, seconds } = ball;
  if (difficulty > 1 && goesWellWide(simulation, touching)) return 'leave';
  if (isCaughtOut(ball)) return touching.height < settings.lowHeight ? 'foot' : 'flinch';
  return before && !['leave', 'flinch'].includes(before) ? before : chooseSaveTechnique({ lateral, height: touching.height, difficulty, seconds });
}

// He does not throw himself at a ball that he can see going out.
function goesWellWide(simulation, touching) {
  const projection = simulationShotGoalProjection(simulation, touching), { goalWidth, goalHeight } = MATCH_SIM_DATA.pitch;
  return !!projection && (abs(projection.position.y) > goalWidth / 2 + settings.leavesBeyondMetres || projection.height > goalHeight + settings.leavesBeyondMetres);
}

// A ball out of his reach goes past the tips of his fingers.
function reachedPoint({ touching, lateral, difficulty }, position) {
  const share = difficulty <= 1 ? 1 : settings.missedDifficulty / difficulty, { standingHeight } = MATCH_SIM_DATA.goalkeeper;
  return { point: { x: touching.position.x, y: position.y + (touching.position.y - position.y) * share }, lateral: lateral * share,
    height: touching.height <= standingHeight ? touching.height : clampSimValue(standingHeight + (touching.height - standingHeight) * share, 0, touching.height) };
}

function flinchedPoint({ touching, lateral }, position) {
  const { reachMetres, highestHeight } = settings.flinch, reach = min(lateral, reachMetres);
  return { point: { x: touching.position.x, y: position.y + sign(touching.position.y - position.y) * reach }, lateral: reach, height: min(touching.height, highestHeight) };
}

// The ball has gone past him, or out of the match, without a touch of his.
export const hasPassedKeeper = (simulation, meeting) => meeting && meeting.time <= simulation.time && meeting.time > simulation.time - stepSeconds;
