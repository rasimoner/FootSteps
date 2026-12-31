import ATTACK_DATA from '../../data/match-sim-attack.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const settings = ATTACK_DATA.fastBreak, { stepSeconds } = MATCH_SIM_DATA.clock;

/* The ball has just been won and most of the other team are still ahead of where they should be: there is no better moment to go for goal, and it
   is over as soon as enough of them are behind the ball again. */
export function isFastBreak(simulation, team) {
  if (!usesCareerGameplayRules(simulation) || simulation.ball.teamId !== team.id || simulation.ball.restart) return false;
  if ((simulation.tick - team.ownershipChangedTick) * stepSeconds > settings.seconds) return false;
  const ball = simulation.ball.position.x * team.direction, rivals = simulation.teams.find(({ id }) => id !== team.id).players;
  return rivals.filter(({ slot, sentOff, position }) => slot !== 'GK' && !sentOff && position.x * team.direction > ball).length <= settings.mostBehindBall;
}

// How many go with the ball: they run at the line at once, instead of taking up their places.
export const breakRunners = available => available.filter(({ line }) => line === 'attack').toSorted((left, right) => right.anchor.x - left.anchor.x).slice(0, settings.runners);

export const breakPassPreference = (simulation, team) => (isFastBreak(simulation, team)
  ? ({ fromPos, target }) => Math.max(0, (target.x - fromPos.x) * team.direction) * settings.passProgressValue : null);

export const breakCarryValue = (simulation, team, { progress }) => (isFastBreak(simulation, team) ? Math.max(0, progress) * settings.carryProgressValue : 0);
