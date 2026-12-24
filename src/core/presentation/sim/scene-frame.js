import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sampleSceneBall } from './ball-sample.js';
import { sampleBallExit } from './ball-exit.js';
import { sceneStrikeCue } from './scene-strike-cue.js';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';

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
      carrying: player.id === current.ball.ownerId && player.id !== current.ball.keeperPunt?.keeperId })),
    ball: sceneBall(previous, current, alpha), contacts: current.contacts };
}

// Career mode owns its goal celebration director even during ordinary play.
export function careerScenePicture(frame, show) {
  return { ...(show?.frame ?? frame), goalScene: true, goalCelebrationActive: !!show };
}

// No player runs this far between two frames, so a jump this large is a relocation and must not be drawn as a slide.
function isRelocation(from, to) { return Math.hypot(to.x - from.x, to.y - from.y) > SIM_VIEW_DATA.relocationMetres; }

function scenePlayer(player, previous = player, { alpha, cut, carrying, strike, time }) {
  const turn = Math.atan2(Math.sin(player.heading - previous.heading), Math.cos(player.heading - previous.heading));
  const observed = alpha < 1 ? previous : player;
  const velocity = interpolateScenePoint(previous.velocity, player.velocity, alpha);
  const heading = previous.heading + turn * alpha;
  const bodyFollowsTravel = carrying || observed.motionMode === 'manualSteering';
  // Keep the pre-contact pose until the interpolated clock reaches the recorded tackle.
  return { ...player, strike, relocated: cut, duel: observed.duel, keeper: observed.keeper, keeperPresentation: observed.keeperPresentation,
    position: simulationWorldPoint(isRelocation(previous.position, player.position) ? player.position : interpolateScenePoint(previous.position, player.position, alpha)),
    velocity: simulationWorldPoint(velocity), heading: simulationWorldHeading(bodyFollowsTravel ? bodyHeadingAlongPath(heading, velocity, strikeOpening(strike, time)) : heading) };
}

// A cut can turn travel before the simulation heading catches up. Keep the rig from running sideways.
function bodyHeadingAlongPath(heading, velocity, opening) {
  const settings = SIM_VIEW_DATA.carrierBody;
  if (Math.hypot(velocity.x, velocity.y) < settings.minimumSpeed) return heading;
  const path = Math.atan2(velocity.y, velocity.x), gap = Math.atan2(Math.sin(heading - path), Math.cos(heading - path));
  const limit = settings.maximumRadians + (Math.PI - settings.maximumRadians) * opening;
  return path + Math.max(-limit, Math.min(limit, gap));
}

// A striker opens his body to the target off his running line; the picture lets it go with the wind-up.
function strikeOpening(strike, time) {
  return strike ? Math.min(1, (time - strike.beganAt) / STRIKE_VIEW.headingBlendSeconds) : 0;
}

function sceneBall(previous, current, alpha) {
  const time = interpolateSceneValue(previous.physicsTime, current.physicsTime, alpha);
  const changed = current.contacts.some(event => ['firstTouch', 'keeperClaim', 'keeperPunch', 'keeperPuntDrop', 'keeperDistribution', 'pass', 'shot', 'tackle'].includes(event.type)
    && event.time > previous.physicsTime && event.time <= time);
  const observed = alpha < 1 && !changed ? previous.ball : current.ball;
  const exit = sampleBallExit(previous, current, time);
  return { ...observed, position: exit?.position ?? sampleSceneBall(previous, current, time),
    exitOpacity: exit?.opacity ?? 1, velocity: simulationWorldPoint(observed.velocity) };
}

function interpolateSceneValue(from, to, alpha) { return from + (to - from) * alpha; }
function interpolateScenePoint(from, to, alpha) {
  return { x: interpolateSceneValue(from.x, to.x, alpha), y: interpolateSceneValue(from.y, to.y, alpha) };
}
