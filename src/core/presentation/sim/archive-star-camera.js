import STAR_RECORDING_DATA from '../../../data/star-recording.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const settings = STAR_RECORDING_DATA.portraitCamera;

export function archivedNearbyOpponent(frame, playerId) {
  const star = frame.players.find(player => player.id === playerId);
  if (!star) return null;
  const opponents = frame.players.filter(player => player.teamId !== star.teamId);
  const gap = player => Math.hypot(player.position.x - star.position.x, player.position.y - star.position.y);
  opponents.sort((a, b) => gap(a) - gap(b));
  return opponents[0] && gap(opponents[0]) <= settings.maximumNearbyDistance ? opponents[0].id : null;
}

// The full portrait view is narrow; frame the actual duel instead of cropping
// the defender. Do not change the live replay camera or any sampled positions.
export function fitArchivedPortraitDuel(camera, { star, opponent, ball, aspect }) {
  if (!star || !opponent || aspect >= SIM_VIEW_DATA.replay.camera.tallAspect) return;
  const look = star.clone().lerp(opponent, .5);
  look.y += settings.lookHeight;
  const points = [star, opponent, ball, elevated(star), elevated(opponent)];
  camera.lookAt(look); camera.updateMatrixWorld(true);
  const pull = Math.min(settings.maximumPull, Math.max(1, ...points.map(point => projectedPull(point, camera))));
  camera.position.sub(look).multiplyScalar(pull).add(look);
  camera.lookAt(look); camera.updateMatrixWorld(true);
}

function elevated(point) { const raised = point.clone(); raised.y += settings.bodyHeight; return raised; }

function projectedPull(point, camera) {
  const projection = point.clone().project(camera);
  return Math.max(Math.abs(projection.x) / settings.horizontalMargin, Math.abs(projection.y) / settings.verticalMargin);
}
