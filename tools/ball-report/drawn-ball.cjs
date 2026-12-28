const path = require('node:path');
const { openView, samplesOf } = require('../foot-report/drawn-match.cjs');
const { readLegSurface } = require('./leg-surface.cjs');

const SIDES = ['Left', 'Right'], NEAR_METRES = 1.3, LOW_METRES = 0.8;
const KEPT_SECONDS = 7, REPLAY_MARGIN_SECONDS = 0.3, SLOW_PICTURE_SECONDS = 0.5 / 60;

/* Draws every picture of a recorded stretch as a phone shows it, and keeps where the ball is drawn and how far every leg
   near it is from its middle. */
async function drawBall(frames, { view }) {
  const { scene, soleOf, sampler } = await openView(view), { SRC, locate } = require(path.join(view, 'tests/support/game.cjs')), surfaceOf = await readLegSurface({ SRC, locate });
  return [...samplesOf(frames, sampler)].map(({ time, sample }) => {
    const shown = scene.actors.apply(sample) ?? sample;
    return { time, ball: { ...shown.ball.position }, motorBall: { ...sample.ball.position }, held: sample.ball.heldBy != null, carrier: carrierOf(sample.ball), isTaken: isTaken(sample), skill: sample.ball.carry?.skill?.kind ?? null, struck: strikes(sample, time),
      away: distanceToCarrier(sample, shown.ball.position), legs: legsNear(scene.runtime, shown.ball.position, { surfaceOf, soleOf }) };
  });
}

/* The same pictures the way a goal is shown again: the last seconds before each of `ends`, played back slowly. Where the
   live picture had the ball at nobody's feet, there is nothing to look at. */
async function drawBallAgain(frames, { view, ends }) {
  const shown = [];
  for (const end of ends) shown.push(...await playBack(frames.filter(({ physicsTime }) => physicsTime > end - KEPT_SECONDS && physicsTime < end), { view }));
  return shown;
}

async function playBack(frames, { view }) {
  const { scene, soleOf, sampler } = await openView(view), { SRC, locate } = require(path.join(view, 'tests/support/game.cjs')), surfaceOf = await readLegSurface({ SRC, locate }), { runtime, THREE } = scene;
  const mesh = new THREE.Object3D(), replay = scene.api.createSimulationReplay(runtime, mesh, new THREE.PerspectiveCamera()), live = [];
  for (const { time, sample } of samplesOf(frames, sampler)) {
    const picture = scene.actors.apply(sample) ?? sample;
    mesh.position.copy(picture.ball.position);
    replay.record(picture);
    live.push({ time, motorBall: { ...sample.ball.position }, away: distanceToCarrier(sample, picture.ball.position), carrier: carrierOf(sample.ball), held: sample.ball.heldBy != null, struck: strikes(sample, time) });
  }
  const [first] = runtime.players.filter(actor => !actor.offPitch), pictures = [];
  if (!replay.start({ type: 'goal', eventTime: live.at(-1).time - REPLAY_MARGIN_SECONDS, key: first.key, fromId: first.id, direction: 1 })) throw new Error('there is nothing to show again');
  const { start, end } = replay.metadata;
  for (let time = start; time < end; time += SLOW_PICTURE_SECONDS) {
    replay.seek((time - start) / (end - start), 1);
    for (const actor of runtime.players) actor.model.updateMatrixWorld(true);
    pictures.push({ ...live.findLast(picture => picture.time <= time), time, ball: { ...mesh.position }, legs: legsNear(runtime, mesh.position, { surfaceOf, soleOf }) });
  }
  return pictures;
}

const carrierOf = ({ ownerId, carry }) => ownerId ?? carry?.playerId ?? null;

// An opponent's boot is on its way to it.
const isTaken = ({ players, ball }) => {
  const teamOf = playerId => players.find(({ id }) => id === playerId)?.teamId;
  return ball.touch != null && teamOf(ball.touch.playerId) !== teamOf(carrierOf(ball));
};

const distanceToCarrier = ({ players, ball }, { x, z }) => {
  const carrier = players.find(({ id }) => id === carrierOf(ball));
  return carrier ? Math.hypot(carrier.position.x - x, carrier.position.z - z) : null;
};

// From the wind-up on, a heel's and a punt's too, and just after the contact, the ball belongs to the strike.
const strikes = ({ players, ball, contacts }, time) => !!ball.strike || !!ball.keeperPunt || !!ball.passTechnique || players.some(({ strike }) => strike) || contacts.some(event => ['pass', 'shot'].includes(event.type) && time >= event.time && time - event.time < 0.2);

function legsNear(runtime, ball, { surfaceOf, soleOf }) {
  if (ball.y > LOW_METRES) return [];
  return runtime.players.filter(actor => !actor.offPitch && Math.hypot(actor.model.position.x - ball.x, actor.model.position.z - ball.z) < NEAR_METRES)
    .flatMap(actor => SIDES.map(side => ({ id: actor.id, side, distance: surfaceOf(actor, side, ball), sole: soleOf(actor, side) })));
}

module.exports = { drawBall, drawBallAgain };
