import * as T from 'three';
import SANTRA_DATA from '../../../data/santra.json';
const { clamp, lerp, smoothstep } = T.MathUtils;
const settings = SANTRA_DATA.camera;

function cameraDirection(lens, frame) {
  if (!lens.full) return 1;
  return frame.players.find(p => p.teamId === frame.ball.teamId)?.direction ?? 1;
}

export function followBall(camera, lens, frame) {
  const { position: ball, velocity } = frame.ball;
  const v = camera.aspect, small = v < settings.portrait;
  const lead = clamp(velocity.x * settings.lookAhead, -settings.maxLead, settings.maxLead);
  const edge = smoothstep(Math.abs(ball.z), 16, 33);
  const ahead = small ? 1.6 : 6.6 - 3 * smoothstep(Math.abs(ball.z), 18, 33);
  const attack = cameraDirection(lens, frame);
  const x = clamp(ball.x + lead + attack * ahead, lens.full ? -49.8 : 2, 49.8);
  const z = lerp(ball.z * .86 - 1.32, ball.z + clamp(velocity.z * .12, -1.6, 1.6), edge);
  const weight = frame.tick === 0 || frame.physicsTime < lens.time ? 1 : 1 - Math.exp(-settings.response * Math.max(0, frame.physicsTime - lens.time));
  lens.time = frame.physicsTime;
  lens.x = lerp(lens.x, x, weight);
  lens.z = lerp(lens.z, z, weight);
  const offset = small ? 3.25 : lerp(10.7, 16.3, clamp((lens.x - 29) / 17, 0, 1));
  const elevation = (small ? 18.5 : 11.85) + Math.max(0, lens.z - 8) * .15;
  const pan = lens.full ? clamp(lens.x / 32, -1, 1) : 1;
  camera.position.set(lens.x - pan * offset, elevation, lens.z + (small ? 37.5 : 28.25));
  camera.fov = small ? clamp(39 / v, 44, 61) : clamp(35.5 * 1.74 / v, 30.6, 39.5);
  camera.lookAt(lens.x, 1.03, lens.z);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
