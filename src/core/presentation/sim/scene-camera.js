import * as THREE from 'three';
import { createBroadcastCamera } from '../match3d/newview/camera.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { observedSimulationGoal } from './scene-atmosphere.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { lookPastTheBall } from './look-past-the-ball.js';

export function manualPenaltyCameraShot(frame, { teamId, aspect }) {
  const restart = frame.ball.restart;
  if (restart?.teamId !== teamId || restart.kind !== 'penalty') return null;
  const settings = SIM_VIEW_DATA.penaltyCamera, framing = aspect < settings.portraitAspect ? settings.portrait : settings.landscape;
  const direction = Math.sign(frame.ball.position.x), line = MATCH_SIM_DATA.pitch.length / 2, spot = line - MATCH_SIM_DATA.deadBalls.penaltyDistance;
  const [ball, target] = [spot, line].map(x => new THREE.Vector3(direction * x, 0, 0)), position = new THREE.Vector3(direction * (spot - settings.back), settings.height, 0);
  return { position, look: lookPastTheBall(framing, { position, ball, target }), fov: framing.fov, returnSeconds: settings.returnSeconds };
}

export function createSimulationCamera(camera) {
  const broadcast = createBroadcastCamera(camera, { smoothTransitions: true });
  return {
    cut: () => broadcast.cut(),
    update(frame, seconds, view) {
      const { aspect, mode = 'auto' } = typeof view === 'number' ? { aspect: view } : view;
      const shot = simulationCameraShot(frame, mode);
      if (mode === 'auto' && ['shot', 'side', 'pen'].includes(shot.mode)) shot.framePoints = simulationCameraPoints(frame);
      shot.frameMargin = SIM_VIEW_DATA.camera.margin;
      broadcast.update({ ball: { p: new THREE.Vector3().copy(frame.ball.position) } }, shot, seconds, aspect);
      return broadcast.look;
    },
  };
}

export function simulationCameraShot(frame, mode) {
  const actor = player => player ? { pos: new THREE.Vector3().copy(player.position) } : null;
  const owner = frame.players.find(player => player.id === frame.ball.ownerId)
    ?? frame.players.reduce((nearest, player) => !nearest || new THREE.Vector3().copy(player.position).distanceTo(frame.ball.position)
      < new THREE.Vector3().copy(nearest.position).distanceTo(frame.ball.position) ? player : nearest, null);
  if (mode === 'close') return { mode, a: aheadOfShot(frame.ball) ?? actor(owner) };
  if (mode !== 'auto') return { mode, a: actor(owner) };
  return automaticSimulationCameraShot(frame, { actor, owner });
}

/* A shot is over before a camera that eases has caught up with it. Up close it aims ahead of the ball by as much as it falls behind, so
   that it is at the goal when the keeper meets the ball. */
function aheadOfShot({ shot, position, velocity }) {
  if (!shot || shot.saved || shot.rebound) return null;
  const metresToLine = MATCH_SIM_DATA.pitch.length / 2 - position.x * Math.sign(velocity.x), secondsToLine = Math.max(0, metresToLine / Math.max(Math.abs(velocity.x), 1));
  const seconds = Math.min(SIM_VIEW_DATA.camera.shotLeadSeconds, secondsToLine);
  return { pos: new THREE.Vector3(position.x + velocity.x * seconds, 0, position.z + velocity.z * seconds) };
}

function automaticSimulationCameraShot(frame, { actor, owner }) {
  const goal = observedSimulationGoal(frame);
  if (goal) return { mode: 'close', a: actor(frame.players.find(player => player.id === goal.fromId)) };
  const offside = offsideCameraShot(frame);
  if (offside) return offside;
  const shot = frame.ball.shot;
  const restartShot = penaltyRestartCameraShot(frame, actor);
  if (restartShot) return restartShot;
  if (!shot) return observedCameraCue(frame, actor) ?? { mode: 'tv' };
  return shootingCameraShot(frame, { actor, owner, shot });
}

function shootingCameraShot(frame, { actor, owner, shot }) {
  const shooter = frame.players.find(player => player.id === shot.fromId) ?? owner;
  const keeper = frame.players.find(player => player.slot === 'GK' && player.teamId !== shot.teamId);
  if (!shooter || !keeper) return { mode: 'tv' };
  const near = new THREE.Vector3().copy(shooter.position).distanceTo(keeper.position) < SIM_VIEW_DATA.camera.shotMinimumSeparationMetres;
  return { mode: shot.penalty ? 'pen' : near ? 'side' : 'shot', a: actor(shooter), b: actor(keeper) };
}

