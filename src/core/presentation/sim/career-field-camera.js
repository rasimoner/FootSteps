import { followBall } from '../santra/tv-camera.js';
import { manualPenaltyCameraShot } from './scene-camera.js';
import { manualCornerCameraShot } from './corner-camera.js';
import { manualFreeKickCameraShot } from './free-kick-camera.js';
import { createFarCornerFlight } from './far-corner-flight.js';
import { createRestartCameraReturn } from './restart-camera-return.js';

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

/* Behind the ball at a restart that the player takes himself. The free kick has its own view in the broadcast only. */
function ownRestartShot(frame, control, { aspect, mode, freeKickAim }) {
  const teamId = control.team.id, { waiting } = control;
  const penalty = manualPenaltyCameraShot(frame, { teamId, aspect });
  if (penalty) return { kind: 'penalty', ...penalty };
  const corner = manualCornerCameraShot(frame, { teamId, aspect, waiting: waiting === 'corner' });
  if (corner) return { kind: 'corner', ...corner };
  const freeKick = mode === 'tv' && manualFreeKickCameraShot(frame, { teamId, aspect, waiting: waiting === 'freeKick', aim: freeKickAim });
  return freeKick ? { kind: 'freeKick', ...freeKick } : null;
}

export function createCareerFieldCamera() {
  const returnView = createRestartCameraReturn(), flight = createFarCornerFlight();
  let restartView = '';
  function clear() { restartView = ''; clearWayBack(); }
  function clearWayBack() { flight.clear(); returnView.clear(); }
  function cut(shot, view) { clear(); return cutToShot(shot, view); }
  function update(frame, control, view) {
    const shot = control.manual ? ownRestartShot(frame, control, view) : null;
    if (shot) return standBehind(shot, view, frame);
    if (!control.manual) clear();
    const look = chosenView(frame, view);
    restartView = flight.follow(frame, control, view) || (returnView.apply(view.camera, { seconds: view.seconds, ball: frame.ball.position }) ? 'return' : '');
    return look;
  }
  function standBehind(shot, view, frame) {
    const look = cutToShot(shot, view);
    restartView = shot.kind;
    clearWayBack();
    if (shot.kind === 'corner' && isFromFarSide(frame)) flight.wait(frame, view.camera);
    else returnView.capture(view.camera, { seconds: shot.returnSeconds, ball: frame.ball.position });
    return look;
  }
  return { update, cut, clear, get restartView() { return restartView; } };
}

// Across the pitch from where the chosen cameras stand.
const isFromFarSide = ({ ball: { restart } }) => restart.position.y < 0;

function chosenView(frame, { camera, aspect, mode, lens, broadcast, seconds, tvLook }) {
  if (mode !== 'tv') { lens.time = Infinity; return broadcast.update(frame, seconds, { aspect, mode }); }
  camera.aspect = aspect;
  followBall(camera, lens, frame);
  return tvLook;
}
