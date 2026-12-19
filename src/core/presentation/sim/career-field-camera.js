import { followBall } from '../santra/tv-camera.js';
import { manualPenaltyCameraShot } from './scene-camera.js';
import { createFreeKickCameraReturn, manualFreeKickCameraShot } from './free-kick-camera.js';

function cutToShot(shot, { camera, aspect, lens, broadcast }) {
  // Leave a clean cut back to the chosen field view, not a pan across the stadium.
  lens.time = Infinity;
  broadcast.cut();
  camera.aspect = aspect;
  camera.fov = shot.fov;
  camera.position.copy(shot.position);
  camera.lookAt(shot.look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return shot.look;
}

export function createCareerFieldCamera() {
  const returnView = createFreeKickCameraReturn();
  let restartView = '';
  function clear() { restartView = ''; returnView.clear(); }
  function cut(shot, view) { clear(); return cutToShot(shot, view); }
  function update(frame, control, view) {
    const { aspect, mode, lens, broadcast, seconds } = view;
    const penalty = control.manual && manualPenaltyCameraShot(frame, { teamId: control.team.id, aspect });
    if (penalty) return cut(penalty, view);
    if (mode === 'tv') return updateTv(frame, control, view);
    clear();
    lens.time = Infinity;
    return broadcast.update(frame, seconds, { aspect, mode });
  }
  function updateTv(frame, control, view) {
    const { camera, aspect, lens, seconds } = view;
    const shot = control.manual && manualFreeKickCameraShot(frame, {
      teamId: control.team.id, aspect, waiting: control.waiting === 'freeKick', aim:view.freeKickAim,
    });
    if (shot) {
      restartView = 'freeKick';
      const look = cutToShot(shot, view);
      returnView.capture(camera);
      return look;
    }
    if (!control.manual) clear();
    camera.aspect = aspect;
    followBall(camera, lens, frame);
    restartView = returnView.apply(camera, seconds) ? 'return' : '';
    return view.tvLook;
  }
  return { update, cut, clear, get restartView() { return restartView; } };
}
