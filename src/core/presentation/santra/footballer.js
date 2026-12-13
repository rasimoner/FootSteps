import * as T from 'three';
import RIG from './rig.json';
import SANTRA_DEMO from '../../../data/santra-demo.json';

const geometryCache = new Map();
const { sin, cos, PI } = Math;

// Each ring is a cross section of the original Santra model in bind space.
function appendSection(mesh, part, section) {
  const [y, x, z, w, depth, shade = 1, joint = part.bone] = part.rows[section];
  const [near, far, weight] = Array.isArray(joint) ? joint : [joint, joint, 0];
  const color = new T.Color(part.color);
  for (let i = 0; i <= part.segments; i++) {
    const u = i / part.segments, angle = (2 * u - .5) * PI;
    const light = shade * (.95 + .06 * cos(2 * angle));
    const index = mesh.position.length / 3, previous = index - part.segments - 1;
    mesh.position.push(x + w * sin(angle), y, z + depth * cos(angle));
    mesh.color.push(color.r * light, color.g * light, color.b * light);
    mesh.skinIndex.push(near, far, 0, 0);
    mesh.skinWeight.push(1 - weight, weight, 0, 0);
    if (part.shirt) mesh.uv.push(u, T.MathUtils.clamp((y - .97) / .54, .04, .995));
    else mesh.uv.push(.009, .008);
    if (section && i < part.segments) mesh.indices.push(previous, previous + 1, index, index, previous + 1, index + 1);
  }
}

function modelGeometry(style) {
  if (geometryCache.has(style)) return geometryCache.get(style);
  const mesh = { position: [], color: [], uv: [], skinIndex: [], skinWeight: [], indices: [] };
  for (const id of RIG.styles[style]) RIG.parts[id].rows.forEach((_, i) => appendSection(mesh, RIG.parts[id], i));
  const geo = new T.BufferGeometry();
  for (const [name, count] of Object.entries({ position: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 })) {
    const Attribute = name === 'skinIndex' ? T.Uint16BufferAttribute : T.Float32BufferAttribute;
    geo.setAttribute(name, new Attribute(mesh[name], count));
  }
  geo.setIndex(mesh.indices);
  geo.computeVertexNormals();
  geometryCache.set(style, geo);
  return geo;
}

function paintKit(c, home, keeper) {
  c.fillStyle = keeper ? '#0bc991' : home ? '#c20927' : '#112450';
  c.fillRect(0, 0, 512, 320);
  c.fillStyle = keeper ? '#19e397' : home ? '#ffad13' : '#fdd928';
  if (home) c.fillRect(128, 0, 256, 320);
  else if (!keeper) for (let i = 0; i < 512; i += 64) c.fillRect(i + 16, 0, 32, 320);
  if (!home && !keeper) {
    c.fillStyle = '#112450';
    c.fillRect(304, 54, 160, 190);
  }
  c.fillStyle = '#fff'; c.fillRect(0, 310, 16, 10);
}

function shirt(player, name) {
  const home = player.teamId === 'home', keeper = player.slot === 'GK';
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 320;
  const c = canvas.getContext('2d');
  paintKit(c, home, keeper);
  c.drawImage(document.getElementById(home ? 'gs' : 'fb'), 154, 64, 33, 40);
  lettering(c, player, name);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function lettering(c, { number, teamId }, name) {
  c.textAlign = 'center';
  c.shadowColor = '#0a132b'; c.shadowBlur = 5;
  c.font = '150px Narrow'; c.fillText(number, 384, 228, 125);
  c.font = '28px Sans'; c.fillText(name, 384, 90, 130);
  c.font = '34px Narrow'; c.fillText(teamId === 'away' ? 'FENER' : 'RAMS', 128, 154, 142);
}

export function makeFootballer(player, index, full = false) {
  const home = player.teamId === 'home';
  const style = player.slot === 'GK' ? 13 : home ? index % 6 : 6 + index % 7;
  const name = home ? SANTRA_DEMO.names[index] : full ? SANTRA_DEMO.derby.awayNames[index] : 'FENERBAHÇE';
  const material = new T.MeshPhongMaterial({ map: shirt(player, name), vertexColors: true, shininess: 16 });
  const mesh = new T.SkinnedMesh(modelGeometry(style), material);
  const bones = [];
  for (const [parent, x, y, z] of RIG.bones) {
    const bone = new T.Bone();
    bone.position.set(x, y, z);
    (bones[parent] ?? mesh).add(bone);
    bones.push(bone);
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  return { mesh, bones, name, stride: 0 };
}

function poseLeg(bones, leg, motion) {
  const wave = sin(motion.phase) * leg.s;
  const kick = leg.s > 0 ? motion.kick : 0;
  const swing = Math.max(0, cos(motion.phase) * leg.s);
  const bend = .22 + motion.run * swing * .93 + kick * .18;
  const lift = .11 + wave * motion.run * .62 + kick * .92;
  bones[leg.thigh].rotation.set(-lift, 0, leg.s * .055);
  bones[leg.calf].rotation.x = bend;
  bones[leg.ankle].rotation.x = lift - bend + swing * motion.run * .41;
}

export function poseFootballer(actor, sample, kick) {
  const { mesh, bones } = actor;
  const distance = mesh.position.distanceTo(sample.position);
  const speed = Math.hypot(sample.velocity.x, sample.velocity.z);
  actor.stride += distance < 2 ? distance * PI / (.75 + .12 * speed) : 0;
  const run = Math.min(1, speed / 5);
  mesh.position.copy(sample.position);
  mesh.rotation.y = sample.heading;
  bones[0].position.y = .926 + run * (.038 * Math.abs(sin(actor.stride)) - .024);
  bones[1].rotation.set(.04 + run * .19, .13 * sin(actor.stride) * run, -.07 * kick);
  bones[2].rotation.x = -.08 * run;
  for (const leg of RIG.legs) poseLeg(bones, leg, { phase: actor.stride, run, kick });
  for (const arm of RIG.arms) {
    bones[arm.upper].rotation.set(.15 + arm.s * sin(actor.stride) * run * .78, 0, arm.s * (.16 + kick * .53));
    bones[arm.lower].rotation.x = -.37 - run * .83;
  }
}
