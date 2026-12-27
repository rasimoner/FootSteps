const path = require('node:path');
const { playFirstHalf } = require('../body-report/career-half.cjs');

const LEAD_STEPS = 10, HAS_IT_STEPS = 3, TURN_STEPS = 10, AFTER_STEPS = 25, SUDDEN_RADIANS = Math.PI / 2, PRESSED_METRES = 2, FARTHEST_STEP_METRES = 1.5;
const WALKS_METRES_PER_SECOND = 0.8, VIEW = path.join(__dirname, '../..');

/* The first half of a career match in which the manager watches and both teams decide for themselves: wherever somebody
   goes another way with the ball at his feet, by a right angle or more within a moment, the stretch from a second before
   it on, and whether an opponent was at him. Whoever shields the ball backs away from it on purpose. */
function recordSuddenTurns(fixture) {
  const frames = [], turns = [];
  playFirstHalf({ fixture, view: VIEW }, (simulation, api) => frames.push(structuredClone(api.captureSimulationFrame(simulation))));
  for (let step = LEAD_STEPS; step < frames.length - AFTER_STEPS; step++) {
    const turn = turnAt(frames, step);
    if (!(turn?.angle >= SUDDEN_RADIANS)) continue;
    turns.push({ frames: frames.slice(step - LEAD_STEPS, step + AFTER_STEPS), carrierId: frames[step].ball.ownerId, setsOffAt: frames[step].physicsTime, course: turn.course, turn: turn.angle, isPressed: isPressed(frames[step]) });
    step += AFTER_STEPS;
  }
  return turns;
}

function turnAt(frames, step) {
  const stretch = frames.slice(step - HAS_IT_STEPS, step + TURN_STEPS + 1), { ownerId } = frames[step].ball;
  if (ownerId == null || !stretch.every(frame => isDribbling(frame, ownerId)) || jumps(stretch, ownerId)) return null;
  const before = manIn(frames[step], ownerId), { velocity, motionMode } = manIn(frames[step + TURN_STEPS], ownerId);
  if (motionMode === 'shield' || Math.hypot(velocity.x, velocity.y) < WALKS_METRES_PER_SECOND) return null;
  const from = Math.hypot(before.velocity.x, before.velocity.y) > WALKS_METRES_PER_SECOND ? Math.atan2(before.velocity.y, before.velocity.x) : before.facing, course = Math.atan2(velocity.y, velocity.x);
  return { course, angle: Math.abs(Math.atan2(Math.sin(course - from), Math.cos(course - from))) };
}

const isDribbling = ({ phase, ball }, id) => phase === 'playing' && ball.ownerId === id && ball.heldBy == null && !ball.carry?.skill;

const jumps = (stretch, id) => stretch.some((frame, index) => index > 0 && distance(manIn(frame, id).position, manIn(stretch[index - 1], id).position) > FARTHEST_STEP_METRES);

const manIn = ({ players }, id) => players.find(player => player.id === id);

const distance = (from, to) => Math.hypot(from.x - to.x, from.y - to.y);

function isPressed({ players, ball: { ownerId } }) {
  const carrier = players.find(({ id }) => id === ownerId);
  return players.some(({ teamId, position }) => teamId !== carrier.teamId && distance(position, carrier.position) < PRESSED_METRES);
}

module.exports = { recordSuddenTurns };
