import MATCH_SIM_DATA from '../../data/match-sim.json';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';

export function simulationShotGoalProjection(simulation, ball = simulation.ball) {
  const shot = simulation.ball.shot;
  const team = simulation.teams.find(candidate => candidate.id === shot?.teamId);
  if (!team || ball.velocity.x * team.direction <= 0) return null;
  const seconds = simulationBallSecondsToLine(ball, team.direction * (MATCH_SIM_DATA.pitch.length / 2 + MATCH_SIM_DATA.ball.radius));
  return Number.isFinite(seconds) ? { ...predictSimulationBall(ball, seconds), seconds } : null;
}

export function simulationShotProjectsInsideGoal(simulation, ball) {
  return simulationProjectionInsideGoal(simulationShotGoalProjection(simulation, ball));
}

// The whole ball goes between the posts and under the bar. Its height is that of its lowest point.
export function simulationProjectionInsideGoal(projection) {
  const { pitch, ball: { radius } } = MATCH_SIM_DATA;
  return projection != null && Math.abs(projection.position.y) + radius < pitch.goalWidth / 2 && projection.height + 2 * radius < pitch.goalHeight;
}
