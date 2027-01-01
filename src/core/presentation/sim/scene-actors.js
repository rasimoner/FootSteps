import { simulationCelebration } from './scene-atmosphere.js';
import { groundGoalCelebration } from './goal-celebration-shot.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import { poseSimulationKeeper } from './keeper-animation.js';
import { poseKeeperSave } from './keeper-save-pose.js';
import { poseKeeperGloves } from './keeper-gloves.js';
import { keeperGesture } from './scene-keeper-gestures.js';
import { keeperStance } from './scene-keeper-stance.js';
import { poseKeeperPuntFoot } from './scene-keeper-punt.js';
import { poseSimulationHands } from './scene-hands.js';
import { easeIntoAction } from './scene-action-entry.js';
import { motionSeconds, simulationContactAnimation } from './scene-actions.js';
import { blendSimulationGait } from './scene-gait.js';
import { fitStride } from './scene-stride-fit.js';
import { brakingShare, followPace } from './scene-balance.js';
import { catchingHurry, feelBodies, poseJostle } from './scene-jostle.js';
import { forgetFooting, keepFooting, rememberLegs } from './scene-footing.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { shortenSteps } from './scene-short-steps.js';
import { timeStride } from './scene-stride-timing.js';
import { poseSimulationContactFoot } from './scene-contact-feet.js';
import { isOnOneLeg } from './scene-standing-poke.js';
import { poseStrike } from './scene-strike-feet.js';
import { beginStrikeEntry, blendStrikeEntry } from './scene-strike-entry.js';
import { simulationWallLift } from '../../sim/wall-reaction.js';
import { prepareSimulationSkillFeet, poseSimulationSkillContact } from './scene-skill-feet.js';
import { poseGaze } from './scene-gaze.js';
import { poseSimulationPassGaze } from './scene-pass-gaze.js';
import { prepareSimulationTrapFeet } from './scene-trap-feet.js';
import { prepareSimulationPassFeet } from './scene-pass-feet.js';
import { simulationBicycleCue, poseSimulationBicycle } from './scene-bicycle.js';
import { followRunningMove, poseRunningMove, turnedAbout } from './scene-running-moves.js';
import { settleFall } from './scene-falls.js';
import { followAcrobatics, poseAcrobatics } from './scene-acrobatics.js';
import { followLeap } from './scene-leap.js';
import { headTheBall, poseLeap } from './scene-leap-body.js';
import { followPickUp } from './scene-pick-up.js';
import { ballComingDown, ballOnGrass, finishOffBall, stopAtBall } from './scene-ball-clearance.js';
import { createDribbleBall } from './scene-dribble-ball.js';
import { turnedTowards } from './scene-body-heading.js';
import { createRests } from './scene-in-picture.js';
import { keepLegsHuman } from './scene-boot.js';
import { keepAnklePace } from './scene-ankle-pace.js';
import { refreshBody } from '../match3d/newview/body-matrices.js';
import { extraRise } from '../match3d/newview/rig.js';

// Only the detached scene sample reaches here. Runtime locomotion/ball solvers are never called.
export function createSimulationActors(runtime, describe, dress) {
  const actors = new Map(), alternateActors = new Map();
  let previousTime = null, dribble = createDribbleBall();
  return {
    /* Draws everybody, and says what is drawn: at somebody's feet the ball is not where the motor has it. Whoever is not in
       the picture of `camera` is not posed for each one; without a camera everybody is. */
    apply(motorFrame, camera) {
      const seconds = previousTime == null ? 0 : Math.max(0, motorFrame.physicsTime - previousTime);
      if (motorFrame.physicsTime < previousTime) {
        for (const actor of actors.values()) forgetActorPose(actor);
        dribble = createDribbleBall();
      }
      previousTime = motorFrame.physicsTime;
      runtime.S.t = motorFrame.physicsTime;
      synchronizeSceneRoster(runtime, { actors, alternateActors }, { frame: motorFrame, describe, dress });
      const frame = dribble.follow(motorFrame, { seconds, actors });
      runtime.ball.p.copy(frame.ball.position);
      runtime.ball.v.copy(frame.ball.velocity);
      runtime.ball.owner = actors.get(frame.ball.ownerId) ?? null;
      const rests = createRests(frame, camera);
      frame.players.forEach((sample, order) => {
        const actor = actors.get(sample.id);
        if (rests(actor, sample, order)) actor.sceneRested += seconds;
        else poseSimulationActor(runtime, actor, { sample, frame, seconds: seconds + actor.sceneRested });
      });
      const met = dribble.meet(frame, actors);
      if (hasGivenWay(frame.ball, met.ball)) stopAtBall(actors, met);
      return met;
    },
  };
}

