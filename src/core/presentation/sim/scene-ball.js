import * as THREE from 'three';
import { BALL_R } from '../match3d/newview/runtime.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { createSimulationBallAnchor } from './scene-grip.js';

export function createSimulationBallView(ball, shadow, { runtime } = {}) {
  let previous = null;
  const anchor = createSimulationBallAnchor(runtime);
  return {
    apply(frame) {
      const point = frame.ball.position, elapsed = frame.physicsTime - (previous?.time ?? frame.physicsTime);
      if (previous && elapsed > 0 && elapsed <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds && !previous.held && frame.ball.heldBy == null) turnBall(ball, turnOf(frame.ball, { elapsed, from: previous.position }));
      ball.position.copy(anchor(frame));
      const opacity = ballExitOpacity(frame);
      paintBallExitOpacity(ball.material, opacity);
      const height = Math.max(0, ball.position.y - BALL_R);
      shadow.position.set(ball.position.x, .012, ball.position.z);
      shadow.scale.setScalar(1 + height * .35);
      shadow.material.opacity = (.45 / (1 + height * 1.4)) * opacity;
      previous = { time: frame.physicsTime, position: { ...point }, held: frame.ball.heldBy != null };
    },
  };
}

const turn = new THREE.Vector3();

// A loose ball turns as the match has it spin; one that somebody takes along at his feet rolls under them.
function turnOf({ spin, position }, { elapsed, from }) {
  return spin ? turn.copy(spin).multiplyScalar(elapsed) : turn.set(position.z - from.z, 0, from.x - position.x).divideScalar(BALL_R);
}

function turnBall(ball, turned) {
  const angle = turned.length();
  if (angle > 0) ball.rotateOnWorldAxis(turned.divideScalar(angle), angle);
}

function ballExitOpacity(frame) { return frame.ball.exitOpacity ?? 1; }

function paintBallExitOpacity(material, opacity) {
  const faded = opacity < 1;
  if (material.transparent !== faded) {
    material.transparent = faded;
    material.depthWrite = !faded;
    material.needsUpdate = true;
  }
  material.opacity = opacity;
}
