import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { evaluateSimulationShot, simulationShotBody } from './shot-evaluation.js';
import { releaseSimulationShot } from './shot-execution.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { releaseSimulationPass } from './pass-execution.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = SANTRA_DATA.derby, pitch = MATCH_SIM_DATA.pitch;
const side = pitch.width / 2;
const powerOf = input => clampSimValue(input.power ?? .4, 0, 1);

function shotBearing(input, direction, fallback) {
  const x = (input.x ?? 0) * direction, y = input.y ?? 0;
  if (Math.hypot(x,y) < SANTRA_DATA.stick.deadZone) return fallback;
  if (Math.abs(y) < settings.straightAim) return 0;
  const angle = Math.atan2(Math.abs(y),x) / (Math.PI / 4);
  const reach = input.kind === 'placed' ? settings.placedReach : settings.shotReach + settings.reachGain * powerOf(input);
  const wide = clampSimValue(angle - 1, 0, 1);
  return Math.sign(y) * (reach * Math.min(1,angle) + (side - reach) * wide ** 2);
}

// At long range the available launch angle limits carry. A weak strike can land short.
function longShotProfile(distance, style) {
  const range = settings.longShot;
  const weight = clampSimValue((distance - range.start) / range.ramp, 0, 1);
  if (!weight) return null;
  const slope = style === 'chip' ? range.chipSlope : range.driveSlope;
  return { weight, slope, spread: 1 + weight * range.angleGain, lineDepth:range.lineDepth };
}

export function manualShotOption(simulation, player, input) {
  const option = evaluateSimulationShot(simulation, player);
  const target = option.target, power = powerOf(input);
  target.y = shotBearing(input, Math.sign(target.x), target.y);
  target.height = settings.shotHeight * power;
  const style = { chip:'chip', hard:'drive', placed:'placed' }[input.kind] ?? 'drive';
  const factor = { chip:settings.chipSpeed, drive:input.kind === 'hard' ? settings.driveSpeed : 1, placed:settings.placedSpeed };
  option.power *= factor[style] * (settings.shotBase + settings.shotGain * power);
  const range = longShotProfile(option.distance, style);
  return { ...option, style, body: simulationShotBody(player, target), range };
}

export function finishManualShot(simulation, player, input) {
  releaseSimulationShot(simulation, player, manualShotOption(simulation, player, input));
}

export function manualPassFactor(input) {
  return settings.minPass + settings.passGain * powerOf(input);
}

export function careerGroundPassSpeed(distance, input) {
  const { tapRunoutMetres, chargedRunoutMetres } = SANTRA_DATA.careerGroundPass;
  const runout = tapRunoutMetres + (chargedRunoutMetres - tapRunoutMetres) * powerOf(input);
  return Math.sqrt(2 * MATCH_SIM_DATA.ball.rollingDeceleration * (distance + runout));
}

function restartDirection(restart, input, fallback) {
  let x = input.x ?? 0, y = input.y ?? 0;
  if (Math.hypot(x,y) < SANTRA_DATA.stick.deadZone) {
    x = fallback.x - restart.position.x; y = fallback.y - restart.position.y;
  }
  if (restart.kind === 'throwIn' || restart.kind === 'corner') y = -Math.sign(restart.position.y) * Math.max(settings.minimumInward,Math.abs(y));
  if (restart.kind === 'corner' || restart.kind === 'goalKick') x = -Math.sign(restart.position.x) * Math.max(settings.minimumInward,Math.abs(x));
  return { x, y };
}

export function manualRestartPass(simulation, restart, input) {
  const players = simulationRuntime(simulation).byId;
  const fallback = players.get(restart.receiverId).position;
  const aim = restartDirection(restart,input,fallback);
  const [min,max] = settings.restartRanges[restart.kind];
  const range = min + powerOf(input) * (max - min);
  const distance = Math.hypot(aim.x,aim.y) || 1;
  const target = { x: restart.position.x + aim.x * range / distance, y: restart.position.y + aim.y * range / distance };
  const team = simulation.teams.find(t=>t.id===restart.teamId);
  const candidates = team.players.filter(p=>!p.sentOff && p.id !== restart.takerId && p.slot !== 'GK');
  const nearest = candidates.sort((a,b)=>pointDistance(a.position,target)-pointDistance(b.position,target))[0];
  const assisted = !Math.hypot(input.x ?? 0,input.y ?? 0) && restart.kind === 'kickoff';
  return { toId: assisted ? restart.receiverId : nearest.id, target: assisted ? { ...fallback } : target,
    lofted: loftedRestart(restart.kind,input), powerFactor: manualPassFactor(input), restartKind: restart.kind };
}

function loftedRestart(kind,input) {
  if (kind === 'throwIn' || kind === 'kickoff') return false;
  return input.kind === 'loft' || (kind === 'corner' && powerOf(input) > .25) || powerOf(input) > .65;
}

export function releaseManualRestart(simulation, taker, restart) {
  const { input, kind } = restart;
  if (kind === 'penalty' || (kind === 'freeKick' && !restart.indirect && input.action === 'shot')) {
    finishManualShot(simulation, taker, input);
    simulation.ball.shot[kind] = true;
    Object.assign(simulation.events.at(-1), { restartKind: kind, penalty: kind === 'penalty' });
    return;
  }
  const pass = manualRestartPass(simulation,restart,input);
  releaseSimulationPass(simulation, taker, pass);
  if (kind !== 'throwIn') return;
  const ball = simulation.ball, dead = MATCH_SIM_DATA.deadBalls;
  ball.height = dead.throwHeight;
  ball.verticalVelocity = dead.throwVerticalSpeed * pass.powerFactor;
}
