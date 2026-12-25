import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { hipHeight, placeBoot, toeFromBody, worldFromBody } from './scene-boot.js';

const { shortSteps: settings } = SIM_VIEW_DATA.pose, { clamp, lerp } = THREE.MathUtils;

/* A pass leaves the moment the button is let go, wherever the runner is in his stride. With the button down he runs in
   shorter, lower steps: neither leg trails far behind him, and there is always a boot near the grass to stand on.
   Call this between the run and the feet on the grass. */
export function shortenSteps(runtime, actor, { sample, frame, seconds }) {
  const pace = seconds / settings.easeSeconds, before = actor.sceneShortSteps ?? 0;
  const share = actor.sceneShortSteps = clamp(before + (readiesPass(sample, frame) ? pace : -pace), 0, 1);
  if (share === 0) return;
  actor.model.position.y -= share * Math.max(0, hipHeight(actor) - settings.hipMetres * sizeOf(actor));
  actor.model.updateMatrixWorld(true);
  for (const side of ['Left', 'Right']) holdBack(runtime, actor, { side, share });
}

function readiesPass({ id, strike }, { ball: { readied } }) {
  return !strike && readied?.playerId === id && readied.action === 'pass';
}

function holdBack(runtime, actor, { side, share }) {
  const toe = toeFromBody(actor, side), farthest = -settings.trailMetres * sizeOf(actor);
  if (toe.z >= farthest) return;
  const target = toe.setZ(lerp(toe.z, farthest, share)).setY(Math.max(toe.y, share * settings.clearMetres));
  placeBoot(runtime, actor, { side, target: worldFromBody(actor, target), turn: 0, weight: 1 });
}
