const path = require('node:path');
const { readLegSurface } = require('../ball-report/leg-surface.cjs');
const { openView, samplesOf } = require('../foot-report/drawn-match.cjs');
const { ball: { radius } } = require('../../src/data/match-sim.json');

const SIDES = ['Left', 'Right'], NEAR_METRES = 4, LEG_METRES = 1.4, LOW_METRES = 0.5;

/* Draws a recorded stretch as a phone shows it and keeps, for every picture, one man, the ball at his feet and how far his
   legs are from it. Only who comes near him is drawn with him: nobody else plays his ball. In a match that is played `speed`
   times as fast the pictures are further apart. */
async function openCarrierView(view) {
  const { SRC, locate } = require(path.join(view, 'tests/support/game.cjs')), surfaceOf = await readLegSurface({ SRC, locate });
  return async ({ frames, carrierId, speed }) => {
    const { scene, sampler } = await openView(view);
    return [...samplesOf(keepNear(frames, carrierId), sampler, { speed })].map(({ time, sample }) => readPicture({ scene, surfaceOf }, { time, sample, carrierId }));
  };
}

function keepNear(frames, id) {
  const near = new Set([id]);
  for (const { players } of frames) {
    const { position } = players.find(player => player.id === id);
    for (const player of players) if (Math.hypot(player.position.x - position.x, player.position.y - position.y) < NEAR_METRES) near.add(player.id);
  }
  return frames.map(frame => ({ ...frame, players: frame.players.filter(player => near.has(player.id)) }));
}

function readPicture({ scene, surfaceOf }, { time, sample, carrierId }) {
  const { ball } = scene.actors.apply(sample), man = sample.players.find(({ id }) => id === carrierId), actor = scene.runtime.players.find(({ id, offPitch }) => id === carrierId && !offPitch);
  const isNear = Math.hypot(ball.position.x - man.position.x, ball.position.z - man.position.z) < LEG_METRES && ball.position.y < LOW_METRES;
  return { time, ball: flat(ball.position), motorBall: flat(sample.ball.position), man: { position: flat(man.position), velocity: flat(man.velocity), heading: actor.heading }, hasIt: dribbles(sample, man), isTaken: isTaken(sample, man),
    gap: isNear ? Math.min(...SIDES.map(side => surfaceOf(actor, side, ball.position))) - radius : Infinity };
}

const flat = ({ x, z }) => ({ x, z });

// At his feet in open play; a strike, a trick and a special pass have their own way with it.
const dribbles = ({ phase, ball }, { id, strike }) => phase === 'playing' && (ball.ownerId ?? ball.carry?.playerId) === id && ball.heldBy == null && !strike && !ball.carry?.skill && !ball.passTechnique && !ball.restart;

// An opponent's boot is on its way to it: the ball goes to where that boot will be.
const isTaken = ({ players, ball: { touch } }, { teamId }) => touch != null && players.find(({ id }) => id === touch.playerId)?.teamId !== teamId;

module.exports = { openCarrierView };