const hasGivenWay = ({ position: before }, { position }) => before.x !== position.x || before.z !== position.z;

// What the last picture showed is no longer where the next one starts from.
export function forgetActorPose(actor) {
  Object.assign(actor, { sceneSampled: false, sceneRested: 0, sceneReach: {}, sceneGaitPose: {}, sceneSwings: null, sceneStrikeEntry: null, sceneStride: null, sceneShortSteps: 0, sceneBalance: null, sceneJostle: null, pace: null, sceneGaitShare: 0, sceneHipHeight: null, sceneActing: null, scenePoke: null, sceneFall: null, sceneGaze: null, sceneSaves: null, sceneTakeOff: null, sceneMove: null, sceneLeap: null, sceneAcrobatics: null, sceneTurned: 0, scenePickUp: null });
  forgetFooting(actor);
}

// Observed on the rendered rig, not inferred from a motor event or caption.
export function paintSimulationBicycleStatus(surface, runtime) {
  const actor = runtime.players.find(player => !player.offPitch && player.sceneBicycle);
  surface.dataset.simBicycleActor = actor ? String(actor.id) : '';
  surface.dataset.simBicycleBootHeight = actor ? actor.bones.RightToeBase.matrixWorld.elements[13].toFixed(3) : '';
}

function synchronizeSceneRoster(runtime, { actors, alternateActors }, { frame, describe, dress }) {
  for (const actor of actors.values()) { actor.offPitch = true; actor.model.visible = false; }
  for (const sample of frame.players) {
    const current = actors.get(sample.id), keeper = sample.slot === 'GK';
    if (!current || !!current.keeper !== keeper) {
      const replacement = alternateActors.get(sample.id) ?? addDressedActor(runtime, describe(sample), dress);
      if (current) alternateActors.set(sample.id, current);
      actors.set(sample.id, replacement);
    }
    const actor = actors.get(sample.id);
    actor.offPitch = false;
    actor.model.visible = true;
  }
}

function addDressedActor(runtime, description, dress) {
  const actor = runtime.addPlayer(description);
  forgetActorPose(actor);
  dress?.(actor);
  return actor;
}

function poseSimulationActor(runtime, actor, { sample, frame, seconds }) {
  if (actor.sceneSampled && sameActorPose(actor, sample, frame)) return;
  beginAct(actor, sample, frame);
  sampleActorVelocity(actor, sample, seconds);
  feelForces(actor, { sample, frame, seconds });
  prepareActorPose(actor, sample, { frame, seconds });
  prepareActorFeet(runtime, actor, { sample, frame, seconds });
  runtime.pose(actor, seconds);
  poseKeeper(actor, { sample, frame });
  poseSimulationHands(runtime, actor, frame);
  blendSimulationGait(actor, seconds);
  fitStride(actor, { seconds });
  shortenSteps(runtime, actor, { sample, frame, seconds });
  poseInTheAir(actor, frame);
  if (keepsHisFeet(actor)) poseJostle(runtime, actor, { sample, frame });
  poseFeetAtBall(runtime, actor, { sample, frame, seconds });
  poseFeetAndStrike(runtime, actor, { sample, frame, seconds });
  poseSimulationSkillContact(runtime, actor, { sample, frame });
  poseHeadAndGloves(runtime, actor, { sample, frame, seconds });
  poseKicksOffTheGround(runtime, actor, frame);
  finishActorPose(actor, { sample, frame, seconds });
}

function poseKicksOffTheGround(runtime, actor, frame) {
  poseSimulationBicycle(runtime, actor, frame);
  poseKeeperPuntFoot(runtime, actor, frame);
}

function poseInTheAir(actor, frame) {
  poseLeap(actor, frame);
  poseAcrobatics(actor, frame);
}

function poseFeetAtBall(runtime, actor, context) {
  poseSimulationContactFoot(runtime, actor, context);
  poseRunningMove(actor, context.frame);
}

