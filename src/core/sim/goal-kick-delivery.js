import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { drawSimulationRandom } from './simulation-runtime.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';

const settings = RESTART_DATA.goalKick;
const kinds = Object.keys(settings.ranges);

export function planSimulationGoalKick(simulation, taker, restart) {
  const team = simulation.teams.find(candidate => candidate.id === restart.teamId);
  const candidates = team.players.filter(player => player.id !== taker.id && player.slot !== 'GK' && simulationPlayerAvailable(player));
  if (!candidates.length) return { kind: 'short' };
  const kind = chooseGoalKickKind(simulation, team, taker);
  const range = settings.ranges[kind];
  const preferred = candidates.filter(player => player.line === range.line);
  const receiver = chooseGoalKickReceiver(preferred.length ? preferred : candidates, { restart, direction: team.direction, range });
  return { kind, receiverId: receiver.player.id, target: receiver.target };
}

function chooseGoalKickKind(simulation, team, taker) {
  const base = settings.weights[taker.instruction] ?? settings.weights.balanced;
  const adjustment = settings.passingAdjustments[team.tactics.passingStyle] ?? [];
  const weights = base.map((weight, index) => Math.max(settings.minimumWeight, weight + (adjustment[index] ?? 0)));
  let draw = drawSimulationRandom(simulation) * weights.reduce((sum, weight) => sum + weight, 0);
  return kinds.find((_, index) => (draw -= weights[index]) < 0) ?? kinds.at(-1);
}

function chooseGoalKickReceiver(players, { restart, direction, range }) {
  const targets = players.map(player => ({ player, target: goalKickTarget(restart.position, player.position, { direction, range }) }));
  return targets.sort((left, right) => pointDistance(left.player.position, left.target) - pointDistance(right.player.position, right.target)
    || right.player.attributes.positioning - left.player.attributes.positioning)[0];
}

function goalKickTarget(spot, position, { direction, range }) {
  const lateral = position.y - spot.y;
  const forward = Math.max((position.x - spot.x) * direction, Math.abs(lateral) * settings.minimumForwardRatio, MATCH_SIM_DATA.clock.epsilon);
  const length = Math.hypot(forward, lateral);
  const distance = clampSimValue(length, range.minimum, range.maximum);
  const pitch = MATCH_SIM_DATA.pitch, margin = settings.touchlineMargin;
  const y = clampSimValue(spot.y + lateral / length * distance, -pitch.width / 2 + margin, pitch.width / 2 - margin);
  return { x: spot.x + direction * Math.sqrt(Math.max(0, distance ** 2 - (y - spot.y) ** 2)), y };
}
