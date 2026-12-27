import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { predictSimulationBall } from './ball-physics.js';
import { knocked } from './ball-impact.js';
import { clampSimValue, pointDistance } from './geometry.js';

const settings = MATCH_SIM_DATA.goalkeeper.crossPunch;

function defendingCrossTeam(simulation, keeper) {
  const { ball } = simulation;
  if (keeper.slot !== 'GK' || !ball.flight?.cross || ball.flight.teamId === keeper.teamId || ball.shot ||
    ball.backpassTeamId === keeper.teamId || !usesCareerGameplayRules(simulation)) return null;
  return simulation.teams.find(team => team.id === keeper.teamId);
}

function needsPunch(ball) {
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y, ball.verticalVelocity);
  return ball.height >= settings.minimumHeight &&
    (ball.height > MATCH_SIM_DATA.ball.reachableHeight || speed > MATCH_SIM_DATA.goalkeeper.claimSpeed);
}

export function keeperCrossContactMotion(simulation, keeper, motion) {
  const team = defendingCrossTeam(simulation, keeper);
  if (!team || !simulationPenaltyAreaContains(team, motion.before.position) ||
    !simulationPenaltyAreaContains(team, motion.after.position)) return motion;
  if (!needsPunch(motion.before) && !needsPunch(motion.after)) return motion;
  return { ...motion, radius: settings.reach, reachableHeight: settings.maximumHeight };
}

export function punchSimulationCross(simulation, contact, { touching, time, remaining }) {
  const { player, previous, fraction } = contact, team = defendingCrossTeam(simulation, player);
  if (!team || !needsPunch(touching) || touching.height > settings.maximumHeight ||
    !simulationPenaltyAreaContains(team, touching.position)) return null;
  const root = { x: previous.x + (player.position.x - previous.x) * fraction, y: previous.y + (player.position.y - previous.y) * fraction };
  if (pointDistance(root, touching.position) > settings.reach + MATCH_SIM_DATA.clock.epsilon) return null;
  return releasePunchedCross(simulation, { player, root, direction: team.direction }, { touching, time, remaining });
}

function releasePunchedCross(simulation, { player, root, direction }, { touching, time, remaining }) {
  const released = punchFlight(touching, direction);
  settleSimulationPass(simulation, { position: touching.position, controlled: false, playerId: player.id, teamId: player.teamId, time });
  Object.assign(simulation.ball, predictSimulationBall(released, remaining), {
    ownerId: null, heldBy: null, flight: null, carry: null, control: null, assist: null, backpassTeamId: null,
    lastTouchId: player.id, lastTouchTeamId: player.teamId, excludedId: player.id,
    controlAfterTick: simulation.tick + player.limits.reactionTicks,
  });
  emitSimulationEvent(simulation, { type: 'keeperPunch', time, fromId: player.id, teamId: player.teamId,
    fromPos: root, toPos: { ...touching.position }, height: touching.height, success: true });
  return { before: released, seconds: remaining, startTime: time };
}

function punchFlight(ball, direction) {
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
  const forward = clampSimValue(speed * settings.speedFactor, settings.minimumSpeed, settings.maximumSpeed);
  return knocked(ball, { velocity: { x: direction * forward, y: ball.velocity.y * settings.sideFactor }, verticalVelocity: settings.liftSpeed });
}
