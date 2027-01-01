import { MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { smoothstep, lerp } = MathUtils, { followsBallPerSecond, turnsToBallPerSecond } = SIM_VIEW_DATA.restartCameraReturn, { DEFAULT_UP } = Object3D;

/* From behind a restart back to the camera that the player has chosen. The camera goes after the ball and swings out to where the chosen one stands, always on the
   side of the pitch, so that it flies neither over the ball nor through the stand; the ball stays where it is in the picture until the chosen view has it
   elsewhere. */
export function createRestartCameraReturn() {
  const from = { position: new Vector3(), besideBall: new Quaternion(), fromBall: new Vector3(), fov: 0, seconds: 0 }, anchor = new Vector3(), seen = new Vector3();
  let elapsed = Infinity;
  return {
    capture(camera, { seconds, ball }) {
      for (const point of [anchor, seen]) point.copy(ball);
      from.position.copy(camera.position);
      from.fromBall.copy(camera.position).sub(anchor);
      from.besideBall.copy(turnBesideBall(camera, ball));
      Object.assign(from, { fov: camera.fov, seconds });
      elapsed = 0;
    },
    clear() { elapsed = Infinity; },
    /* `camera` stands where the chosen view has it; says whether it is still on its way there. */
    apply(camera, { seconds, ball }) {
      elapsed += seconds;
      if (elapsed >= from.seconds) return false;
      anchor.lerp(ball, caughtUp(followsBallPerSecond, seconds));
      seen.lerp(ball, caughtUp(turnsToBallPerSecond, seconds));
      const share = smoothstep(elapsed, 0, from.seconds), towards = seen.clone().lerp(ball, share), besideBall = from.besideBall.clone().slerp(turnBesideBall(camera, ball), share);
      const height = lerp(from.position.y, camera.position.y, share), swung = swing(from.fromBall, camera.position.clone().sub(anchor), { share, pitchSide: -Math.sign(anchor.x) || 1 });
      camera.position.copy(anchor).add(swung).setY(height);
      camera.quaternion.copy(turnTo(towards, camera.position)).multiply(besideBall);
      camera.fov = lerp(from.fov, camera.fov, share);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return true;
    },
  };
}

// The ball leaves the boot all at once, and neither the camera nor its eye does.
const caughtUp = (perSecond, seconds) => 1 - Math.exp(-perSecond * seconds);

const turnTo = (ball, position) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, ball, DEFAULT_UP));

// How far its eye is turned away from the ball: where the ball stands in its picture.
const turnBesideBall = ({ position, quaternion }, ball) => turnTo(ball, position).invert().multiply(quaternion);

// On its way round the ball: no angle at all is on the side of the pitch.
function swing(begins, ends, { share, pitchSide }) {
  const angle = lerp(...[begins, ends].map(({ x, z }) => Math.atan2(z, x * pitchSide)), share), metres = lerp(Math.hypot(begins.x, begins.z), Math.hypot(ends.x, ends.z), share);
  return new Vector3(Math.cos(angle) * metres * pitchSide, 0, Math.sin(angle) * metres);
}