function offsideCameraShot(frame) {
  const event = frame.contacts.findLast(contact => contact.type === 'offside' && contact.time <= frame.physicsTime);
  if (!event || frame.physicsTime - event.time > SIM_VIEW_DATA.offside.seconds) return null;
  const ball = frame.ball.position, span = SIM_VIEW_DATA.offside.cameraHalfSpan;
  return { mode: 'stand', framePoints: [new THREE.Vector3().copy(ball),
    new THREE.Vector3(event.lineX, 0, ball.z - span), new THREE.Vector3(event.lineX, 0, ball.z + span)] };
}

function penaltyRestartCameraShot(frame, actor) {
  const restart = frame.ball.restart;
  if (restart?.kind === 'freeKick' && restart.delivery?.kind === 'direct') return { mode: 'shot',
    a: actor(frame.players.find(player => player.id === restart.takerId)),
    b: actor(frame.players.find(player => player.slot === 'GK' && player.teamId !== restart.teamId)) };
  return restart?.kind === 'penalty' ? { mode: 'pen', a: actor(frame.players.find(player => player.id === restart.takerId)),
    b: actor(frame.players.find(player => player.slot === 'GK' && player.teamId !== restart.teamId)) } : null;
}

function observedCameraCue(frame, actor) {
  const contact = frame.contacts.findLast(event => event.time <= frame.physicsTime && ['tackle', 'skill', 'yellow', 'red'].includes(event.type));
  const elapsed = contact ? frame.physicsTime - contact.time : Infinity;
  if (['tackle', 'skill'].includes(contact?.type)) return challengeCameraCue(frame, { contact, elapsed, actor });
  if (['yellow', 'red'].includes(contact?.type) && elapsed < SIM_VIEW_DATA.camera.cardCloseSeconds) {
    return { mode: 'close', a: actor(frame.players.find(player => player.id === contact.fromId)) };
  }
  return frame.ball.restart?.kind === 'corner' ? { mode: 'stand' } : null;
}

function challengeCameraCue(frame, { contact, elapsed, actor }) {
  if (!contact.closeUp || elapsed >= SIM_VIEW_DATA.camera.challengeCloseSeconds) return null;
  const carrier = frame.players.find(player => player.id === (contact.type === 'skill' ? contact.fromId : contact.toId));
  const defender = frame.players.find(player => player.id === (contact.type === 'skill' ? contact.toId : contact.fromId));
  return carrier && defender ? { mode: 'close', a: actor(carrier), b: actor(defender) } : null;
}

export function simulationCameraPoints(frame) {
  const ball = frame.ball, pitch = MATCH_SIM_DATA.pitch;
  const points = [new THREE.Vector3().copy(ball.position)];
  const attacking = frame.players.find(player => player.teamId === (ball.shot?.teamId ?? ball.teamId));
  if (!attacking) return points;
  const goalX = pitch.length / 2 * attacking.direction;
  if (!ball.shot && !ball.restart?.delivery?.target && Math.abs(goalX - ball.position.x) > SIM_VIEW_DATA.camera.goalApproachMetres) return points;
  points.push(new THREE.Vector3(goalX, pitch.goalHeight, -pitch.goalWidth / 2), new THREE.Vector3(goalX, 0, pitch.goalWidth / 2));
  const keeper = frame.players.find(player => player.slot === 'GK' && player.teamId !== attacking.teamId);
  if (keeper) points.push(new THREE.Vector3().copy(keeper.position).setY(1));
  points.push(...restartCameraParticipants(frame));
  return points;
}

function restartCameraParticipants(frame) {
  if (!frame.ball.restart?.delivery?.target) return [];
  const restart = frame.ball.restart, ball = frame.ball.position;
  return frame.players.filter(player => player.id === restart.takerId || player.teamId !== restart.teamId
    && Math.hypot(player.position.x - ball.x, player.position.z - ball.z) <= MATCH_SIM_DATA.refereeing.restartDistance + MATCH_SIM_DATA.deadBalls.wallSpacing)
    .map(player => new THREE.Vector3().copy(player.position).setY(1));
}
