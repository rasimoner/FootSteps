const { sceneFixture } = require('../../tests/support/simulation-scene.cjs');

const PICTURE_SECONDS = 0.016, KEPT_FRAMES = 14, SWING_SECONDS = 0.35, WATCHED_SECONDS = 0.5, LEAD_SECONDS = 0.15;

/* What the 3D view draws of a strike, read from the posed skeleton picture by picture, as a phone shows it: how far
   the striking boot is from the ball at the recorded contact, how far behind the ball it was drawn back before, the
   furthest either boot went between two pictures in the last half second (a boot that is put somewhere instead of
   moving there shows up as a jump), and how high the swing took it, measured from the hip. */
async function createContactPicture(api) {
  const scene = { ...await sceneFixture(), sample: api.sampleSimulationScene };
  let frames = [];
  return {
    begin() { frames = []; },
    observe(simulation) {
      frames.push(api.captureSimulationFrame(simulation));
      if (frames.length > KEPT_FRAMES) frames.shift();
    },
    read: strike => readContact(scene, frames, strike),
  };
}

function readContact(scene, frames, strike) {
  if (frames.length < 2) return null;
  const contact = frames.at(-1).contacts.findLast(event => event.type === strike.type && event.fromId === strike.playerId);
  const film = filmSwing(scene, frames, { contact, strike }), boots = film.at(-1);
  const gap = foot => bootGap(scene, boots, foot), side = contact.strike?.foot ?? (gap('Left') < gap('Right') ? 'Left' : 'Right');
  const since = time => film.filter(pose => pose.time >= time), drawn = since(contact.time - SWING_SECONDS), beganAt = contact.strike?.beganAt ?? contact.time - SWING_SECONDS;
  return { distance: gap(side), swing: Math.max(0, ...drawn.map(pose => behindBall(pose, side, contact))),
    jump: Math.max(...['Left', 'Right'].map(foot => furthestMove(film, since(Math.min(beganAt, contact.time - WATCHED_SECONDS)), foot))), raised: Math.max(...since(beganAt).map(pose => pose[side].y - pose.hip.y)) };
}

// From a little before the watched stretch, so that the stride has settled when the measuring starts, to the contact.
function filmSwing(scene, frames, { contact, strike }) {
  const from = Math.max(frames[0].physicsTime, Math.min(contact.strike?.beganAt ?? contact.time, contact.time - WATCHED_SECONDS) - LEAD_SECONDS);
  const pictures = Math.floor((contact.time - from) / PICTURE_SECONDS);
  return Array.from({ length: pictures + 1 }, (_, picture) => poseStriker(scene, frames, { time: contact.time - (pictures - picture) * PICTURE_SECONDS, strike }));
}

function furthestMove(film, swung, foot) {
  return Math.max(0, ...swung.map(pose => film.indexOf(pose)).filter(index => index > 0).map(index => film[index][foot].distanceTo(film[index - 1][foot])));
}

function poseStriker(scene, frames, { time, strike }) {
  const later = frames.findIndex(frame => frame.physicsTime >= time), index = later < 0 ? frames.length - 1 : Math.max(1, later);
  const [previousFrame, frame] = [frames[index - 1], frames[index]];
  const picture = scene.sample({ previousFrame, frame, accumulatorSeconds: time - previousFrame.physicsTime });
  picture.players = picture.players.filter(player => player.id === strike.playerId);
  scene.actors.apply(picture);
  const actor = scene.runtime.players.find(player => player.id === strike.playerId && !player.offPitch);
  const bone = name => actor.bones[name].getWorldPosition(new scene.THREE.Vector3());
  return { time, ball: new scene.THREE.Vector3().copy(picture.ball.position), Left: bone('LeftToeBase'), Right: bone('RightToeBase'),
    heels: { Left: bone('LeftFoot'), Right: bone('RightFoot') }, hip: bone('RightUpLeg') };
}

// From the ball's centre to the nearest point of the boot, heel to toe: a back-heel meets the ball with its other end.
function bootGap({ THREE }, pose, side) {
  return new THREE.Line3(pose.heels[side], pose[side]).closestPointToPoint(pose.ball, true, new THREE.Vector3()).distanceTo(pose.ball);
}

function behindBall(pose, side, contact) {
  const x = contact.toPos.x - contact.fromPos.x, z = contact.toPos.y - contact.fromPos.y, length = Math.hypot(x, z) || 1;
  return ((pose.ball.x - pose[side].x) * x + (pose.ball.z - pose[side].z) * z) / length;
}

module.exports = { createContactPicture };
