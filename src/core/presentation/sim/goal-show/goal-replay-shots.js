import GOAL_SHOW from '../../../../data/goal-show.json';

const { replay: tune } = GOAL_SHOW, EVEN_STEPS = 120;

/* The three shots a goal is shown again in, in the moments of the match: what prepared it, the strike as close and as slowly as one can
   follow it, and the ball on its way into the net. The second goes over into the third without a gap. `film` has the pictures of it, `netAt`
   is when the ball touches the net. */
export function planGoalShots(story, { ours, netAt, film }) {
  const strikeAt = story.steps.at(-1).time, [first, last] = film.ring.span(), struck = strikeAt + tune.strike.followSeconds;
  const build = preparing(story, { strikeAt, film }), strike = { name: 'strike', reel: film.ring, from: Math.max(first, strikeAt - tune.strike.leadSeconds), to: struck, rateAt: time => strikeRate(time - strikeAt) };
  const before = [build, strike].filter(Boolean).map(timed), left = tune.aimedSeconds[ours ? 'ours' : 'theirs'] - before.reduce((sum, { seconds }) => sum + seconds, 0);
  return [...before, intoTheNet({ reel: film.ring, struck, to: Math.min(last, netAt + tune.net.afterNetSeconds), left })];
}

// It takes what time is left. Of a ball that was on its way for longer than that only the end is shown.
function intoTheNet({ reel, struck, to, left }) {
  const [slowest, fastest] = tune.net.rate, from = Math.max(struck, to - left * fastest), rate = Math.max(slowest, (to - from) / left);
  return timed({ name: 'net', reel, from, to, rateAt: () => rate });
}

/* From just before the pass until the ball has gone some of its way; what comes right before the strike belongs to the next shot. Nothing
   prepares a penalty or a free kick but the run-up. Of what there are no pictures any more, the oldest ones there are stand for it. */
function preparing({ build }, { strikeAt, film }) {
  const { leadSeconds, spanSeconds, shortestSeconds, endsBeforeStrikeSeconds, runUpSeconds, rate } = tune.build, latest = strikeAt - endsBeforeStrikeSeconds;
  const wanted = build ? build.time - leadSeconds : strikeAt - runUpSeconds, to = Math.min(wanted + spanSeconds, latest), from = Math.min(wanted, to - shortestSeconds), reel = film.holding([from, to]);
  if (reel) return { name: 'build', reel, from, to, rateAt: () => rate };
  const [first] = film.ring.span(), until = Math.min(first + spanSeconds, latest);
  return until - first > shortestSeconds / 2 ? { name: 'build', reel: film.ring, from: first, to: until, rateAt: () => rate } : null;
}

// Slower and slower up to the strike, and as slow for a moment after it.
function strikeRate(sinceStrike) {
  const { rate, slowRate, slowsFromSeconds, slowestFromSeconds } = tune.strike, share = Math.max(0, Math.min(1, (sinceStrike + slowsFromSeconds) / (slowsFromSeconds - slowestFromSeconds)));
  return rate + (slowRate - rate) * share * share * (3 - 2 * share);
}

// How long it takes on the clock on the wall.
function timed(shot) {
  const step = (shot.to - shot.from) / EVEN_STEPS;
  let seconds = 0;
  for (let index = 0; index < EVEN_STEPS; index++) seconds += step / shot.rateAt(shot.from + (index + 0.5) * step);
  return { ...shot, seconds };
}
