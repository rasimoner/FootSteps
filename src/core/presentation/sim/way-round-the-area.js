import { MathUtils, Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { lerp, smoothstep } = MathUtils, { eyeHeight, farthestEye, returnSeconds } = SIM_VIEW_DATA.cornerFlight, FULL_TURN = 2 * Math.PI;

/* From over the flag to the chosen camera, which may be on the other side of the pitch. What he looks at goes over from the one picture to the other, and the
   camera swings round it on the side of the pitch: the goal stays before him, and no stand comes in between. */
export function createWayRoundTheArea() {
  let from = null, elapsed = 0, angleThere = null;
  return {
    clear() { from = null; },
    setOut(camera) { [from, elapsed, angleThere] = [stanceOf(camera), 0, null]; },
    /* `camera` stands where the chosen view has it; says whether it is still on its way there. */
    follow(camera, seconds) {
      if (!from) return false;
      elapsed += seconds;
      if (elapsed >= returnSeconds) { from = null; return false; }
      const there = stanceOf(camera);
      // The chosen camera moves as well: if it comes by on the side of the goal, the way is still round by the pitch.
      if (angleThere != null) there.angle += Math.round((angleThere - there.angle) / FULL_TURN) * FULL_TURN;
      angleThere = there.angle;
      stand(camera, { from, there, share: smoothstep(elapsed, 0, returnSeconds) });
      return true;
    },
  };
}

// The point that a camera looks at, and where it stands from there: no angle at all is on the side of the pitch.
function stanceOf({ position, quaternion, fov }) {
  const ahead = new Vector3(0, 0, -1).applyQuaternion(quaternion), metres = ahead.y < 0 ? Math.min(farthestEye, (position.y - eyeHeight) / -ahead.y) : farthestEye;
  const look = ahead.multiplyScalar(metres).add(position), x = position.x - look.x, z = position.z - look.z;
  return { look, angle: Math.atan2(z, -x * Math.sign(look.x)), metres: Math.hypot(x, z), height: position.y, fov };
}

function stand(camera, { from, there, share }) {
  const [angle, metres, height, fov] = ['angle', 'metres', 'height', 'fov'].map(what => lerp(from[what], there[what], share)), look = from.look.clone().lerp(there.look, share);
  camera.position.set(look.x - Math.sign(look.x) * Math.cos(angle) * metres, height, look.z + Math.sin(angle) * metres);
  camera.lookAt(look);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
