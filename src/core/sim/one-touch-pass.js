import PASS_DATA from '../../data/player-passes.json';
import { settleSimulationPass } from './ball-events.js';
import { predictSimulationBall } from './ball-physics.js';
import { bootReaches, firstTimeBoot, passLetGo } from './first-time-strike.js';
import { releaseSimulationPass } from './pass-execution.js';
import { planPlayerPass } from './player-pass.js';

const { highestMetres, errorFactor } = PASS_DATA.oneTouch;

/* The player has let go of the pass button before the ball has come to his man, who plays it on as it comes, without taking it down. It is
   harder to hit clean than a ball that lies at his feet. One he has no boot for, too high or behind his back, he takes down first. */
export function playOneTouchPass(simulation, player, { touching, time }) {
  const asked = passLetGo(simulation, player);
  if (!asked || touching.height > highestMetres) return false;
  const plan = planPlayerPass(simulation, player, { ...asked, from: touching.position });
  if (!bootReaches(player, { ...plan, from: touching.position })) return false;
  settleSimulationPass(simulation, { position: touching.position, controlled: true, playerId: player.id, teamId: player.teamId, time });
  Object.assign(simulation.ball, touching, { flight: null, carry: null, control: null, teamId: player.teamId, lastTouchId: player.id, lastTouchTeamId: player.teamId });
  releaseSimulationPass(simulation, player, { ...plan, errorFactor, contactTime: time, strike: firstTimeBoot(simulation, player, { ...plan, time }) });
  Object.assign(simulation.ball, predictSimulationBall(simulation.ball, Math.max(0, simulation.time - time)));
  return true;
}
