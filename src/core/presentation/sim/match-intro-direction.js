import { MathUtils, Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const tune = SIM_VIEW_DATA.matchIntro;
const standard = ['tunnel', 'lineup', 'kickoff'];
const special = ['exterior', 'tunnel', 'handshake', 'lineup', 'kickoff'];

export function matchIntroKind(match) {
  if (match.competitionStage === 'final') return 'final';
  const derby = match.derby || [match.home, match.away].every(club => tune.derbyClubs.includes(club));
  return derby ? 'derby' : 'league';
}

export function matchIntroBeat(seconds, kind) {
  const plan = kind === 'league' ? standard : special;
  let time = Math.max(0, seconds);
  for (const name of plan) {
    if (time < tune.seconds[name]) return { name, progress: time / tune.seconds[name] };
    time -= tune.seconds[name];
  }
  return null;
}

// The opening's own time. A frame that stalls pauses it: the longest step is shorter than any beat, so none is missed.
export function introClock() {
  let seconds = 0, previous = null;
  return now => {
    if (previous != null) seconds += Math.min(now - previous, tune.longestStepMs) / 1000;
    previous = now;
    return seconds;
  };
}

export function introRosters(frame, { userHome, captain }) {
  const side = userHome ? 'user' : 'opponent';
  return { home: lineupFor(frame.players, side, captain), away: lineupFor(frame.players, userHome ? 'opponent' : 'user', captain) };
}

export function introLineupNumbers(players) {
  return players.toSorted((first, second) => Number(first.number) - Number(second.number));
}

function lineupFor(players, side, captain) {
  const available = players.filter(player => player.teamId === side);
  const leader = available.find(player => player.id === captain) ?? available.find(player => player.slot !== 'GK') ?? available[0];
  return leader ? [leader, ...available.filter(player => player !== leader)] : [];
}

export function introActors(teams, beat) {
  return [...poseLine(teams.home, -1, beat), ...poseLine(teams.away, 1, beat)];
}

function poseLine(players, side, beat) {
  return players.map((player, index) => poseIntroPlayer(player, { side, index, beat }));
}

function poseIntroPlayer(player, { side, index, beat }) {
  const { name, progress } = beat;
  if (name === 'kickoff') return player;
  if (name === 'tunnel') return tunnelActor(player, { side, index, progress });
  if (name === 'handshake' && index === 0) return captainActor(player, side);
  const { standingZ, innerGap, gap } = tune.lineup;
  const place = new Vector3(side * (innerGap + index * gap), 0, standingZ);
  return { ...player, position: place, heading: 0, velocity: new Vector3() };
}

function tunnelActor(player, { side, index, progress }) {
  const { queueSide, queueGap, start, walkDistance } = tune.entrance;
  const z = start + queueGap * index - walkDistance * progress;
  return { ...player, position: new Vector3(side * queueSide, 0, z), heading: Math.PI,
    velocity: new Vector3(0, 0, -walkDistance / tune.seconds.tunnel) };
}

function captainActor(player, side) {
  return { ...player, position: new Vector3(side * tune.lineup.handshakeGap, 0, tune.lineup.handshakeZ),
    heading: -side * Math.PI / 2, velocity: new Vector3(), introCaptain: true };
}

export function introCamera(beat, aspect) {
  const { camera } = tune;
  if (beat.name === 'tunnel') return tunnelCamera(beat.progress);
  if (beat.name === 'handshake') return handshakeCamera(aspect);
  const shot = camera[beat.name];
  const fov = aspect < 1 && shot.portraitFov ? shot.portraitFov : shot.fov;
  return { eye: new Vector3(shot.x - shot.sweep * beat.progress, shot.y, shot.z), look: new Vector3(shot.focusX ?? 0, shot.focusHeight ?? 1, shot.focusZ ?? 0), fov };
}

function tunnelCamera(progress) {
  const { tunnel } = tune.camera;
  const captain = tune.entrance.start - tune.entrance.walkDistance * progress;
  const rise = tunnel.rise * MathUtils.smoothstep(progress, 0, 1);
  return { eye: new Vector3(tunnel.side, tunnel.height + rise, captain + tunnel.behind),
    look: new Vector3(-tune.entrance.queueSide, tunnel.focusHeight, captain - tunnel.lead), fov: tunnel.fov };
}

function handshakeCamera(aspect) {
  const shot = tune.camera.handshake;
  return { eye: new Vector3(shot.x, shot.y, tune.lineup.handshakeZ + shot.z),
    look: new Vector3(0, shot.y * .71, tune.lineup.handshakeZ), fov: aspect < 1 ? shot.portraitFov : shot.fov };
}

export function introArrivalWalker(index, progress) {
  const { arrival } = tune, [x, start] = arrival.visitors[index];
  const pace = arrival.speed[index % arrival.speed.length];
  const seconds = progress * tune.seconds.exterior;
  const direction = x * arrival.inward;
  return { x: x - direction * seconds, z: start - pace * seconds,
    seconds: seconds * pace / arrival.clipSpeed + index * arrival.stagger,
    heading: Math.PI + Math.atan2(direction, pace), outfit: index % arrival.outfits };
}
