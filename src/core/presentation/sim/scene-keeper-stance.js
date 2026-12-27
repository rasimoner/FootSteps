import * as THREE from 'three';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';

const { stance: settings } = KEEPER_VIEW, { smoothstep } = THREE.MathUtils;
const READY = ['set', 'reacting', 'step', 'dive'];

/* How a keeper waits for the ball, each from 0 to 1: `ready` with bent knees and his hands before him as long as the others have it
   anywhere near, and `spread`, as big as he can, the nearer a man comes with it, and a little of that for every boot drawn back to shoot. */
export function keeperStance(sample, { ball }) {
  if (sample.slot !== 'GK') return { ready: 0, spread: 0 };
  const isThreatened = !!sample.keeperPresentation?.attempts && ball.teamId != null && ball.teamId !== sample.teamId, away = Math.hypot(ball.position.x - sample.position.x, ball.position.z - sample.position.z);
  return { ready: Number(READY.includes(sample.keeper.mode) || isThreatened && away < settings.readyMetres), spread: isThreatened ? spreadShare(sample, ball, away) : 0 };
}

function spreadShare({ velocity }, { ownerId, strike }, away) {
  const near = ownerId == null ? 0 : 1 - smoothstep(away, settings.spreadAtMetres, settings.spreadFromMetres), windUp = strike?.action === 'shot' ? settings.windUpShare : 0;
  return Math.max(near, windUp) * (1 - smoothstep(Math.hypot(velocity.x, velocity.z), settings.standsBelowSpeed, settings.runsAboveSpeed));
}
