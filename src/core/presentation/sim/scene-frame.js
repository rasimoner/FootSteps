import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sampleNetStrike, sampleSceneBall, sampleSceneSpin } from './ball-sample.js';
import { bodyHeading } from './scene-body-heading.js';
import { standingSkill } from '../../sim/carry-skill-data.js';
import { sampleBallExit } from './ball-exit.js';
import { sceneStrikeCue } from './scene-strike-cue.js';
import { sceneTouchCue } from './scene-touch-cue.js';

// The simulation uses metres with +x along the pitch; the rig faces +z at heading zero.
export function simulationWorldPoint(position, height = null) {
  return { x: position.x, y: height == null ? 0 : height + MATCH_SIM_DATA.ball.radius, z: position.y };
}

export function simulationWorldHeading(heading) { return Math.PI / 2 - heading; }

export function sampleSimulationScene(playback, options = {}) {
  const current = playback.frame, previous = playback.previousFrame ?? current;
  const span = current.physicsTime - previous.physicsTime;
  const cut = previous.phase === 'goal' && current.phase !== 'goal' && current.teamsRelocated === true;
  const alpha = options.immediate || cut || span <= 0 ? 1 : Math.min(1, Math.max(0, playback.accumulatorSeconds / span));
  const before = new Map(previous.players.map(player => [player.id, player]));
  const physicsTime = interpolateSceneValue(previous.physicsTime, current.physicsTime, alpha);
  return { tick: current.tick, half: current.half, phase: current.phase, teamsRelocated: current.teamsRelocated, alpha,
    physicsTime, matchTime: current.matchTime,
    players: current.players.filter(player => !player.sentOff).map(player => scenePlayer(player, before.get(player.id), { alpha, cut, time: physicsTime, strike: sceneStrikeCue(player.id, current, physicsTime),
      carrying: isDribbling(player, current.ball), inTrick: !!standingSkill(current.ball.carry) })),
    ball: sceneBall(previous, current, alpha), contacts: current.contacts };
}

// Career mode owns its goal celebration director even during ordinary play.
export function careerScenePicture(frame, show) {
  return { ...(show?.frame ?? frame), goalScene: true, goalCelebrationActive: !!show };
}

// A keeper with the ball in his hands faces the team-mate he is about to serve, whichever way he still walks.
const isDribbling = ({ id }, { ownerId, heldBy, keeperPunt }) => id === ownerId && id !== heldBy && id !== keeperPunt?.keeperId;

// No player runs this far between two frames, so a jump this large is a relocation and must not be drawn as a slide.
function isRelocation(from, to) { return Math.hypot(to.x - from.x, to.y - from.y) > SIM_VIEW_DATA.relocationMetres; }

function scenePlayer(player, previous = player, { alpha, cut, time, carrying, inTrick, strike }) {
  const turn = Math.atan2(Math.sin(player.heading - previous.heading), Math.cos(player.heading - previous.heading));
  const observed = alpha < 1 ? previous : player;
  const velocity = interpolateScenePoint(previous.velocity, player.velocity, alpha);
  const facing = simulationWorldHeading(previous.heading + turn * alpha);
  // A striker opens his body to the target, off his running line.
  const bodyFollowsTravel = !strike && (carrying || observed.motionMode === 'manualSteering'), relocated = cut || isRelocation(previous.position, player.position);
  // Keep the pre-contact pose until the interpolated clock reaches the recorded tackle.
  return { ...player, strike, relocated, duel: observed.duel, unsteady: unsteadyAt(player, previous, time), keeper: observed.keeper, keeperPresentation: keeperPresentationAt(observed, player),
    position: simulationWorldPoint(relocated ? player.position : interpolateScenePoint(previous.position, player.position, alpha)),
    distanceMetres: interpolateSceneValue(previous.distanceMetres, player.distanceMetres, alpha),
    velocity: simulationWorldPoint(velocity), facing, heading: bodyFollowsTravel ? bodyHeading({ facing, velocity: simulationWorldPoint(velocity), inTrick }) : facing };
}

// What he does for the ball has its own times: the latest that is known of it is the best.
const keeperPresentationAt = ({ keeperPresentation }, { keeperPresentation: latest }) => latest?.attempts ? { ...keeperPresentation, attempts: latest.attempts } : keeperPresentation;

// A blow that falls in the middle of this step takes him from that moment on.
const unsteadyAt = ({ duel }, before, time) => duel?.unsteady?.sinceTick * MATCH_SIM_DATA.clock.stepSeconds <= time ? duel.unsteady : before.duel?.unsteady;

const CHANGES_BALL = ['firstTouch', 'keeperClaim', 'keeperPunch', 'keeperPuntDrop', 'keeperDistribution', 'pass', 'shot', 'tackle', 'post', 'block', 'save'];

// A boot that is at the ball as a step begins has it from that very moment, which is also the one the frame before ends with.
const isNew = ({ time, type, fromId, toId }, { physicsTime, contacts }) => time > physicsTime
  || time === physicsTime && !contacts.some(known => known.time === time && known.type === type && known.fromId === fromId && known.toId === toId);

function sceneBall(previous, current, alpha) {
  const time = interpolateSceneValue(previous.physicsTime, current.physicsTime, alpha);
  const changed = current.contacts.some(event => CHANGES_BALL.includes(event.type) && event.time <= time && isNew(event, previous));
  const seen = alpha < 1 && !changed ? previous : current, observed = seen.ball;
  // The finger is down, and the stick held, from the start of the step that ends in `current`.
  return { ...observed, readied: current.ball.readied ?? observed.readied, course: current.ball.course && { ...current.ball.course, heading: simulationWorldHeading(current.ball.course.heading) },
    ...ballInPicture({ previous, current, seen }, time), touch: sceneTouchCue(previous, current, time), velocity: simulationWorldPoint(observed.velocity) };
}

// Where it is, how it turns and what it does to the net: one that has gone out only runs on for the picture.
function ballInPicture({ previous, current, seen }, time) {
  const exit = sampleBallExit(previous, current, time);
  return { position: exit?.position ?? sampleSceneBall(previous, current, time), spin: worldSpin(exit?.spin ?? sampleSceneSpin(current, seen, time)),
    exitOpacity: exit?.opacity ?? 1, netStrike: sampleNetStrike(current, time) };
}

// The axes of the match have the other handedness than those of the picture.
const worldSpin = spin => spin && { x: -spin.x, y: -spin.up, z: -spin.y };

function interpolateSceneValue(from, to, alpha) { return from + (to - from) * alpha; }
function interpolateScenePoint(from, to, alpha) {
  return { x: interpolateSceneValue(from.x, to.x, alpha), y: interpolateSceneValue(from.y, to.y, alpha) };
}
