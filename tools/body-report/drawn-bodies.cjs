const { openView, samplesOf } = require('../foot-report/drawn-match.cjs');

const NEAR_METRES = 1.2, TRUNK_METRES = 0.22, HEAD_METRES = 0.2, SECONDS_PER_MINUTE = 60;

/* How often one drawn body goes into another one: two backs, taken as lines from the hips to the neck, or a head and a
   back nearer to each other than flesh and bone allow. In seconds of every minute, for the men on their feet. */
async function readDrawnBodies(frames, { view }) {
  const { scene, sampler } = await openView(view), counted = { pictures: 0, trunks: 0, heads: 0 };
  for (const { sample } of samplesOf(frames, sampler)) {
    scene.actors.apply(sample);
    counted.pictures++;
    const bodies = sample.players.filter(isOnHisFeet).map(({ id }) => readBody(scene, id)), pairs = bodies.flatMap((left, index) => bodies.slice(index + 1).filter(right => left.trunk.start.distanceTo(right.trunk.start) < NEAR_METRES).map(right => [left, right]));
    counted.trunks += Number(pairs.some(([left, right]) => between(left.trunk, right.trunk) < TRUNK_METRES));
    counted.heads += Number(pairs.some(pair => headInside(scene, pair) || headInside(scene, pair.toReversed())));
  }
  const share = count => Math.round(count / counted.pictures * SECONDS_PER_MINUTE * 100) / 100;
  return { trunksSecondsPerMinute: share(counted.trunks), headsSecondsPerMinute: share(counted.heads) };
}

const isOnHisFeet = ({ duel }) => duel.state !== 'grounded' && duel.tackle?.kind !== 'sliding';

function readBody({ runtime, THREE }, id) {
  const { bones } = runtime.players.find(player => player.id === id && !player.offPitch), placeOf = name => bones[name].getWorldPosition(new THREE.Vector3());
  return { trunk: new THREE.Line3(placeOf('Hips'), placeOf('Neck')), head: placeOf('Head') };
}

const headInside = ({ THREE }, [{ head }, { trunk }]) => trunk.closestPointToPoint(head, true, new THREE.Vector3()).distanceTo(head) < HEAD_METRES;

// Two backs are asked at a few heights: they are nearly upright, and never cross.
function between(left, right) {
  return Math.min(...[0, 0.25, 0.5, 0.75, 1].map(share => { const place = left.at(share, left.start.clone()); return right.closestPointToPoint(place, true, place.clone()).distanceTo(place); }));
}

module.exports = { readDrawnBodies };
