import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { simulationWorldPoint } from './scene-frame.js';

const boards = SIM_VIEW_DATA.advertisingBoards, settings = SIM_VIEW_DATA.ballExit;

export function sampleBallExit(previous, frame, time) {
  const ball = frame.ball, restart = ball.restart;
  if (!restart || restart.stage !== 'positioning' || ball.heldBy != null) return null;
  const event = frame.contacts.findLast(contact => contact.ballExit && contact.restartKind === restart.kind);
  if (!event || event.time < restart.sinceTick * MATCH_SIM_DATA.clock.stepSeconds - MATCH_SIM_DATA.clock.stepSeconds) return null;
  const age = time - event.time;
  if (age < 0) return approachExit(previous, event, time);
  if (age >= settings.seconds + settings.fadeInSeconds) return null;
  if (age >= settings.seconds) return { opacity: (age - settings.seconds) / settings.fadeInSeconds };
  const opacity = Math.min(1, (settings.seconds - age) / (settings.seconds - settings.fadeOutStart));
  return { position: ballExitPoint(event, age), opacity };
}

function approachExit(previous, event, time) {
  const span = event.time - previous.physicsTime;
  if (span <= 0) return null;
  const alpha = (time - previous.physicsTime) / span;
  const { position, height } = previous.ball;
  const x = position.x + (event.toPos.x - position.x) * alpha;
  const y = position.y + (event.toPos.y - position.y) * alpha;
  return { position: simulationWorldPoint({ x, y }, height + (event.ballExit.height - height) * alpha), opacity: 1 };
}

function ballExitPoint(event, age) {
  const { toPos: start, ballExit: motion } = event;
  const speed = Math.hypot(motion.velocity.x, motion.velocity.y);
  const pace = Math.min(1, settings.maximumSpeed / Math.max(speed, MATCH_SIM_DATA.clock.epsilon));
  const velocity = { x: motion.velocity.x * pace, y: motion.velocity.y * pace };
  const board = firstBoardContact(start, velocity, motion);
  const travelled = Math.min(age, settings.unboardedRunout / Math.max(speed, MATCH_SIM_DATA.clock.epsilon));
  const x = exitAxis({ start: start.x, speed: velocity.x }, travelled, board?.axis === 'x' ? board.time : Infinity);
  const y = exitAxis({ start: start.y, speed: velocity.y }, travelled, board?.axis === 'y' ? board.time : Infinity);
  return simulationWorldPoint({ x, y }, exitHeight(motion, travelled));
}

function exitAxis({ start, speed }, elapsed, impact) {
  return elapsed <= impact ? start + speed * elapsed
    : start + speed * (impact - (elapsed - impact) * settings.reboundSpeedFactor);
}

function exitHeight(motion, time) {
  return Math.max(0, motion.height + motion.verticalVelocity * time - MATCH_SIM_DATA.ball.gravity * time ** 2 / 2);
}

function firstBoardContact(start, velocity, motion) {
  const goalBoard = Math.sign(velocity.x) * (boards.goalLine - MATCH_SIM_DATA.ball.radius);
  const sideBoard = boards.farTouchline + MATCH_SIM_DATA.ball.radius;
  const goalTime = velocity.x ? (goalBoard - start.x) / velocity.x : Infinity;
  const sideTime = velocity.y < 0 ? (sideBoard - start.y) / velocity.y : Infinity;
  const goalHit = Math.abs(start.y + velocity.y * goalTime) <= boards.goalLineLength / 2 && belowBoardTop(motion, goalTime);
  const sideHit = Math.abs(start.x + velocity.x * sideTime) <= boards.touchlineLength / 2 && belowBoardTop(motion, sideTime);
  if (goalHit && (!sideHit || goalTime <= sideTime)) return { axis: 'x', time: goalTime };
  return sideHit ? { axis: 'y', time: sideTime } : null;
}

function belowBoardTop(motion, time) {
  return time >= 0 && time <= settings.seconds && exitHeight(motion, time) <= boards.height;
}
