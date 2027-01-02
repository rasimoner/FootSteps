import GOAL_SHOW from '../../../../data/goal-show.json';
import { R } from '../../../random.js';

const { choice } = GOAL_SHOW, SPECTACULAR = ['volley', 'bicycle', 'freeKick'];

/* Which celebration suits a goal. The draw is seeded by the goal itself, so that the same match celebrates the same way, and
   no celebration is seen twice in a row: `remember` is told of the ones the player has picked himself. */
export function createCelebrationPicker() {
  let last = null;
  return {
    pick(goal, scene) {
      const fitting = choice.situations[situationOf(goal, scene)].filter(kind => kind !== last);
      last = fitting[Math.floor(R(seedOf(goal))() * fitting.length)];
      return last;
    },
    remember(kind) { last = kind; },
  };
}

// `ours` is whether the user's team has scored, `metresToBall` how far the scorer is from the ball in the net.
export function situationOf({ score, teamId, matchTime }, { ours, kind, metresToBall }) {
  if (!ours) return 'theirs';
  const ahead = score[teamId] - Object.entries(score).find(([id]) => id !== teamId)[1];
  if (ahead < 0) return metresToBall <= choice.fetchesWithinMetres ? 'fetch' : 'behind';
  if (matchTime >= choice.lateMatchSeconds && ahead <= 1) return ahead ? 'lateWinner' : 'lateEqualiser';
  return situationOfStrike(kind) ?? (ahead >= choice.farAhead ? 'farAhead' : 'usual');
}

const situationOfStrike = kind => kind === 'header' ? 'header' : SPECTACULAR.includes(kind) ? 'spectacular' : null;

const MILLISECONDS = 1000;
const seedOf = ({ time, shotId }) => Math.round(time * MILLISECONDS) ^ (shotId << 1);

// Which celebration a swipe on one of the buttons stands for; directions are up, right, down, left.
export const swipedCelebration = (button, direction) => choice.swipes[button]?.[direction] ?? null;

export const celebrationName = kind => choice.names[kind];
