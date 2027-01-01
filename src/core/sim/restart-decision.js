import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { simulationRuntime } from './simulation-runtime.js';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { hasDirectFreeKickView } from './free-kick-view-eligibility.js';
import { planCareerCorner, planSimulationCross } from './cross-delivery.js';
import { planSimulationGoalKick } from './goal-kick-delivery.js';
import { cornerRunup } from './corner-runup.js';

const { runup } = RESTART_DATA;

export function planSimulationRestart(simulation, restart, manual = false) {
  const taker = simulationRuntime(simulation).byId.get(restart.takerId);
  if (restart.kind === 'goalKick' && usesCareerGameplayRules(simulation)) return planSimulationGoalKick(simulation, taker, restart);
  const team = simulation.teams.find(candidate => candidate.id === restart.teamId);
  // The specialist can be far from the foul; judge the shot from its actual spot.
  const shooter = usesCareerGameplayRules(simulation) && hasDirectFreeKickView(restart, team.direction)
    ? { ...taker, position: restart.position } : taker;
  const shot = evaluateSimulationShot(simulation, shooter);
  if (restart.kind === 'penalty') return { kind: 'direct', target: shot.target };
  if (restart.kind === 'corner') return usesCareerGameplayRules(simulation) ? planCareerCorner(simulation, taker, { spot: restart.position, isPlayers: manual }) : planSimulationCross(simulation, taker);
  if (restart.kind !== 'freeKick') return { kind: 'short' };
  return freeKickDelivery(simulation, taker, { restart, shot });
}

function freeKickDelivery(simulation, taker, { restart, shot }) {
  const settings = RESTART_DATA.freeKick;
  const skill = (effectiveCareerSkill(taker, 'technique') + effectiveCareerSkill(taker, 'finishing')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const direct = !restart.indirect && shot.distance <= settings.maximumDistance && shot.distance >= settings.minimumDistance
    && shot.angle >= settings.minimumGoalAngle && skill >= settings.minimumSkill + shot.blocked * settings.blockedSkillCost
    && shot.blocked <= settings.maximumBlockedFraction;
  if (direct) return { kind: 'direct', target: shot.target };
  return shot.distance <= RESTART_DATA.delivery.maximumFreeKickDistance && Math.abs(restart.position.y) >= RESTART_DATA.delivery.wideFreeKickY
    ? planSimulationCross(simulation, taker) : { kind: 'short' };
}

export function simulationRestartStrikePosition(restart) {
  const target = restart.delivery?.target;
  if (!target) return { ...restart.position };
  const offset = restart.stage === 'runup' ? MATCH_SIM_DATA.ball.footOffset : runupOf(restart);
  if (restart.kind === 'corner') return cornerRunup(restart.position, offset);
  const pitch = MATCH_SIM_DATA.pitch, distance = pointDistance(restart.position, target);
  return { x: Math.max(-pitch.length / 2, Math.min(pitch.length / 2, restart.position.x - (target.x - restart.position.x) / distance * offset)),
    y: Math.max(-pitch.width / 2, Math.min(pitch.width / 2, restart.position.y - (target.y - restart.position.y) / distance * offset)) };
}

// Nobody wants to watch a long run-up to a ball that only opens the game again.
const runupOf = ({ kind }) => ({ goalKick: runup.goalKickDistance, corner: runup.corner.distance })[kind] ?? runup.distance;

export function simulationFreeKickShot(simulation, taker) {
  const option = evaluateSimulationShot(simulation, taker), settings = RESTART_DATA.freeKick;
  return { ...option, style: 'freeKick', power: settings.minimumSpeed + effectiveCareerSkill(taker, 'strength') / MATCH_SIM_DATA.attributes.maximum * settings.strengthSpeed };
}
