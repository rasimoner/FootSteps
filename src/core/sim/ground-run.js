import { struck } from './ball-launch.js';
import { beginPath, endOf, placeWithin, stretchesUntil } from './ball-path.js';

/* How far a ball gets that is struck along the grass, and when. It slides, then it rolls, and the grass takes the same pace from it every
   second: so one that is struck twice as hard does the same in twice the time and gets four times as far. The way of a ball that leaves the
   boot at a metre a second therefore says it for all of them, and only where the boot meets the ball (`above`) makes another one. */
const { sqrt, min } = Math, UNTIL_IT_LIES_SECONDS = 60, slowRuns = new Map();

// How fast it has to leave the foot to lie still after so many metres.
export const paceToRunOut = (metres, { above }) => sqrt(metres / slowRun(above).at(-1).until);

// How far such a ball has got after a while, and how long it needs to get so far: Infinity when it does not.
export function runOnGrass({ pace, above }) {
  const stretches = slowRun(above);
  return {
    metresAfter(seconds) {
      const slowSeconds = seconds / pace, stretch = stretches.find(({ ends }) => slowSeconds <= ends);
      return placeWithin(stretch.way, slowSeconds - stretch.way.begins).x * pace * pace;
    },
    secondsTo(metres) {
      const slowMetres = metres / (pace * pace), stretch = stretches.find(({ until }) => slowMetres < until);
      if (!stretch) return Infinity;
      const { begins, motion: { position, velocity }, push } = stretch.way, left = slowMetres - position.x;
      return pace * (begins + 2 * left / (velocity.x + sqrt(velocity.x ** 2 + 2 * push.x * left)));
    }
  };
}

function slowRun(above) {
  if (!slowRuns.has(above)) {
    const way = beginPath(struck({ position: { x: 0, y: 0 }, height: 0 }, { velocity: { x: 1, y: 0 }, verticalVelocity: 0 }, { above }));
    slowRuns.set(above, [...stretchesUntil(way, UNTIL_IT_LIES_SECONDS)].map(stretch => ({ way: stretch, ends: endOf(stretch), until: placeWithin(stretch, min(stretch.lasts, UNTIL_IT_LIES_SECONDS)).x })));
  }
  return slowRuns.get(above);
}
