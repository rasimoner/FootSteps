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

/* Behind a corner the picture looks across the pitch along the goal line. The thumb means it just so, however much the picture leans: up is away from him, and
   aside is along the touchline. */
export const directionAcrossThePitch = (input, side) => ({ ...input, x: -input.x * side, y: -input.y * side });

// 1 from the far side of the pitch, -1 from the one where the broadcast stands.
export const sideLookedFrom = camera => Math.sign(camera.getWorldDirection(ray).z);
