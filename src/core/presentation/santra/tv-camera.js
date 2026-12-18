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
  const x = focusAlongPitch(ball.x + lead + attack * ahead,lens,frame.ball);
  const normalZ = lerp(ball.z * .86 - 1.32, ball.z + clamp(velocity.z * .12, -1.6, 1.6), edge);
  const touchline = nearTouchlineWeight(camera.aspect, ball.z);
  const z = restrainedFocus(normalZ, touchline);
  const weight = frame.tick === 0 || frame.physicsTime < lens.time ? 1 : 1 - Math.exp(-settings.response * Math.max(0, frame.physicsTime - lens.time));
  lens.time = frame.physicsTime;
  lens.x = lerp(lens.x, x, weight);
  lens.z = lerp(lens.z, z, weight);
  placeCamera(camera, lens, touchline);
}

function nearTouchlineWeight(aspect, ballDepth) {
  if (aspect >= settings.portrait) return 0;
  const { blendStart, blendEnd } = settings.portraitTouchline;
  return smoothstep(ballDepth, blendStart, blendEnd);
}

function restrainedFocus(z, touchline) {
  return lerp(z, Math.min(z, settings.portraitTouchline.focusLimit), touchline);
}

function placeCamera(camera, lens, touchline) {
  const z = restrainedFocus(lens.z, touchline);
  const { height, distance, fov } = blendFraming(camera.aspect, z, touchline);
  const offset = camera.aspect < settings.portrait ? 3.25 : lerp(10.7, 16.3, clamp((lens.x - 29) / 17, 0, 1));
  const pan = lens.full ? clamp(lens.x / 32, -1, 1) : 1;
  camera.position.set(lens.x - pan * offset, height, z + distance);
  camera.fov = fov;
  camera.lookAt(lens.x, 1.03, z);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

function blendFraming(aspect, z, touchline) {
  const normal = broadcastFraming(aspect, z), close = settings.portraitTouchline;
  return { height: lerp(normal.height, close.height, touchline), distance: lerp(normal.distance, close.distance, touchline),
    fov: lerp(normal.fov, close.fov, touchline) };
}

function broadcastFraming(aspect, z) {
  const portrait = aspect < settings.portrait;
  return {
    height: (portrait ? 18.5 : 11.85) + Math.max(0, z - 8) * .15,
    distance: portrait ? 37.5 : 28.25,
    fov: portrait ? clamp(39 / aspect, 44, 61) : clamp(35.5 * 1.74 / aspect, 30.6, 39.5),
  };
}

// Intersect the dragged screen ray with the turf at the selected player's depth.
export function pitchStick(input, camera, position) {
  const strength = Math.hypot(input.x,input.y);
  if (!strength || !camera || !position) return input;
  const origin = new T.Vector3(position.x,0,position.z);
  const pixel = origin.clone().project(camera);
  pixel.x += input.x / (100 * camera.aspect);
  pixel.y -= input.y / 100;
  const ray = new T.Raycaster();
  ray.setFromCamera(pixel,camera);
  const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0)),new T.Vector3());
  if (!hit || hit.equals(origin)) return input;
  const direction = hit.sub(origin).setLength(strength);
  return { ...input, x:direction.x, y:direction.z };
}

// Blend into the pan stop with matching slopes at both ends of the transition.
function focusAlongPitch(target,lens,ball) {
  if (!lens.manual || !ball.groundPass) return clamp(target,lens.full ? -49.8 : 2,49.8);
  const { start, end } = settings.passPan;
  const distance = Math.abs(target);
  if (distance <= start) return target;
  const t = Math.min(1,(distance-start)/(end-start));
  return Math.sign(target)*(start+(end-start)*t*(1-t/2));
}