function poseHeadAndGloves(runtime, actor, { sample, frame, seconds }) {
  poseGaze(actor, { sample, frame, seconds });
  headTheBall(actor, { frame, seconds });
  if (actor.sceneSaves) poseKeeperGloves(runtime, actor, { sample, frame });
  poseSimulationPassGaze(actor, sample, frame);
}

// The motor of a laboratory match does not say beforehand where a keeper is going to meet the ball.
const foreseesBall = ({ keeperPresentation }) => !!keeperPresentation?.attempts && !keeperPresentation.scorpion;

function poseKeeper(actor, { sample, frame }) {
  actor.sceneSaves = null;
  if (foreseesBall(sample)) poseKeeperSave(actor, { sample, frame });
  else poseSimulationKeeper(actor, sample, frame);
}

// What he has just begun: a strike, or a move on the run.
function beginAct(actor, sample, frame) {
  beginStrikeEntry(actor, sample, frame);
  followRunningMove(actor, sample, frame);
}

// What his own changes of speed and the bodies around him do to the way he stands, and to how fast his boots have to be.
function feelForces(actor, { sample, frame, seconds }) {
  followPace(actor, { seconds, starts: !actor.sceneSampled || sample.relocated });
  feelBodies(actor, { sample, frame, seconds });
  actor.hurry = Math.max(brakingShare(actor), catchingHurry(actor));
  actor.isOnHisFeet = !isOffHisFeet(actor);
}

// A recorded move, a keeper's dive or a throw has the whole body for itself.
const keepsHisFeet = actor => !actor.keeper && !actor.motion && !isOffHisFeet(actor) && actor.act?.name !== 'throwIn';

/* Until the ball is away a strike has both boots where it needs them, and starts from where the run has put them down.
   After that it is the grass that has them again, whatever is left of the swing. */
function poseFeetAndStrike(runtime, actor, { sample, frame, seconds }) {
  const swings = isBeforeContact(sample, frame);
  if (swings) keepFooting(actor, { seconds, swings, ball: ballOnGrass(frame), falls: ballComingDown(frame) });
  blendStrikeEntry(actor, frame);
  poseStrike(runtime, actor, { sample, frame, seconds });
  if (!swings) keepFooting(actor, { seconds, follows: followingBoot(sample, frame), ball: ballOnGrass(frame), falls: ballComingDown(frame) });
}

// No step is as quick as a boot that goes through the ball.
const followingBoot = ({ strike }, { physicsTime }) => strike?.target && physicsTime - strike.contactAt < FOOTING.footing.followSeconds ? strike.foot : null;

const isBeforeContact = ({ strike }, { physicsTime }) => !!strike?.target && (strike.contactAt == null || physicsTime < strike.contactAt);

function prepareActorFeet(runtime, actor, context) {
  prepareSimulationSkillFeet(runtime, actor, context);
  prepareSimulationPassFeet(runtime, actor, context);
  prepareSimulationTrapFeet(runtime, actor, context);
  timeStride(actor, context);
}

function finishActorPose(actor, { sample, frame, seconds }) {
  actor.model.position.y += actor.sceneWallLift;
  // The rig may lift a foot or lean, but its root never chases a contact marker.
  actor.model.position.x = sample.position.x;
  actor.model.position.z = sample.position.z;
  settleFall(actor, frame.physicsTime);
  groundGoalCelebration(actor, sample.celebration);
  actor.syncBody?.(actor);
  refreshBody(actor);
  keepLegsHuman(actor);
  keepAnklePace(actor, seconds);
  finishOffBall(actor, { sample, frame, seconds });
  rememberLegs(actor, seconds);
}

/* The motor turns a player at his own pace, but the way he faces can also change at once: when he wins the ball, or
   strikes it off his running line. The drawn body turns there no faster than a player can, and hardly at all on the one leg
   he stands on while he pokes at the ball. A keeper's pose depends on the time alone, so that a dive looks the same at any
   speed. */
function drawnHeading(actor, { sample, frame: { ball: { carrierHeading } } }, seconds) {
  if (actor.keeper || !actor.sceneSampled || sample.relocated || !isNextPicture(seconds)) return sample.heading;
  const pace = isOnOneLeg(actor) ? SIM_VIEW_DATA.standingPoke.turnRadiansPerSecond : SIM_VIEW_DATA.pose.bodyTurnRadiansPerSecond;
  return turnedTowards(actor.heading, (carrierHeading?.playerId === sample.id ? carrierHeading.heading : null) ?? sample.heading, pace * seconds);
}

