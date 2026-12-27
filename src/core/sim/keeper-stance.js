import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { activeStrike } from './strike-process.js';

const settings = MATCH_SIM_DATA.goalkeeper, { angle } = SAVES;

/* Stands ready while the ball is near enough for a shot: he moves in small steps only as far as the angle asks for, and has both
   feet on the ground from the moment a boot is drawn back. A shot against a keeper who has stood still long enough finds him set. */
export function prepareKeeperStance(simulation, { team, keeper, isRushing }) {
  const state = keeper.keeper, speed = Math.hypot(keeper.velocity.x, keeper.velocity.y), isThreatened = threatens(simulation, team);
  const plants = isThreatened && isBeingShotAt(simulation, team), stands = plants || isThreatened && isInPlace(simulation, keeper, speed);
  if (plants || stands && !isRushing) keeper.target = { ...keeper.position };
  state.setSeconds = stands && speed <= settings.setSpeed ? state.setSeconds + MATCH_SIM_DATA.clock.stepSeconds : 0;
  state.mode = modeOf(state, isRushing);
}

function modeOf({ setSeconds }, isRushing) {
  if (setSeconds >= settings.setSeconds) return 'set';
  return isRushing ? 'rush' : 'positioning';
}

function threatens({ ball }, team) {
  return ball.teamId !== team.id && pointDistance(ball.position, { x: -team.direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 }) < MATCH_SIM_DATA.shooting.threatDistance;
}

// Once he stands he lets the ball go a little way before he moves again.
function isInPlace(simulation, { position, target }, speed) {
  const patience = speed <= settings.setSpeed ? angle.restlessMetres : angle.arrivesWithinMetres;
  return pointDistance(position, target) <= (usesCareerGameplayRules(simulation) ? patience : settings.stepReach);
}

function isBeingShotAt(simulation, team) {
  return usesCareerGameplayRules(simulation) && simulation.ball.teamId !== team.id && activeStrike(simulation.ball)?.action === 'shot';
}
