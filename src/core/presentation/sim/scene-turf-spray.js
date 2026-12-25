import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';

const settings = SIM_VIEW_DATA.turfSpray, { lerp } = THREE.MathUtils, MILLISECONDS = 1000;

/* The bits of grass a hard shot along the ground tears out. Where each one is follows from the contact and the time
   alone, so the slow-motion replay, forwards or backwards, shows what the live picture showed. */
export function createTurfSpray(scene) {
  const mesh = createBits(), bit = new THREE.Object3D();
  let shot = null, bits = [];
  scene.add(mesh);
  function paint(time) {
    const elapsed = shot ? time - shot.time : -1;
    mesh.visible = elapsed >= 0 && elapsed < settings.lifeSeconds;
    if (!mesh.visible) return;
    bits.forEach((flight, index) => {
      placeBit(bit, flight, elapsed);
      mesh.setMatrixAt(index, bit.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    paint,
    observe({ contacts, physicsTime }) {
      const latest = contacts.findLast(contact => contact.time <= physicsTime && tearsGrass(contact));
      if (latest && latest.time !== shot?.time) { shot = latest; bits = bitsOf(latest); }
      paint(physicsTime);
    },
    reset() { shot = null; mesh.visible = false; },
  };
}

function createBits() {
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial(), settings.count);
  mesh.material.userData.outlineParameters = { visible: false };
  mesh.frustumCulled = false;
  mesh.visible = false;
  for (let index = 0; index < settings.count; index++) mesh.setColorAt(index, new THREE.Color(settings.colors[index % settings.colors.length]));
  return mesh;
}

const tearsGrass = ({ type, power, height = 0 }) => type === 'shot' && power >= settings.minimumPower && height <= settings.maximumBallHeight;

// How every bit leaves the ground: the bits of one shot are always the same ones.
function bitsOf({ time, fromPos, toPos }) {
  const random = R(Math.round(time * MILLISECONDS)), between = ([low, high]) => lerp(low, high, random());
  const from = new THREE.Vector3(fromPos.x, 0, fromPos.y), bearing = Math.atan2(toPos.y - fromPos.y, toPos.x - fromPos.x);
  return Array.from({ length: settings.count }, () => {
    const angle = bearing + between([-settings.spreadRadians, settings.spreadRadians]), speed = between(settings.speed), rise = between(settings.rise);
    return { from, rise, along: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(speed),
      airborne: 2 * rise / settings.gravity, size: between(settings.size), spin: between([-settings.spin, settings.spin]) };
  });
}

function placeBit(bit, { from, along, rise, airborne, size, spin }, elapsed) {
  const flown = Math.min(elapsed, airborne);
  bit.position.copy(from).addScaledVector(along, flown).setY(size / 2 + rise * flown - settings.gravity * flown ** 2 / 2);
  bit.rotation.set(spin * flown, spin * flown * 2, 0);
  // Lying there, it sinks into the blades until it cannot be told from them.
  bit.scale.setScalar(size * (1 - THREE.MathUtils.smoothstep(elapsed, settings.fadeFrom, settings.lifeSeconds)));
  bit.updateMatrix();
}
