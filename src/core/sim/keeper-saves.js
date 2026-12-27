import { effectiveCareerKeeperSkill } from './career-attributes.js';
import { simulationShotProjectsInsideGoal } from './shot-trajectory.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { emitSimulationEvent } from './ball-events.js';
import { claimSimulationKeeperBall } from './keeper-possession.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { markSimulationShotOnTarget } from './shot-execution.js';
import { simulationScorpionDeflection } from './keeper-scorpion.js';
import { predictSimulationBall } from './ball-physics.js';
import { canHold, deflectedSave } from './keeper-save-technique.js';
import { fallAfterSave, isKeeperDown } from './keeper-fall.js';
import { hasPassedKeeper } from './keeper-meeting.js';

export function saveSimulationShot(simulation, contact, remaining) {
  const { player, touching, time } = contact, team = simulation.teams.find(candidate => candidate.id === player.teamId);
  if (!simulationPenaltyAreaContains(team, touching.position)) return false;
  const meeting = contact.scorpion ? null : shotRecord(simulation).keeper.meeting, kind = countSave(simulation, contact, meeting);
  if (kind === 'catch') {
    Object.assign(simulation.ball, touching);
    claimSimulationKeeperBall(simulation, player, { time, kind: 'save' });
  } else parryKeeperShot(simulation, contact, { remaining, kind, team });
  if (meeting) fallAfterSave(simulation, player, { meeting, mood: kind === 'catch' ? 'caught' : 'live' });
  return true;
}

const shotRecord = ({ events, ball }) => events[ball.shot.eventIndex];

// Decides how he saves it and writes that down.
function countSave(simulation, contact, meeting) {
  const { player, touching, time, difficulty } = contact, { shot } = simulation.ball;
  const onTarget = simulationShotProjectsInsideGoal(simulation, touching);
  if (onTarget) markSimulationShotOnTarget(simulation);
  const kind = contact.scorpion ? 'scorpion' : keeperSaveKind(simulation, contact, meeting?.technique);
  if (onTarget) simulation.statistics.teams[player.teamId].saves++;
  shot.saved = true;
  Object.assign(shotRecord(simulation).keeper, { contact: true, saved: onTarget });
  shot.assistId = null;
  const timing = keeperSaveTiming(contact), recordedDifficulty = Math.max(difficulty, timing.lastMoment ? MATCH_SIM_DATA.goalkeeper.lastMomentDifficulty : 0);
  player.keeper.lastSave = { kind, difficulty: recordedDifficulty, time };
  shot.saveEventIndex = emitSimulationEvent(simulation, { type: 'save', time, fromId: player.id, toId: shot.fromId,
    fromPos: { ...contact.keeperPosition }, toPos: { ...touching.position }, kind, difficulty: recordedDifficulty, reachDifficulty: difficulty, ...timing, success: true, onTarget,
    reactionAt: player.keeper.reactionAt, height: touching.height, ...(meeting ? { technique: meeting.technique } : {}) });
  return kind;
}

// He has thrown himself at a shot that went past him, and lies there all the same.
export function fallBeaten(simulation, { keeper: record }) {
  const meeting = record?.meeting;
  if (!meeting || meeting.reached || !hasPassedKeeper(simulation, meeting)) return;
  const keeper = simulationRuntime(simulation).byId.get(meeting.keeperId);
  if (!isKeeperDown(keeper)) fallAfterSave(simulation, keeper, { meeting, mood: 'beaten' });
}

function keeperSaveKind(simulation, contact, technique) {
  const kind = rolledSaveKind(simulation, contact);
  return kind === 'catch' && technique && !canHold(technique) ? 'parry' : kind;
}

function rolledSaveKind(simulation, { player, touching, difficulty }) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const handling = effectiveCareerKeeperSkill(player, 'handling') / MATCH_SIM_DATA.attributes.maximum;
  const speed = Math.hypot(touching.velocity.x, touching.velocity.y, touching.verticalVelocity);
  const quality = settings.catchBase + handling * settings.handlingWeight - speed / MATCH_SIM_DATA.shooting.minimumPower * settings.speedHandlingCost - difficulty * settings.reachHandlingCost;
  const roll = drawSimulationRandom(simulation);
  return roll < Math.max(0, quality) ? 'catch' : difficulty > 1 - settings.tipThreshold || roll > 1 - settings.tipThreshold ? 'tip' : 'parry';
}

function parryKeeperShot(simulation, contact, { remaining, kind, team }) {
  const { touching, player } = contact, ball = kind === 'scorpion' ? simulationScorpionDeflection(touching, team.direction) : { ...touching, ...turnedAside(simulation, contact, { kind, team }) };
  Object.assign(simulation.ball, predictSimulationBall(ball, remaining), { lastTouchId: player.id, lastTouchTeamId: team.id,
    excludedId: player.id, controlAfterTick: simulation.tick + player.limits.reactionTicks, assist: null, backpassTeamId: null });
}

function turnedAside(simulation, { touching, difficulty, keeperPosition }, { kind, team }) {
  const settings = MATCH_SIM_DATA.goalkeeper, technique = simulation.events[simulation.ball.shot.eventIndex].keeper.meeting?.technique;
  if (kind !== 'tip') return deflectedSave({ technique, touching, keeperY: keeperPosition.y, direction: team.direction });
  const side = touching.position.y >= keeperPosition.y ? 1 : -1, speed = Math.hypot(touching.velocity.x, touching.velocity.y);
  return { velocity: { x: touching.velocity.x * settings.tipSpeedFactor * difficulty, y: touching.velocity.y + side * speed * settings.tipSideWeight }, verticalVelocity: touching.verticalVelocity };
}

function keeperSaveTiming({ player, touching, keeperPosition, time, movementSpent = 0 }) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const skillSpeed = settings.diveSpeed + effectiveCareerKeeperSkill(player, 'reflexes') / MATCH_SIM_DATA.attributes.maximum * settings.reflexDiveSpeed
    + player.attributes.acceleration / MATCH_SIM_DATA.attributes.maximum * settings.accelerationDiveSpeed;
  const extension = Math.max(0, Math.abs(touching.position.y - keeperPosition.y) - settings.bodyReach);
  const reactionMarginSeconds = time - player.keeper.reactionAt - (extension + movementSpent) / skillSpeed;
  return { reactionMarginSeconds, lastMoment: extension > 0 && reactionMarginSeconds <= settings.lastMomentSeconds };
}
