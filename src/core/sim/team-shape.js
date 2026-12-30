import { simulationBoxDepth, simulationBoxShape } from './box-defending.js';
import { simulationKeeperTarget } from './keeper-positioning.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import { backLineMetres } from './back-line.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { placeFromOwnGoal } from './own-goal.js';
import { clampSimValue } from './geometry.js';
import { compactDefensiveLength } from './team-orders.js';
import { careerMentalityAdvance } from './career-mentality.js';
import { teamApproach } from './tactical-approach.js';

export function teamOwnsSimBall(simulation, team) {
  return simulation.ball.teamId === team.id;
}

export function simTeamShape(simulation, team) {
  const attacking = teamOwnsSimBall(simulation, team);
  const base = attacking ? MATCH_SIM_DATA.shape.attacking : MATCH_SIM_DATA.shape.defending;
  const depth = simulationBoxDepth(simulation, team);
  const width = scaleSimulationWidth(depth ? simulationBoxShape(base, depth) : base, team, attacking);
  const settings = attacking || depth ? width : compactDefensiveShape(width, team);
  const advance = careerMentalityAdvance(simulation, team);
  const standsBeforeLine = !attacking && simulation.liveBall && usesCareerGameplayRules(simulation);
  const center = standsBeforeLine ? beforeBackLine(simulation, team, settings) : fitShapeCenter(centerByBall(simulation, team, { attacking, settings }), settings);
  return { ...settings, center, ...(advance ? { mentalityAdvance: advance } : {}) };
}

function centerByBall({ ball: { position } }, team, { attacking, settings }) {
  const localBall = position.x * team.direction, shift = MATCH_SIM_DATA.tactics.lineShift[team.tactics.line];
  const local = attacking ? localBall + settings.ballAheadCenter : localBall - settings.ballBehindCenter + shift - (team.tactics.approach === 'Kontra' ? teamApproach(team).defensiveDepth : 0);
  return { x: local * team.direction, y: position.y * settings.ballSideShift };
}

// The back line is where it is for its own reasons; the block stands before it.
function beforeBackLine(simulation, team, settings) {
  const { x } = placeFromOwnGoal(backLineMetres(simulation, team) + settings.length * DEFENCE_DATA.backLine.blockAheadShare, 0, team);
  return { x, y: fitShapeCenter({ x, y: simulation.ball.position.y * settings.ballSideShift }, settings).y };
}

function compactDefensiveShape(shape, team) {
  const lengthScale = compactDefensiveLength(team);
  return lengthScale === 1 ? shape : { ...shape, length: shape.length * lengthScale };
}

function scaleSimulationWidth(shape, team, attacking) {
  const approach = team.tactics.approach;
  const approachWidth = attacking && approach && approach !== 'Dengeli' ? teamApproach(team).attackWidthScale : 1;
  const scale = MATCH_SIM_DATA.tactics.widthScale[team.tactics.width ?? 'Normal'] * approachWidth;
  return scale === 1 ? shape : { ...shape, width: shape.width * scale, envelopeWidth: Math.min(MATCH_SIM_DATA.pitch.width - 2 * MATCH_SIM_DATA.pitch.targetMargin, shape.envelopeWidth * scale) };
}

function fitShapeCenter(center, shape) {
  const { length, width, targetMargin } = MATCH_SIM_DATA.pitch;
  const longitudinal = length / 2 - shape.envelopeLength / 2 - targetMargin;
  const lateral = width / 2 - shape.envelopeWidth / 2 - targetMargin;
  return { x: clampSimValue(center.x, -longitudinal, longitudinal), y: clampSimValue(center.y, -lateral, lateral) };
}

export function simAnchorPosition(team, player, shape) {
  const target = { x: shape.center.x + player.anchor.x * shape.length * team.direction, y: shape.center.y + player.anchor.y * shape.width };
  if (shape.mentalityAdvance && ['midfield', 'attack'].includes(player.line)) {
    target.x = clampSimValue(target.x + shape.mentalityAdvance * team.direction, shape.center.x - shape.envelopeLength / 2, shape.center.x + shape.envelopeLength / 2);
  }
  return target;
}

export function fitTeamTarget(target, shape) {
  return {
    x: clampSimValue(target.x, shape.center.x - shape.envelopeLength / 2, shape.center.x + shape.envelopeLength / 2),
    y: clampSimValue(target.y, shape.center.y - shape.envelopeWidth / 2, shape.center.y + shape.envelopeWidth / 2),
  };
}

export function simKeeperTarget(simulation, team) {
  if (simulation.liveBall) return simulationKeeperTarget(simulation, team);
  const { keeper } = MATCH_SIM_DATA.shape;
  const ownGoal = -MATCH_SIM_DATA.pitch.length / 2 * team.direction;
  const progress = simulation.ball.position.x * team.direction + MATCH_SIM_DATA.pitch.length / 2;
  const depth = clampSimValue(keeper.minimumDepth + progress * keeper.progressDepthFactor, keeper.minimumDepth, keeper.maximumDepth);
  return { x: ownGoal + depth * team.direction, y: clampSimValue(simulation.ball.position.y * keeper.sideFactor, -MATCH_SIM_DATA.pitch.goalWidth / 2, MATCH_SIM_DATA.pitch.goalWidth / 2) };
}
