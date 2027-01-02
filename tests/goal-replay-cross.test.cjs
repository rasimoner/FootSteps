const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadScene } = require('./support/simulation-scene.cjs');

const CORNER = { x: 52.2, z: 33.6 }, HEADER = { x: 44, z: 1 }, KICKED_AT = 0.35, FLIGHT_SECONDS = 1.3, HIGHEST_METRES = 7, MAN_METRES = 1.86, PICTURES = 30;
const SCREENS = { landscape: 844 / 390, portrait: 390 / 844 };

// A corner kick as it is shown before the header: the ball lies at the flag, is kicked and comes down in front of the goal.
function cornerKick(THREE) {
  const shareAt = time => Math.max(0, Math.min(1, (time - KICKED_AT) / FLIGHT_SECONDS));
  const ballAt = time => { const share = shareAt(time); return new THREE.Vector3(CORNER.x, 0.11 + 4 * HIGHEST_METRES * share * (1 - share) + 1.9 * share, CORNER.z).lerp(new THREE.Vector3(HEADER.x, 0.11 + 4 * HIGHEST_METRES * share * (1 - share) + 1.9 * share, HEADER.z), share); };
  const men = { taker: { x: CORNER.x + 0.4, z: CORNER.z + 0.4 }, guard: { x: 47, z: 26 }, marker: { x: 45.2, z: 1.6 }, scorer: HEADER };
  return { name: 'build', from: 0, to: 1.5, reel: { ballAt, posOf: key => new THREE.Vector3(men[key].x, 0, men[key].z) } };
}

async function seenOn(aspect) {
  const { searchShotPlace, shotCameraAt, isInPicture } = await loadScene(), THREE = await import('three'), shot = cornerKick(THREE), cast = { keys: ['taker', 'guard', 'marker', 'scorer'], scorer: 'scorer', end: 1, aspect };
  const search = searchShotPlace(shot, 'header', cast);
  while (search.waiting.length) search.searchOn();
  return Array.from({ length: PICTURES + 1 }, (_, index) => {
    const time = shot.to * index / PICTURES, ball = shot.reel.ballAt(time);
    return { time, ball, view: shotCameraAt(search.place, { shot, cast, time }), isInPicture: point => isInPicture(shotCameraAt(search.place, { shot, cast, time }), point, aspect) };
  });
}

const heightInPicture = (metres, { position, look, fov }) => metres / (2 * Math.tan(fov * Math.PI / 360) * position.distanceTo(look));

for (const [name, aspect] of Object.entries(SCREENS)) {
  test(`who takes a corner kick is big enough to be known, and the ball stays in the picture (${name})`, async () => {
    const pictures = await seenOn(aspect);
    assert.ok(heightInPicture(MAN_METRES, pictures[0].view) > 0.12, `${heightInPicture(MAN_METRES, pictures[0].view)} of the picture`);
    for (const { ball, time, isInPicture } of pictures) assert.ok(isInPicture(ball), `the ball is outside at ${time}`);
  });

  test(`the cross flies over the grass and is not lost before the stands (${name})`, async () => {
    const pictures = await seenOn(aspect), isOverGrass = ({ ball, view: { position } }) => {
      const reach = position.y / (position.y - ball.y), at = position.clone().lerp(ball, reach);
      return reach > 0 && Math.abs(at.x) < 56 && Math.abs(at.z) < 36;
    };
    const share = pictures.filter(isOverGrass).length / pictures.length;
    assert.ok(share > 0.75, `over the grass in ${Math.round(share * 100)}% of it`);
  });
}
