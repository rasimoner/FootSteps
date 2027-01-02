import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import BALL_DATA from '../../../../data/ball-physics.json';
import NET_VIEW from '../../../../data/goal-net-view.json';

const { give, mesh, pocket, wave } = NET_VIEW, { goalWidth, goalHeight, goalPostRadius, length } = MATCH_SIM_DATA.pitch, { depthMetres, backHeightMetres } = BALL_DATA.net;
const HALF = goalWidth / 2, LINE = length / 2, MOUTH = LINE + goalPostRadius, BACK = LINE + depthMetres, { smoothstep } = THREE.MathUtils, AXES = 3, FULL_TURN = 2 * Math.PI;

/* The net of one goal, which stands at the `end` of the pitch: -1 or 1. The ball pushes a pocket into it and the blow runs through the
   mesh from there; the frame it hangs on never moves. */
export function hangGoalNet(end, color) {
  const rest = Float32Array.from(strands().flatMap(([from, to]) => cut(from, to)).flatMap(({ x, y, z }) => [end * x, y, z]));
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rest.slice(), AXES)),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: mesh.opacity }));
  // As far as it can ever be pushed out: no need to measure it anew for every picture.
  net.geometry.computeBoundingSphere();
  net.geometry.boundingSphere.radius += give.farthestMetres + wave.mostMetres;
  const hold = { rest, outwards: outwardsOf(rest, end), freedom: freedomOf(rest) };
  let isStill = true;
  return { net, give(strike, time) {
    const age = strike && Math.sign(strike.x) === end ? time - strike.t : Infinity, { position } = net.geometry.attributes, isHit = age >= 0 && age < wave.seconds;
    if (!isHit && isStill) return;
    if (isHit) bend(position.array, hold, { strike, age, ...(strike.pocketAt?.(time) ?? emptyPocket(strike, age)) });
    else position.array.set(rest);
    position.needsUpdate = true;
    isStill = !isHit;
  } };
}

// Where the scene stops the ball at the net, the net gives all the same and is soon back.
const emptyPocket = ({ x, y, z, v }, age) => ({ centre: { x, y, z }, push: { x: Math.sign(x) * v * age * Math.exp(-pocket.closesPerSecond * age), y: 0, z: 0 } });

// The strings, as they hang: the back, the sides and the roof, which slopes down from the bar.
function strands() {
  const roofAt = x => goalHeight - (x - MOUTH) / (BACK - MOUTH) * (goalHeight - backHeightMetres), across = every(-HALF, HALF), deep = every(MOUTH, BACK), up = every(0, backHeightMetres);
  const sides = [-HALF, HALF].flatMap(z => [...deep.map(x => [{ x, y: 0, z }, { x, y: roofAt(x), z }]), ...up.map(y => [{ x: MOUTH, y, z }, { x: BACK, y, z }])]);
  const back = [...across.map(z => [{ x: BACK, y: 0, z }, { x: BACK, y: backHeightMetres, z }]), ...up.map(y => [{ x: BACK, y, z: -HALF }, { x: BACK, y, z: HALF }])];
  return [...sides, ...back, ...across.map(z => [{ x: MOUTH, y: goalHeight, z }, { x: BACK, y: backHeightMetres, z }]), ...deep.map(x => [{ x, y: roofAt(x), z: -HALF }, { x, y: roofAt(x), z: HALF }])];
}

function every(from, to) {
  const cells = Math.round((to - from) / mesh.cellMetres);
  return Array.from({ length: cells + 1 }, (_, index) => from + (to - from) * index / cells);
}

// A string in pieces that are short enough to bend: both ends of each.
function cut(from, to) {
  const start = new THREE.Vector3().copy(from), end = new THREE.Vector3().copy(to), pieces = Math.max(1, Math.round(start.distanceTo(end) / mesh.strandMetres));
  return Array.from({ length: pieces }, (_, index) => [index, index + 1].map(at => start.clone().lerp(end, at / pieces))).flat();
}

// Which way the net is thrown where a wave runs through it: out of the goal, and between the two where two sides meet.
function outwardsOf(rest, end) {
  const outwards = new Float32Array(rest.length), way = new THREE.Vector3();
  for (let at = 0; at < rest.length; at += AXES) {
    const [x, y, z] = rest.subarray(at, at + AXES), isBack = end * x > BACK - goalPostRadius, isSide = Math.abs(z) > HALF - goalPostRadius;
    way.set(isBack ? end : 0, !isBack && !isSide || y > goalHeight - goalPostRadius ? 1 : 0, isSide ? Math.sign(z) : 0).normalize().toArray(outwards, at);
  }
  return outwards;
}

// The frame holds it where it is laced on, and the pegs hold it down on the grass.
function freedomOf(rest) {
  return Float32Array.from({ length: rest.length / AXES }, (_, index) => {
    const x = Math.abs(rest[index * AXES]), y = rest[index * AXES + 1];
    return smoothstep(x - MOUTH, mesh.lacedMetres, mesh.frameHoldsMetres) * (mesh.groundHolds + (1 - mesh.groundHolds) * smoothstep(y, 0, mesh.groundHoldsMetres));
  });
}

function bend(points, { rest, outwards, freedom }, { strike, age, centre, push }) {
  const calms = 1 - smoothstep(age, wave.seconds - wave.endsSeconds, wave.seconds), height = calms * Math.min(wave.mostMetres, wave.metresPerPaceMetre * strike.v);
  for (let index = 0, at = 0; index < freedom.length; index++, at += AXES) {
    const x = rest[at], y = rest[at + 1], z = rest[at + 2], free = freedom[index];
    if (free === 0) continue;
    const yields = calms * free ** (1 / AXES) / (1 + (Math.hypot(x + push.x - centre.x, y + push.y - centre.y, z + push.z - centre.z) / pocket.halfMetres) ** pocket.shape);
    const swing = free * height * waveAt(Math.hypot(x - strike.x, y - strike.y, z - strike.z), age);
    points[at] = x + push.x * yields + outwards[at] * swing;
    points[at + 1] = Math.max(0, y + push.y * yields + outwards[at + 1] * swing);
    points[at + 2] = z + push.z * yields + outwards[at + 2] * swing;
  }
}

/* How far the net swings `metres` from where the ball has run into it: nothing before the wave is there, less the farther it has come, and it
   dies down gently. */
function waveAt(metres, age) {
  const since = age - metres / wave.metresPerSecond;
  if (since <= 0) return 0;
  return Math.sin(FULL_TURN * wave.turnsPerSecond * since) * smoothstep(since, 0, wave.risesSeconds) * Math.exp(-wave.fadesPerSecond * since - metres / wave.spreadsMetres);
}
