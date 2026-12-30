import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';

const settings = MATCH_SIM_DATA.careerPositioning.timedRun, { pitch, clock } = MATCH_SIM_DATA;

/* The man farthest forward drops off a little while there is room behind the back line. When his team-mate on the ball has looked up he runs at
   it, so that he is at full speed when he gets there, and breaks off if the pass has not come by then. A pass that comes too late, or a line
   that has stepped up in time, catches him offside. */
export function runBehindLine(simulation, { player, team, threshold }) {
  const { ball } = simulation, passer = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId), goal = pitch.length / 2;
  if (!passer || goal - threshold < settings.roomMetres || !looksForward(passer, team)) return null;
  const metresShort = threshold - player.position.x * team.direction, isRunning = isMoment(simulation) && metresShort > 0;
  const progress = isRunning ? Math.min(goal - pitch.targetMargin, threshold + settings.behindLineMetres) : threshold - settings.dropsOffMetres;
  return { x: progress * team.direction, y: isRunning ? player.position.y * settings.towardsGoalShare : player.position.y };
}

const looksForward = ({ heading }, { direction }) => Math.cos(heading) * direction >= settings.looksForwardCosine;

function isMoment({ tick, ball }) {
  const seconds = (tick - ball.ownerSinceTick) * clock.stepSeconds % settings.everySeconds;
  return seconds >= settings.startsSeconds && seconds <= settings.endsSeconds;
}
