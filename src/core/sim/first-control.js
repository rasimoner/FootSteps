import { simulationFirstTouchStyle } from './first-touch-technique.js';
import SKILL_DATA from '../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { predictSimulationBall } from './ball-physics.js';
import { droppedFor } from './ball-drop.js';
import { rollingSpin } from './ball-spin.js';

// What he takes a ball down with, from the highest it comes in at to the lowest.
const TAKEN_WITH = [['head', 'headHeight'], ['chest', 'chestHeight'], ['thigh', 'thighHeight']];

export const simulationControlKind = height => TAKEN_WITH.find(([, lowest]) => height >= MATCH_SIM_DATA.ball.firstTouch[lowest])?.[0] ?? 'foot';

/* Where a ball that is his from now on meets him. A high one he lets come on, to his body or down to his foot; one that would pass him
   farther aside he goes and gets at once. */
export function simulationMeeting(simulation, contact, { touching, time }) {
  const { player } = contact, position = placeAtContact(contact), { meeting, thighHeight } = MATCH_SIM_DATA.ball.firstTouch;
  const atOnce = takenAtOnce(position, { touching, time });
  if (touching.height <= thighHeight || simulationFirstTouchStyle(simulation, player, touching)) return atOnce;
  const nearest = nearestToBody({ position, velocity: player.velocity }, touching);
  return nearest.ball.height <= thighHeight || nearest.away <= meeting.besideMetres ? { time: time + nearest.seconds, ball: nearest.ball, offset: nearest.offset } : atOnce;
}

function nearestToBody({ position, velocity }, touching) {
  const { meeting: { bodyMetres, latestSeconds, lookSeconds }, thighHeight } = MATCH_SIM_DATA.ball.firstTouch;
  const after = seconds => {
    const ball = predictSimulationBall(touching, seconds), body = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
    return { seconds, ball, offset: offsetFrom(body, ball.position), away: pointDistance(ball.position, body) };
  };
  let nearest = after(0);
  while (nearest.away > bodyMetres && nearest.ball.height > thighHeight && nearest.seconds < latestSeconds) {
    const next = after(nearest.seconds + lookSeconds);
    if (next.away >= nearest.away || next.ball.height > MATCH_SIM_DATA.ball.reachableHeight) return nearest;
    nearest = next;
  }
  return nearest;
}

const placeAtContact = ({ player: { position }, previous, fraction }) => ({ x: previous.x + (position.x - previous.x) * fraction, y: previous.y + (position.y - previous.y) * fraction });
const takenAtOnce = (position, { touching, time }) => ({ time, ball: touching, offset: offsetFrom(position, touching.position) });
const offsetFrom = (from, to) => ({ x: to.x - from.x, y: to.y - from.y });

export function beginSimulationControl(simulation, player, { touching, time, meeting = takenAtOnce(player.position, { touching, time }) }) {
  const { ball, offset } = meeting, { position, velocity, height, verticalVelocity, spin } = touching;
  simulation.ball.control = { time: meeting.time, offset, height: ball.height, verticalVelocity: controlledVerticalVelocity(simulation, player, ball),
    ...(meeting.time > time ? { comesOn: { since: time, position, velocity, height, verticalVelocity, spin } } : {}) };
}

function controlledVerticalVelocity(simulation, player, touching) {
  if (simulationFirstTouchStyle(simulation, player, touching) !== 'trap') return -Math.abs(touching.verticalVelocity) * MATCH_SIM_DATA.ball.firstTouch.controlVerticalRetention;
  return -Math.min(SKILL_DATA.footTrap.maximumDownSpeed, Math.abs(touching.verticalVelocity) * SKILL_DATA.footTrap.verticalRetention);
}

export function followSimulationControl(simulation, owner, target) {
  const ball = simulation.ball, control = ball.control;
  if (!control) return false;
  if (simulation.time < control.time) { Object.assign(ball, predictSimulationBall(control.comesOn, simulation.time - control.comesOn.since)); return true; }
  const settings = MATCH_SIM_DATA.ball.firstTouch, elapsed = Math.max(0, simulation.time - control.time);
  const remaining = Math.exp(-elapsed * settings.controlFollowRate);
  const x = target.x - owner.position.x, y = target.y - owner.position.y;
  ball.position = { x: clampSimValue(owner.position.x + x + (control.offset.x - x) * remaining, -MATCH_SIM_DATA.pitch.length / 2, MATCH_SIM_DATA.pitch.length / 2),
    y: clampSimValue(owner.position.y + y + (control.offset.y - y) * remaining, -MATCH_SIM_DATA.pitch.width / 2, MATCH_SIM_DATA.pitch.width / 2) };
  Object.assign(ball, droppedFor(control, elapsed));
  ball.velocity = { x: owner.velocity.x + (x - control.offset.x) * remaining * settings.controlFollowRate,
    y: owner.velocity.y + (y - control.offset.y) * remaining * settings.controlFollowRate };
  ball.spin = rollingSpin(ball.velocity);
  if (!ball.height && Math.hypot(ball.position.x - target.x, ball.position.y - target.y) <= settings.controlSettleMetres) ball.control = null;
  return true;
}

export function usesContinuousSimulationControl(simulation) {
  // Old reference checkpoints promise their recorded physical outcome, including the former control rule.
  return simulation.clock.pauseHalfPreparation;
}
