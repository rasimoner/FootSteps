import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { simulationWorldPoint } from './scene-frame.js';

const { ball, goalkeeper } = MATCH_SIM_DATA;
const { releaseSeconds } = SIM_VIEW_DATA.openPlayStrike;

export function keeperPuntHandTarget(actor, frame) {
  const punt = frame.ball.keeperPunt;
  if (punt?.keeperId !== actor.id || frame.physicsTime >= punt.dropAt) return null;
  const { forward, right } = goalkeeper.punt;
  const sin = Math.sin(actor.heading), cos = Math.cos(actor.heading);
  const point = new THREE.Vector3(actor.pos.x + sin * forward + cos * right,
    goalkeeper.carryHeight + ball.radius, actor.pos.z + cos * forward - sin * right);
  const weight = 1 - THREE.MathUtils.smoothstep(punt.dropAt - frame.physicsTime, 0, goalkeeper.punt.prepareSeconds);
  return { point, weight };
}

export function poseKeeperPuntFoot(runtime, actor, frame) {
  if (!actor.keeper) return;
  const contact = frame.contacts.findLast(event => event.type === 'keeperDistribution' && event.kind === 'punt'
    && event.fromId === actor.id && event.height != null && event.time <= frame.physicsTime);
  if (!contact || frame.physicsTime - contact.time >= releaseSeconds) return;
  const target = simulationWorldPoint(contact.fromPos, contact.height);
  const toe = new THREE.Vector3(target.x, target.y, target.z)
    .addScaledVector(new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), -ball.radius);
  const weight = 1 - THREE.MathUtils.smoothstep(frame.physicsTime - contact.time, 0, releaseSeconds);
  runtime.footIK(actor, 'Right', toe, weight);
}
