import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { evaluateSimulationShot, simulationShotBody } from './shot-evaluation.js';
import { releaseSimulationShot, releaseOpenPlayShot, markSimulationPenaltyShot } from './shot-execution.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { releaseSimulationPass } from './pass-execution.js';
import { evaluateSimulationPass } from './pass-evaluation.js';
import { freeKickAimMetres, freeKickBendMetres } from './free-kick-curve.js';
import { hasDirectFreeKickView } from './free-kick-view-eligibility.js';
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

function cameraRelativeBearing(input, direction, reach) {
  const lateral = input.x ?? 0;
  if (Math.abs(lateral) < SANTRA_DATA.stick.deadZone) return 0;
  return direction * clampSimValue(lateral, -1, 1) * reach;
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
  const direction = Math.sign(target.x);
  const cameraAim = input.careerPenaltyAim ? SANTRA_DATA.careerPenalty.wideAimMetres : input.cameraAimMetres;
  target.y = manualShotLateral(input, { direction, cameraAim, fallback:target.y });
  target.height = settings.shotHeight * power;
  const style = { chip:'chip', hard:'drive', placed:'placed' }[input.kind] ?? 'drive';
  const factor = { chip:settings.chipSpeed, drive:input.kind === 'hard' ? settings.driveSpeed : 1, placed:settings.placedSpeed };
  option.power *= factor[style] * (settings.shotBase + settings.shotGain * power);
  const range = longShotProfile(option.distance, style);
  const bendMetres = input.freeKickAimControls ? freeKickBendMetres(input.freeKickAimControls.curve, direction) : 0;
  return { ...option, style, body: simulationShotBody(player, target), range, ...(bendMetres ? { bendMetres } : {}) };
}

function manualShotLateral(input, { direction, cameraAim, fallback }) {
  if (input.freeKickAimControls) return direction * freeKickAimMetres(input.freeKickAimControls.aim);
  return cameraAim ? cameraRelativeBearing(input, direction, cameraAim) : shotBearing(input, direction, fallback);
}

export function finishManualShot(simulation, player, input) {
  releaseOpenPlayShot(simulation, player, manualShotOption(simulation, player, input));
}

function manualPassFactor(input) {
  return settings.minPass + settings.passGain * powerOf(input);
}

// A tap commits the player's decision, including a risky pass, at the next controlled touch.
export function manualPassTarget(simulation, owner, { receiver, request, crossTarget }) {
  if (crossTarget) return crossTarget;
  const lead = request?.kind === 'inside' ? settings.shortLead : SANTRA_DATA.pass.lead;
  const target = { x: receiver.position.x + receiver.velocity.x * lead, y: receiver.position.y + receiver.velocity.y * lead };
  if (request?.kind === 'through') target.x += simulation.teams.find(team => team.id === owner.teamId).direction * settings.throughLead;
  return target;
}

export function manualPassOption(simulation, owner, command) {
  const { receiver, request } = command, cross = !!command.crossTarget;
  const option = evaluateSimulationPass(simulation, { toId: receiver.id, target: manualPassTarget(simulation, owner, command), cross,
    lofted: cross || request?.kind === 'loft' });
  if (cross) option.cross = true;
  if (request) option.powerFactor = manualPassFactor(request);
  option.charge = request?.power;
  return option;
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
    lofted: loftedRestart(restart.kind,input), powerFactor: manualPassFactor(input), charge: powerOf(input), restartKind: restart.kind };
}

function loftedRestart(kind,input) {
  if (kind === 'throwIn' || kind === 'kickoff') return false;
  return input.kind === 'loft' || (kind === 'corner' && powerOf(input) > .25) || powerOf(input) > .65;
}

function restartCameraAim(simulation, restart) {
  if (!restart.input.careerRestart) return null;
  if (restart.kind === 'penalty') return { careerPenaltyAim: true };
  const direction = simulation.teams.find(team => team.id === restart.teamId)?.direction;
  if (!hasDirectFreeKickView(restart, direction)) return null;
  return { cameraAimMetres: SANTRA_DATA.careerFreeKick.wideAimMetres, freeKickAimControls:restart.input.freeKickControl };
}

export function releaseManualRestart(simulation, taker, restart) {
  const { input, kind } = restart;
  if (kind === 'penalty' || (kind === 'freeKick' && !restart.indirect && input.action === 'shot')) {
    releaseSimulationShot(simulation, taker, manualShotOption(simulation, taker, { ...input, ...restartCameraAim(simulation, restart) }));
    if (kind === 'penalty') markSimulationPenaltyShot(simulation);
    else {
      simulation.ball.shot[kind] = true;
      Object.assign(simulation.events.at(-1), { restartKind: kind, penalty: false });
    }
    return;
  }
  const pass = manualRestartPass(simulation,restart,input);
  // The selected range already includes charge; changing both speeds shifts the landing point.
  if (kind === 'freeKick' && input.careerRestart && pass.lofted) delete pass.powerFactor;
  releaseSimulationPass(simulation, taker, pass);
  if (kind !== 'throwIn') return;
  const ball = simulation.ball, dead = MATCH_SIM_DATA.deadBalls;
  ball.height = dead.throwHeight;
  ball.verticalVelocity = dead.throwVerticalSpeed * pass.powerFactor;
}
