import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import STRIKE_DATA from '../../data/match-sim-strikes.json';

const { gaits, arrivalRadius } = MATCH_SIM_DATA.movement, { reach } = SANTRA_DATA.stick;
const speedOf = ({ velocity }) => Math.hypot(velocity.x, velocity.y);

// A runner strikes out of his last step; below this speed he stands over the ball and draws his leg back.
export const isOnTheRun = owner => speedOf(owner) >= STRIKE_DATA.runningSpeed;

/* When the last step of a strike that began on the run ends at the ball, as long as nobody lets go of the button first:
   a shot takes its time, a pass is under way as soon as the bar is full. */
export function lastStepEnd({ action, beganAt }) {
  const { downswingSeconds, lastStepSeconds = MATCH_SIM_DATA.clock.stepSeconds + downswingSeconds } = STRIKE_DATA[action];
  return beganAt + lastStepSeconds;
}

/* A stick let go under the strike button does not mean "stop", and it does not mean "faster" either. He goes on the way
   he was running, as fast as he was running, unless the sprint button asks for more; a touch still ahead of him he
   runs down first. */
export function runningCourse(owner, { gait, touch }) {
  const speed = speedOf(owner), kept = gaitFor(owner, speed), faster = gaits[gait] > gaits[kept];
  const stride = (faster ? reach : restingDistance(owner, speed)) / speed;
  const ahead = { x: owner.position.x + owner.velocity.x * stride, y: owner.position.y + owner.velocity.y * stride };
  return { ahead, dribbles: true, gait: faster ? gait : kept, target: touch ? { ...touch } : ahead };
}

// The slowest gait in which he can keep this speed.
function gaitFor({ limits, carrySpeedRatio }, speed) {
  const names = Object.keys(gaits).sort((one, other) => gaits[one] - gaits[other]), epsilon = MATCH_SIM_DATA.clock.epsilon;
  return names.find(name => gaits[name] * limits.maxSpeed * carrySpeedRatio >= speed - epsilon) ?? names.at(-1);
}

// A target he could just stop at is one he runs towards at the speed he has.
const restingDistance = ({ limits }, speed) => arrivalRadius + speed ** 2 / (2 * limits.acceleration);
