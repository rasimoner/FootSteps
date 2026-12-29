const { openView } = require('../foot-report/drawn-match.cjs');
const { readLegSurface } = require('../ball-report/leg-surface.cjs');
const { ball: { radius: BALL_RADIUS } } = require('../../src/data/match-sim.json');
const path = require('node:path');

const PICTURES_PER_SECOND = 60, SIDES = ['Left', 'Right'], DEGREES = 180 / Math.PI, STANDING_SPEED = 0.5, SETS_OFF_STEPS = 4, NEAR_METRES = 20, DUEL_METRES = 1;
const GLOVE = { longMetres: 0.17, thickMetres: 0.031 }; // from the wrist to the finger tips, and from the bones to the palm

/* What a phone shows of all this: which way the chest and the head of the drawn men go from the ball, how far a neck is turned, and how
   far the gloves and the boots of a keeper are from the drawn ball when he saves it. */
async function openWatcherView(view) {
  const { SRC, locate } = require(path.join(view, 'tests/support/game.cjs')), { scene, sampler } = await openView(view), surfaceOf = await readLegSurface({ SRC, locate });
  const pictures = createPictures(scene, sampler);
  return {
    readShot: shot => readShot(shot, { scene, surfaceOf, pictures }),
    readStretch: frames => readStretch(frames, { scene, pictures }),
  };
}

// Sixty pictures a second, and one at each of the moments asked for.
function createPictures(scene, sampler) {
  return function* pictures(frames, moments = []) {
    let index = 1;
    for (const time of timesOf(frames, moments)) {
      while (frames[index].physicsTime < time) index++;
      const sample = sampler.sampleSimulationScene({ previousFrame: frames[index - 1], frame: frames[index], accumulatorSeconds: time - frames[index - 1].physicsTime });
      yield { time, sample, ball: scene.actors.apply(sample).ball, soon: frames[Math.min(frames.length - 1, index + SETS_OFF_STEPS)] };
    }
  };
}

function timesOf(frames, moments) {
  const start = frames[0].physicsTime, end = frames.at(-1).physicsTime, usual = Array.from({ length: Math.floor((end - start) * PICTURES_PER_SECOND) }, (_, picture) => start + picture / PICTURES_PER_SECOND);
  return [...usual, ...moments.filter(moment => moment > start && moment < end)].toSorted((left, right) => left - right);
}

function readShot({ frames, keeperId, shot, outcome }, { scene, surfaceOf, pictures }) {
  const { type, technique, time: endsAt } = outcome ?? {}, savedAt = type === 'save' ? endsAt : Infinity, read = { technique };
  for (const { time, sample, ball } of pictures(frames, [shot.time, savedAt])) {
    const keeper = sample.players.find(({ id }) => id === keeperId);
    if (time === shot.time) Object.assign(read, { atShot: readLook(scene, { player: keeper, ball }) });
    if (time === savedAt) Object.assign(read, { gapMetres: gapToBall(scene, { surfaceOf, id: keeperId, ball }) });
  }
  return read;
}

// Read picture by picture: the next one moves the same bodies on.
function readStretch(frames, { scene, pictures }) {
  const looks = [];
  for (const { sample, ball, soon } of pictures(frames)) looks.push(...sample.players.filter(player => defends(player, sample)).map(player => ({ ...readLook(scene, { player, ball }), stands: isStill(player) && isStill(soon.players.find(({ id }) => id === player.id)) })));
  return looks;
}

// Who has set off a moment later is taking his first step.
const isStill = ({ velocity: { x, y = 0, z = 0 } }) => Math.hypot(x, y, z) < STANDING_SPEED;

// Whoever is in a duel with the ball at his feet has his body to the man, and which way it lies from him says nothing.
const isWithin = metres => metres > DUEL_METRES && metres < NEAR_METRES;

const defends = ({ teamId, duel, position, slot }, { ball }) => slot !== 'GK' && ball.teamId !== teamId && !ball.restart && duel.state !== 'grounded' && isWithin(Math.hypot(ball.position.x - position.x, ball.position.z - position.z));

const actorOf = ({ runtime }, id) => runtime.players.find(player => player.id === id && !player.offPitch);

// In degrees away from the ball, seen from above; the head also from the chest it is on, whichever way that leans.
function readLook(scene, { player: { id }, ball }) {
  const { bones } = actorOf(scene, id), [chest, head] = [bones.Spine2, bones.Head].map(bone => frontOf(scene, bone)), at = placeOf(scene, bones.Head), way = Math.atan2(ball.position.x - at.x, ball.position.z - at.z);
  return { chest: apart(Math.atan2(chest.x, chest.z), way), head: apart(Math.atan2(head.x, head.z), way), neck: head.angleTo(chest) * DEGREES };
}

const frontOf = ({ THREE }, bone) => new THREE.Vector3(0, 0, 1).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));

const placeOf = ({ THREE }, bone) => bone.getWorldPosition(new THREE.Vector3());

const apart = (left, right) => Math.abs(Math.atan2(Math.sin(left - right), Math.cos(left - right))) * DEGREES;

// From the nearest of his gloves and boots to the skin of the ball; below nothing when it goes into the ball.
function gapToBall(scene, { surfaceOf, id, ball }) {
  const actor = actorOf(scene, id), centre = new scene.THREE.Vector3().copy(ball.position);
  return Math.min(...SIDES.map(side => gloveTo(scene, { actor, side, centre })), ...SIDES.map(side => surfaceOf(actor, side, centre))) - BALL_RADIUS;
}

function gloveTo(scene, { actor, side, centre }) {
  const hand = actor.bones[`${side}Hand`], wrist = placeOf(scene, hand), size = actor.model.scale.y, along = new scene.THREE.Vector3(side === 'Left' ? 1 : -1, 0, 0).applyQuaternion(hand.getWorldQuaternion(new scene.THREE.Quaternion()));
  return new scene.THREE.Line3(wrist, wrist.clone().addScaledVector(along, GLOVE.longMetres * size)).closestPointToPoint(centre, true, new scene.THREE.Vector3()).distanceTo(centre) - GLOVE.thickMetres * size;
}

module.exports = { openWatcherView };
