// Who can be in a picture. What the others do with their feet nobody sees, so a phone need not work all of it out.
import { Frustum, Matrix4, Sphere } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { unseen: settings } = SIM_VIEW_DATA.pose;
const frustum = new Frustum(), projection = new Matrix4(), around = new Sphere();

/* Says of a place on the pitch whether somebody who is there can be seen through `camera`, standing or lying, or steps into
   its picture in a moment. The answers hold until the next camera is asked about. */
export function pictureOf(camera) {
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return ({ x, y, z }) => {
    around.center.set(x, y + settings.bodyCentreMetres, z);
    around.radius = settings.bodyRadiusMetres;
    return frustum.intersectsSphere(around);
  };
}

/* Whoever is out of the picture keeps his last pose for a while, each of them for a different one. The ball's own players
   never do: it is their boots that say where it is drawn. */
export function createRests(frame, camera) {
  if (!camera) return () => false;
  const inPicture = pictureOf(camera), { position: ball } = frame.ball, { ballMetres, everySeconds } = settings;
  const isWatched = ({ position }) => Math.hypot(position.x - ball.x, position.z - ball.z) < ballMetres || inPicture(position);
  return (actor, sample, order) => {
    if (!actor.sceneSampled || sample.relocated || isWatched(sample)) return false;
    const turnAt = time => Math.floor(time / everySeconds + order / frame.players.length);
    return turnAt(frame.physicsTime) === turnAt(actor.scenePoseTime);
  };
}
