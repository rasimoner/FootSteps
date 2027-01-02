import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { ACTIONS } from '../match3d/newview/actions.js';
import { claimBoot } from './scene-boot-claims.js';

const { moves: settings } = DRIBBLE_VIEW, { radius } = MATCH_SIM_DATA.ball, { smoothstep, degToRad } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0), FULL_TURN = 2 * Math.PI;

/* A move that is done on the run is drawn over the run: the ball rolls on and his boots play it as in any dribble. What the
   move adds is here: a boot that goes round the ball, a shot he only shapes to take, a heel that flicks it up, a full turn
   about himself, and his weight on the wrong side. It goes on to its end once he has begun it. */
export function followRunningMove(actor, { id }, { ball: { carry }, physicsTime }) {
  const skill = carry?.playerId === id ? runningSkill(carry) : null, last = actor.sceneMove;
  if (skill && last?.startedAt !== skill.startedAt) actor.sceneMove = describe(skill);
  else if (last && !isBetween(physicsTime - last.startedAt, [0, settings.lastsSeconds])) actor.sceneMove = null;
}

const runningSkill = ({ skill }) => skill?.onTheRun ? skill : null;

// `out` is the way he pretends to go, the other side of the one he goes by; the boot on that side does the trick.
function describe({ kind, startedAt, heading, side }) {
  const ahead = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading)), out = new THREE.Vector3(Math.sin(heading) * side, 0, -Math.cos(heading) * side);
  return { kind, startedAt, side, ahead, out, boot: side > 0 ? 'Left' : 'Right' };
}

const isBetween = (time, [from, to]) => time >= from && time <= to;
// Up from the first to the second moment, and down from the third to the last one.
const swell = (time, [comes, full, goes, over]) => smoothstep(time, comes, full) * (1 - smoothstep(time, goes, over));

// What his body shows of where he pretends to go, as the push of a turn that way.
export function feignedPush({ sceneMove: move }, time) {
  const feint = settings.lean[move?.kind];
  return feint ? move.out.clone().multiplyScalar(feint.push * swell(time - move.startedAt, feint.seconds)) : null;
}

// How far round he is in a roulette, turning to the side he goes by with his back to the other man.
export function turnedAbout({ sceneMove: move }, time) {
  if (move?.kind !== 'roulette') return 0;
  const [from, to] = settings.roulette.seconds;
  return -move.side * FULL_TURN * smoothstep(time - move.startedAt, from, to) % FULL_TURN;
}

// He does not play the ball while a boot goes round it or draws back for a shot.
export const leavesBall = ({ sceneMove: move }, time) => !!settings.leaves[move?.kind] && isBetween(time - move.startedAt, settings.leaves[move.kind]);

export function feignedShot({ sceneMove: move }, time) {
  if (move?.kind !== 'cruyff') return null;
  const since = time - move.startedAt, name = move.boot === 'Left' ? 'shotLeft' : 'shot', weight = swell(since, settings.cruyff.seconds);
  return weight > 0 && since <= ACTIONS[name].dur ? { act: { name, t0: move.startedAt, weight } } : null;
}

const TRICKS = { stepover: roundBall, rainbow: flicksBall };

export function poseRunningMove(actor, { ball: { position }, physicsTime }) {
  const { sceneMove: move } = actor, trick = TRICKS[move?.kind], since = trick && physicsTime - move.startedAt;
  if (!trick || !isBetween(since, settings[move.kind].seconds)) return;
  const [from, to] = settings[move.kind].seconds, done = (since - from) / (to - from), { toe, heelUp } = trick(actor, { move, done, ball: new THREE.Vector3().copy(position) });
  sendBoot(actor, move.boot, { toe, heelUp, share: smoothstep(done, 0, settings.arrivesShare) });
}

function sendBoot(actor, side, { toe, heelUp, share }) {
  const boot = new THREE.Quaternion().setFromAxisAngle(up, actor.heading).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));
  actor.sceneLunge = { side, toe, left: 0, hasOwnWay: true, facing: actor.heading, heelUp, stood: true, wanted: { toe, boot } };
  claimBoot(actor, side, share);
}

// From between him and the ball over it, round in front of it, and down on its other side.
function roundBall(actor, { move, done, ball }) {
  const { ahead, aside, height } = settings.stepover, size = sizeOf(actor), at = (values, share) => new THREE.CatmullRomCurve3(values.map((value, index) => new THREE.Vector3(index, value, 0))).getPoint(share).y;
  const toe = ball.setY(0).addScaledVector(move.ahead, at(ahead, done) * size).addScaledVector(move.out, at(aside, done) * size);
  return { toe: toe.setY(at(height, done)), heelUp: degToRad(settings.stepover.heelDegrees) };
}

// The boot is behind the ball, goes up with it, and stays back when it has gone.
function flicksBall(actor, { move, done, ball }) {
  const { highestMetres, heelDegrees, behindMetres } = settings.rainbow, toe = ball.clone().addScaledVector(move.ahead, -behindMetres * sizeOf(actor));
  return { toe: toe.setY(Math.min(highestMetres * sizeOf(actor), Math.max(radius, ball.y - radius))), heelUp: degToRad(heelDegrees) * done };
}