// A turn about himself comes on top of the way he goes.
function turnTo(actor, moment, seconds) {
  const turned = turnedAbout(actor, moment.frame.physicsTime);
  actor.heading -= actor.sceneTurned;
  actor.heading = drawnHeading(actor, moment, seconds) + turned;
  actor.sceneTurned = turned;
}

function isNextPicture(seconds) {
  return seconds > SIM_VIEW_DATA.pose.minimumStepSeconds && seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds;
}

function prepareActorPose(actor, sample, { frame, seconds }) {
  const firstSample = !actor.sceneSampled;
  actor.poseSettings = SIM_VIEW_DATA.pose;
  actor.pos.copy(sample.position);
  Object.assign(actor, { sceneSampled: true, sceneRested: 0 });
  actor.scenePoseTime = frame.physicsTime;
  actor.sceneCelebrationAction = sample.celebration?.action;
  actor.scenePoseKey = actorPoseKey(sample, frame);
  actor.sceneHeading = sample.heading;
  turnTo(actor, { sample, frame }, seconds);
  actor.sceneBicycle = simulationBicycleCue(sample, frame);
  actor.sceneWallLift = simulationWallLift(sample, frame.physicsTime);
  followLeap(actor, { sample, frame });
  followAcrobatics(actor, { sample, frame });
  const animation = actor.sceneLeap || actor.sceneAcrobatics ? {} : simulationContactAnimation(sample, frame, actor);
  const act = celebrationAction(sample.celebration) ?? bicycleAction(actor.sceneBicycle) ?? animation.act ?? keeperGesture(sample, frame) ?? defaultCelebration(sample, frame);
  Object.assign(actor, easeIntoAction(actor, { act, motion: sample.celebration ? null : recordedMotion(actor, animation.motion) }, { time: frame.physicsTime, firstSample }));
  takeStance(actor, { sample, frame, seconds });
  if (firstSample) Object.assign(actor.loops, actor.loopsWant);
}

function takeStance(actor, { sample, frame, seconds }) {
  const { ready, spread } = keeperStance(sample, frame);
  Object.assign(actor.loopsWant, { jockey: Number(sample.motionMode === 'jockey'), shield: Number(sample.motionMode === 'shield'),
    keeperReady: ready, keeperSpread: spread, throwHold: Number(frame.ball.heldBy === sample.id) });
  followPickUp(actor, { sample, frame, seconds });
}

function recordedMotion(actor, motion) {
  return motion ? { ...motion, dur: motionSeconds(actor, motion.name), extraRise: extraRise(actor, SIM_VIEW_DATA.pose.headContactMetres) } : null;
}

function bicycleAction(cue) { return cue ? { name: 'bicycle', t0: cue.prep.time } : null; }

function defaultCelebration(sample, frame) { return frame.goalScene ? null : simulationCelebration(sample, frame); }

function celebrationAction(cue) { return cue ? { name: cue.action, t0: cue.time } : null; }

function sameActorPose(actor, sample, frame) {
  return actor.scenePoseTime === frame.physicsTime && actor.pos.x === sample.position.x
    && actor.pos.z === sample.position.z && actor.sceneHeading === sample.heading && actor.scenePoseKey === actorPoseKey(sample, frame);
}

function actorPoseKey(sample, frame) {
  return `${sample.motionMode}:${sample.keeper.mode}:${frame.ball.heldBy}:${frame.contacts.length}:${frame.contacts.at(-1)?.time}:${sample.celebration?.action}:${frame.goalScene}:${frame.goalCelebrationActive}`;
}

function sampleActorVelocity(actor, sample, seconds) {
  if (sample.relocated) actor.vel.set(0, 0, 0);
  else if (!actor.sceneSampled || actor.sceneCelebrationAction !== sample.celebration?.action) actor.vel.copy(sample.velocity);
  else if (seconds > SIM_VIEW_DATA.pose.minimumStepSeconds) {
    actor.vel.set((sample.position.x - actor.pos.x) / seconds, 0, (sample.position.z - actor.pos.z) / seconds);
  }
}
