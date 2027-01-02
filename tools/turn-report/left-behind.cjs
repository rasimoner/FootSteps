const RUNS_METRES_PER_SECOND = 0.3, TOUCHED_METRES = 0.02, PUSHED_METRES_PER_SECOND_SQUARED = 21, APART_METRES = 0.5, RUNAWAY_METRES = 1, LONG_SECONDS = 0.5, ROUNDING_SECONDS = 1e-6, CENTIMETRES = 100;

/* What the pictures of a run say about the ball of the man who runs off along `course`: the longest time it is behind him, on
   the picture and in the motor, how often it goes another way with a foot at it and how long without one, how deep a leg is in it, and
   the longest time the two balls are more than a step apart and how far apart they get. */
function readRun(pictures, course) {
  const seconds = pictures[1].time - pictures[0].time, way = { x: Math.cos(course), z: Math.sin(course) };
  return { behindSeconds: longest(pictures, picture => isBehind(picture, { ball: picture.ball, way })) * seconds, motorBehindSeconds: longest(pictures, picture => isBehind(picture, { ball: picture.motorBall, way })) * seconds, ...readPushes(pictures, seconds),
    deepestMetres: Math.max(0, ...pictures.filter(({ hasIt }) => hasIt).map(({ gap }) => -gap)), apartSeconds: longest(pictures, isApart) * seconds,
    farthestMetres: Math.max(0, ...pictures.filter(({ hasIt }) => hasIt).map(metresApart)) };
}

function longest(pictures, holds) {
  let lasts = 0, most = 0;
  for (const picture of pictures) {
    lasts = holds(picture) ? lasts + 1 : 0;
    most = Math.max(most, lasts);
  }
  return most;
}

// He is on his way already, and it lies on the wrong side of him for that.
function isBehind({ hasIt, man: { position, velocity } }, { ball, way }) {
  return hasIt && velocity.x * way.x + velocity.z * way.z > RUNS_METRES_PER_SECOND && (ball.x - position.x) * way.x + (ball.z - position.z) * way.z < 0;
}

const metresApart = ({ ball, motorBall }) => Math.hypot(ball.x - motorBall.x, ball.z - motorBall.z), isApart = picture => picture.hasIt && metresApart(picture) > APART_METRES;

/* A ball that rolls loses next to nothing from one picture to the next. Whatever else it does, somebody makes it do, and
   that takes a foot at the ball. One an opponent is about to take goes to his boot. */
function readPushes(pictures, seconds) {
  const pushes = pictures.slice(1, -1).flatMap((here, index) => pushAt([pictures[index], here, pictures[index + 2]], { index, seconds }));
  const goesOn = ({ index }, before) => before?.touched && before.index === index - 1;
  return { touches: pushes.filter((push, at) => push.touched && !goesOn(push, pushes[at - 1])).length, untouchedSeconds: pushes.filter(({ touched }) => !touched).length * seconds };
}

function pushAt(three, { index, seconds }) {
  const [before, here, after] = three, pushed = Math.hypot(after.ball.x - 2 * here.ball.x + before.ball.x, after.ball.z - 2 * here.ball.z + before.ball.z) / seconds ** 2;
  if (pushed <= PUSHED_METRES_PER_SECOND_SQUARED || !three.every(({ hasIt, isTaken }) => hasIt && !isTaken)) return [];
  return [{ index, touched: Math.min(...three.map(({ gap }) => gap)) < TOUCHED_METRES }];
}

function summarizeRuns(runs) {
  if (runs.length === 0) return { runs: 0 };
  const behind = runs.map(({ behindSeconds }) => behindSeconds), middle = values => values.toSorted((left, right) => left - right)[Math.floor(values.length / 2)] ?? 0, round = value => Number(value.toFixed(2));
  return { runs: runs.length, behindMedianSeconds: round(middle(behind)), behindLongestSeconds: round(Math.max(0, ...behind)), longBehind: behind.filter(isLong).length, motorLongestSeconds: round(Math.max(0, ...runs.map(run => run.motorBehindSeconds))),
    touchesPerRun: round(runs.reduce((sum, { touches }) => sum + touches, 0) / runs.length), untouchedSeconds: round(runs.reduce((sum, { untouchedSeconds }) => sum + untouchedSeconds, 0)), deepestCentimetres: round(Math.max(0, ...runs.map(run => run.deepestMetres)) * CENTIMETRES),
    apartMedianSeconds: round(middle(runs.map(({ apartSeconds }) => apartSeconds))), apartLongestSeconds: round(Math.max(0, ...runs.map(({ apartSeconds }) => apartSeconds))),
    apartFarthestMetres: round(Math.max(0, ...runs.map(({ farthestMetres }) => farthestMetres))), runaways: runs.filter(({ farthestMetres }) => farthestMetres > RUNAWAY_METRES).length };
}

// Half a second, but for how a sum of pictures is rounded.
const isLong = seconds => seconds > LONG_SECONDS + ROUNDING_SECONDS;

module.exports = { readRun, summarizeRuns, isLong };
