import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ACTIONS } from '../match3d/newview/actions.js';
import { placeOf, raiseBody, refreshBody } from '../match3d/newview/body-matrices.js';
import { kneeWay, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { bodyFromWorld, worldFromBody } from './scene-boot.js';
import { feelPush, hipsGive, leanInto } from './scene-balance.js';
import { feignedPush } from './scene-running-moves.js';

const { gait: settings } = FOOTING, { lerp } = THREE.MathUtils, SIDES = ['Left', 'Right'], OUTWARD = { Left: 1, Right: -1 };

/* The recorded run goes straight ahead at one speed. Here his feet are made to go the way he goes and as far as he
   goes, so that a boot on the grass moves back under him exactly as fast as he passes over it; and his body is put
   where the change of pace pushes it. */
export function fitStride(actor, { seconds }) {
  const runs = !isOffHisFeet(actor) && !actor.feet, drop = hipDrop(actor, { seconds, wanted: runs ? actor.gait.share : 0 });
  if (!runs) return leaveStride(actor, drop);
  const upright = runsFreely(actor), balance = feelPush(actor, { seconds, upright, feigned: feignedPush(actor, actor.scenePoseTime) }), share = actor.sceneGaitShare = gaitShare(actor, { seconds, upright });
  if (balance.share === 0 && share === 0 && drop === 0) return;
  const spots = SIDES.map(side => fittedToe(actor, side, share)), boots = SIDES.map(side => ({ boot: turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion()), poleWant: kneeWay(actor, side), stays: 1 }));
  const level = levelHips(actor, { seconds, share });
  leanInto(actor, balance);
  actor.model.position.y += level + share * roomForShorterSteps(actor) - drop - hipsGive(actor, balance);
  refreshBody(actor);
  SIDES.forEach((side, index) => reachWithLeg(actor, side, { toe: spots[index], ...boots[index] }));
}

// What he does instead brings its own legs; only his hips are still on their way up to it.
function leaveStride(actor, drop) {
  Object.assign(actor, { sceneGaitShare: 0, sceneHipHeight: null });
  raiseBody(actor, -drop);
}

function runsFreely(actor) {
  return !actor.motion && !swingsLeg(actor) && !(actor.act && ACTIONS[actor.act.name].mask === 'all');
}

const swingsLeg = ({ sceneSwings }) => !!sceneSwings?.current && !sceneSwings.current.landed;

function gaitShare(actor, { seconds, upright }) {
  return eased(actor.sceneGaitShare, { seconds, wanted: upright ? actor.gait.share * (1 - Math.max(actor.loops.jockey, actor.loops.shield, actor.loops.pickUp)) : 0 });
}

function eased(before = 0, { seconds, wanted }) {
  const most = seconds / FOOTING.balance.easeSeconds;
  return seconds > SIM_VIEW_DATA.pose.maximumAnimationGapSeconds ? wanted : THREE.MathUtils.clamp(wanted, before - most, before + most);
}

/* He runs a little lower than recorded, and strikes the ball out of that run as low: the leg behind him has the grass
   for longer. */
function hipDrop(actor, { seconds, wanted }) {
  actor.sceneHipDrop = eased(actor.sceneHipDrop, { seconds, wanted });
  return actor.sceneHipDrop * settings.hipDropMetres * sizeOf(actor);
}

function fittedToe(actor, side, share) {
  const toe = bodyFromWorld(actor, placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3())), { scale, turnsBack } = actor.gait;
  const way = travelAngle(actor, turnsBack), across = Math.sin(way), length = toe.z * lerp(1, scale, share);
  const spread = share * Math.abs(across) * settings.sidewaysSpread * scale * settings.contactReachMetres * OUTWARD[side];
  toe.x += spread + length * across * share;
  toe.z = lerp(toe.z, length * Math.cos(way), share);
  toe.y = STANDING_TOE + (toe.y - STANDING_TOE) * lerp(1, Math.sqrt(scale), share);
  return worldFromBody(actor, toe);
}

/* The recorded man bounds: his hips go up and down more than twice as far as a footballer's. Here they stay nearer to the
   height they have been at for the last steps, and the more so the quicker he sets his feet, turning or going sideways: a
   body does not hop along with every one of them. */
function levelHips(actor, { seconds, share }) {
  const height = placeOf(actor.bones.Hips, new THREE.Vector3()).y, before = actor.sceneHipHeight ?? height;
  const usual = actor.sceneHipHeight = seconds > SIM_VIEW_DATA.pose.maximumAnimationGapSeconds ? height : lerp(height, before, Math.exp(-seconds / settings.hipFollowSeconds));
  return share * (1 - settings.hipBounce * Math.min(1, settings.calmSteps / actor.gait.steps) ** 2) * (usual - height);
}

// How far off the way he looks he goes; one who goes back has his run played backwards.
function travelAngle({ pace, heading }, turnsBack) {
  if (pace.lengthSq() < Number.EPSILON) return 0;
  const angle = Math.atan2(pace.x, pace.z) - heading + (turnsBack ? Math.PI : 0);
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// Over shorter steps his hips stay higher: the leg he stands on is as straight as it was recorded.
function roomForShorterSteps(actor) {
  const leg = (actor.bones.LeftLeg.position.length() + actor.bones.LeftFoot.position.length()) * sizeOf(actor), reach = settings.contactReachMetres * sizeOf(actor);
  return Math.max(0, Math.sqrt(leg ** 2 - (reach * actor.gait.scale) ** 2) - Math.sqrt(leg ** 2 - reach ** 2));
}
