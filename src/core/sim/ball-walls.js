import { thrownBack } from './ball-impact.js';
import { predictSimulationBall } from './ball-physics.js';

const LOOK_SECONDS = 0.02;

/* The way of a ball that runs into something other than the grass on its way: nets and boards. Each of the `walls` says how many metres
   `beyond` it a ball is, which way it pushes it back, its `normal`, and how. The way consists of pieces from one wall to the next; `struck`
   is when and where it first meets one, and how fast, null when it never does. */
export function wayBetweenWalls(start, walls, watchedSeconds) {
  const pieces = [{ begins: 0, ball: start }];
  let struck = null;
  for (let look = 1; look * LOOK_SECONDS <= watchedSeconds; look++) {
    const seconds = look * LOOK_SECONDS, { begins, ball } = pieces.at(-1), now = predictSimulationBall(ball, seconds - begins), caught = walls.reduce(heldBy, now);
    if (caught === now) continue;
    pieces.push({ begins: seconds, ball: caught });
    struck ??= { seconds, position: caught.position, height: caught.height, pace: Math.hypot(now.velocity.x, now.velocity.y, now.verticalVelocity) };
  }
  return { pieces, struck };
}

export function ballOnWay({ pieces }, seconds) {
  const { begins, ball } = pieces.findLast(piece => piece.begins <= seconds);
  return predictSimulationBall(ball, seconds - begins);
}

function heldBy(ball, { normal, beyond, ...yields }) {
  const metres = beyond(ball), { position, height } = ball;
  if (metres <= 0) return ball;
  const held = { ...ball, position: { x: position.x + normal.x * metres, y: position.y + normal.y * metres }, height: Math.max(0, height + normal.up * metres) };
  return thrownBack(held, { normal, ...yields });
}
