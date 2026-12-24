const { sceneFixture } = require('../../tests/support/simulation-scene.cjs');

const FRAME_SECONDS = 1 / 60, KEPT_FRAMES = 12, SWING_SECONDS = 0.35;

/* What the 3D view draws at a strike, read from the posed skeleton: how far the striking boot is from the ball at
   the recorded contact, how far behind the ball it was drawn back before, and how far it moved in the last picture
   before the contact (a boot that snaps onto the ball without a swing shows up as a jump). */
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
  const pictures = Math.floor((contact.time - Math.max(frames[0].physicsTime, contact.time - SWING_SECONDS)) / FRAME_SECONDS);
  const before = [];
  for (let picture = pictures; picture > 0; picture--) before.push(poseStriker(scene, frames, { time: contact.time - picture * FRAME_SECONDS, strike }));
  const boots = poseStriker(scene, frames, { time: contact.time, strike });
  const gap = foot => bootGap(scene, boots, foot), side = contact.strike?.foot ?? (gap('Left') < gap('Right') ? 'Left' : 'Right');
  return { distance: gap(side), swing: Math.max(0, ...before.map(pose => behindBall(pose, side, contact))),
    jump: before.length ? before.at(-1)[side].distanceTo(boots[side]) : null };
}

function poseStriker(scene, frames, { time, strike }) {
  const later = frames.findIndex(frame => frame.physicsTime >= time), index = later < 0 ? frames.length - 1 : Math.max(1, later);
  const [previousFrame, frame] = [frames[index - 1], frames[index]];
  const picture = scene.sample({ previousFrame, frame, accumulatorSeconds: time - previousFrame.physicsTime });
  picture.players = picture.players.filter(player => player.id === strike.playerId);
  scene.actors.apply(picture);
  const actor = scene.runtime.players.find(player => player.id === strike.playerId && !player.offPitch);
  const bone = name => actor.bones[name].getWorldPosition(new scene.THREE.Vector3());
  return { ball: new scene.THREE.Vector3().copy(picture.ball.position), Left: bone('LeftToeBase'), Right: bone('RightToeBase'),
    heels: { Left: bone('LeftFoot'), Right: bone('RightFoot') } };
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
