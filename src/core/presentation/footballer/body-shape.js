// What makes a footballer's body his own. Everyone shares one mesh: his height scales the whole man, his weight and
// build widen or slim his arms, trunk and legs, and his head follows his height only in part, as it does in people.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { figure: FIGURE } = SIM_VIEW_DATA.footballer;
const REGIONS = ['arms', 'chest', 'waist', 'legs', 'neck'];
const LEVELS = ['near', 'middle', 'far'];

/* `scale` is the whole man's size beside the model, `head` what his head keeps of its own on top of that, `girth` how
   wide each region is, `shoulders` how many metres each arm hangs further out. */
export function figureOf({ height, weight, build }) {
  const scale = height / 100 / FIGURE.modelHeight, own = FIGURE.builds[build], [slimmest, widest] = FIGURE.girth;
  // a man of the model's proportions weighs what his volume says; whatever he weighs beside that is width
  const girth = Math.max(slimmest, Math.min(widest, Math.sqrt(weight / (FIGURE.modelWeight * scale ** 3))));
  return { scale, head: scale ** -FIGURE.headSteadiness, shoulders: own.shoulders, girth: REGIONS.map(region => girth * own[region]) };
}

function regionOf(bone) {
  if (/Shoulder|Arm/.test(bone)) return REGIONS.indexOf('arms');
  if (/Spine[12]/.test(bone)) return REGIONS.indexOf('chest');
  if (/Hips|Spine/.test(bone)) return REGIONS.indexOf('waist');
  if (/Leg/.test(bone)) return REGIONS.indexOf('legs');
  return REGIONS.indexOf(bone.toLowerCase());
}

// the end of each bone's stretch of the body: hands and feet have none and keep their size
const NEXT = { Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm',
  LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot' };

function stretches({ bones, inverses }) {
  const joints = inverses.map(inverse => new Vector3().setFromMatrixPosition(inverse.clone().invert()));
  return bones.map((bone, index) => {
    const next = bones.indexOf(NEXT[bone]);
    return next < 0 ? null : { region: regionOf(bone), from: joints[index], along: joints[next].clone().sub(joints[index]) };
  });
}

// from the bone straight out to a point on the skin
function outward(point, { from, along }) {
  const reach = point.clone().sub(from), part = Math.max(0, Math.min(1, reach.dot(along) / along.lengthSq()));
  return reach.addScaledVector(along, -part);
}

/* Which way every vertex goes when its region grows, weighted like its skin: measured once for the shared body. */
function growthOf(body) {
  const { position, skinIndex, skinWeight } = body.near.attributes, bones = stretches(body), point = new Vector3();
  const growth = REGIONS.map(() => new Float32Array(position.count * 3));
  for (let vertex = 0; vertex < position.count; vertex++) for (let slot = 0; slot < 4; slot++) {
    const weight = skinWeight.getComponent(vertex, slot), bone = weight && bones[skinIndex.getComponent(vertex, slot)];
    if (!bone) continue;
    const way = outward(point.fromBufferAttribute(position, vertex), bone).multiplyScalar(weight);
    growth[bone.region][vertex * 3] += way.x;
    growth[bone.region][vertex * 3 + 1] += way.y;
    growth[bone.region][vertex * 3 + 2] += way.z;
  }
  return growth;
}

const measured = new WeakMap();
function growth(body) {
  if (!measured.has(body)) measured.set(body, growthOf(body));
  return measured.get(body);
}

/* A body of his own: its vertices are his, everything else (levels, folds, pattern, skin weights) stays shared. */
export function ownBody(body) {
  const position = new BufferAttribute(body.near.attributes.position.array.slice(), 3), own = { ...body };
  for (const level of LEVELS) {
    const shared = body[level], geometry = own[level] = new BufferGeometry();
    for (const [name, attribute] of Object.entries(shared.attributes)) geometry.setAttribute(name, name === 'position' ? position : attribute);
    geometry.setIndex(shared.index);
    geometry.setDrawRange(shared.drawRange.start, shared.drawRange.count);
    geometry.userData = shared.userData;
  }
  return own;
}

export function shapeBody(own, body, { girth }) {
  const { position } = own.near.attributes;
  position.array.set(body.near.attributes.position.array);
  growth(body).forEach((ways, region) => {
    const wider = girth[region] - 1;
    for (let index = 0; index < ways.length; index++) position.array[index] += ways[index] * wider;
  });
  position.needsUpdate = true;
}

/* Makes him as tall and as broad as `stature` says, his shoulders and his head with him; it can change while he is
   being looked at. */
export function shapeFootballer(actor, stature) {
  const { shared, own, shoulders } = actor.build, figure = figureOf(stature);
  shapeBody(own, shared, figure);
  actor.model.scale.setScalar(figure.scale);
  actor.bones.Head.scale.setScalar(figure.head);
  for (const [name, x] of Object.entries(shoulders)) actor.bones[name].position.x = x + Math.sign(x) * figure.shoulders;
}

// The body he is dressed with; without a stature he is the model himself.
export function giveStature(actor, shared, stature) {
  if (!stature) return shared;
  const { LeftArm, RightArm } = actor.bones, own = ownBody(shared);
  actor.build = { shared, own, shoulders: { LeftArm: LeftArm.position.x, RightArm: RightArm.position.x } };
  shapeFootballer(actor, stature);
  return own;
}
