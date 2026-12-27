import { simulationFirstTouchStyle } from './first-touch-technique.js';
import SKILL_DATA from '../../data/match-sim-skills.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';
import { droppedFor } from './ball-drop.js';
import { rollingSpin } from './ball-spin.js';

// What he takes a ball down with, from the highest it comes in at to the lowest.
const TAKEN_WITH = [['head', 'headHeight'], ['chest', 'chestHeight'], ['thigh', 'thighHeight']];

export const simulationControlKind = height => TAKEN_WITH.find(([, lowest]) => height >= MATCH_SIM_DATA.ball.firstTouch[lowest])?.[0] ?? 'foot';

export function beginSimulationControl(simulation, contact, result) {
  const { player, fraction, previous } = contact, ball = simulation.ball;
  const position = { x: previous.x + (player.position.x - previous.x) * fraction,
    y: previous.y + (player.position.y - previous.y) * fraction };
  ball.control = { time: result.time, offset: { x: result.touching.position.x - position.x, y: result.touching.position.y - position.y },
    height: result.touching.height, verticalVelocity: controlledVerticalVelocity(simulation, player, result.touching) };
}

function controlledVerticalVelocity(simulation, player, touching) {
  if (simulationFirstTouchStyle(simulation, player, touching) !== 'trap') return -Math.abs(touching.verticalVelocity) * MATCH_SIM_DATA.ball.firstTouch.controlVerticalRetention;
  return -Math.min(SKILL_DATA.footTrap.maximumDownSpeed, Math.abs(touching.verticalVelocity) * SKILL_DATA.footTrap.verticalRetention);
}

export function followSimulationControl(simulation, owner, target) {
  const ball = simulation.ball, control = ball.control;
  if (!control) return false;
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
