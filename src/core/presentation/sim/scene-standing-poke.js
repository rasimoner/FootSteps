import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { keepOffGrass, standOnGrass } from './scene-boot.js';

const settings = SIM_VIEW_DATA.standingPoke, pose = SIM_VIEW_DATA.pose;
const toe = new THREE.Vector3();

export function poseStandingPokeFeet(runtime, actor, { sample, frame }) {
  const elapsed = frame.physicsTime - actor.act.t0;
  if (elapsed < settings.plantStart) return;
  plantSupportBoot(runtime, actor, elapsed);
  const hit = frame.contacts.findLast(event => event.type === 'tackle' && event.kind === 'standing' && event.fromId === sample.id
    && event.contact === 'ball' && event.time <= frame.physicsTime);
  if (hit) alignContactBoot(runtime, actor, { hit, time: frame.physicsTime });
  for (const side of ['Left', 'Right']) keepOffGrass(runtime, actor, side);
}

function plantSupportBoot(runtime, actor, elapsed) {
  actor.bones.LeftToeBase.getWorldPosition(toe);
  if (actor.scenePokePlant?.time !== actor.act.t0) {
    actor.scenePokePlant = { time: actor.act.t0, point: toe.clone().setY(0) };
  }
  const { point } = actor.scenePokePlant;
  const fade = 1 - THREE.MathUtils.smoothstep(elapsed, settings.releaseStart, settings.releaseEnd);
  const drift = Math.hypot(toe.x - point.x, toe.z - point.z);
  const weight = fade * Math.min(1, settings.maximumDrift / Math.max(settings.maximumDrift, drift));
  standOnGrass(runtime, actor, { side: 'Left', spot: point, weight });
}

function alignContactBoot(runtime, actor, {hit,time}) {
  if (!hit.toPos) return;
  const elapsed = time - hit.time;
  if (elapsed >= settings.touchFadeSeconds) return;
  const target = new THREE.Vector3(hit.toPos.x, pose.plantHeight, hit.toPos.y);
  if (target.distanceTo(actor.pos) <= pose.maximumFootReachMetres) {
    runtime.footIK(actor, 'Right', target, 1 - elapsed / settings.touchFadeSeconds);
  }
}
