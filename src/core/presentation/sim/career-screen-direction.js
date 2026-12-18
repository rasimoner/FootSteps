import { Vector3 } from 'three';

const playerOnScreen = new Vector3(), ray = new Vector3(), eye = new Vector3();
const aimStep = .01;

// Invert the camera's ground-plane projection at the player, not at the ball.
// The stick angle is measured in screen pixels; preserve its original strength.
export function careerScreenDirection(input, position, camera) {
  const strength = Math.hypot(input.x, input.y);
  if (!strength) return input;
  playerOnScreen.copy(position).project(camera);
  ray.set(playerOnScreen.x + input.x * aimStep / camera.aspect, playerOnScreen.y - input.y * aimStep, playerOnScreen.z);
  eye.setFromMatrixPosition(camera.matrixWorld);
  ray.unproject(camera).sub(eye);
  if (ray.y >= 0) return input;
  const offset = ray.multiplyScalar(-eye.y / ray.y).add(eye).sub(position);
  const length = Math.hypot(offset.x, offset.z);
  if (!length || !Number.isFinite(length)) return input;
  return { ...input, touchSteering:true, x: offset.x * strength / length, y: offset.z * strength / length };
}
