const path = require('node:path');
const { openView, samplesOf } = require('../foot-report/drawn-match.cjs');
const { readLegSurface } = require('./leg-surface.cjs');

const SIDES = ['Left', 'Right'], NEAR_METRES = 1.3, LOW_METRES = 0.8;

/* Draws every picture of a recorded stretch as a phone shows it, and keeps where the ball is drawn and how far every leg
   near it is from its middle. */
async function drawBall(frames, { api, view }) {
  const { scene, soleOf } = await openView(view), { SRC, locate } = require(path.join(view, 'tests/support/game.cjs')), surfaceOf = await readLegSurface({ SRC, locate });
  return [...samplesOf(frames, api)].map(({ time, sample }) => {
    const shown = scene.actors.apply(sample) ?? sample;
    return { time, ball: { ...shown.ball.position }, motorBall: { ...sample.ball.position }, held: sample.ball.heldBy != null, carrier: carrierOf(sample.ball), skill: sample.ball.carry?.skill?.kind ?? null, struck: strikes(sample, time),
      away: distanceToCarrier(sample, shown.ball.position), legs: legsNear(scene.runtime, shown.ball.position, { surfaceOf, soleOf }) };
  });
}

const carrierOf = ({ ownerId, carry }) => ownerId ?? carry?.playerId ?? null;

const distanceToCarrier = ({ players, ball }, { x, z }) => {
  const carrier = players.find(({ id }) => id === carrierOf(ball));
  return carrier ? Math.hypot(carrier.position.x - x, carrier.position.z - z) : null;
};

// From the wind-up on, and just after the contact, the ball belongs to the strike.
const strikes = ({ players, ball, contacts }, time) => !!ball.strike || players.some(({ strike }) => strike) || contacts.some(event => ['pass', 'shot'].includes(event.type) && time >= event.time && time - event.time < 0.2);

function legsNear(runtime, ball, { surfaceOf, soleOf }) {
  if (ball.y > LOW_METRES) return [];
  return runtime.players.filter(actor => !actor.offPitch && Math.hypot(actor.model.position.x - ball.x, actor.model.position.z - ball.z) < NEAR_METRES)
    .flatMap(actor => SIDES.map(side => ({ id: actor.id, side, distance: surfaceOf(actor, side, ball), sole: soleOf(actor, side) })));
}

module.exports = { drawBall };
