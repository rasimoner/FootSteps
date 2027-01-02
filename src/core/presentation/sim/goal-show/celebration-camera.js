import { Vector3 } from 'three';
import GOAL_SHOW from '../../../../data/goal-show.json';
import { isBehindNet, isHidden } from './sight-lines.js';

const { camera: tune, bodies, acts } = GOAL_SHOW;

/* The camera of a celebration: close to the scorer, going along with him, from where nobody and nothing comes between the two for as long
   as he is to be seen. Every place is tried on the pitch as it is going to be, a few of them while the goal itself is still on. */
export function createCelebrationCamera(aspect) { return new CelebrationCamera(aspect); }

class CelebrationCamera {
  constructor(aspect) { Object.assign(this, { aspect, place: null, waiting: [], fallback: null, take: null, kept: null }); }

  /* What is to be seen: `take` says from when until when he is, when he begins and with what. The place there is stays if it is good for
     that as well. */
  plan(take, stage) {
    const last = this.place, turned = last && Math.cos(last.azimuth - bearingOf(stage.way)) < Math.cos(tune.keepsWithinRadians);
    Object.assign(this, { take, waiting: placesAround(stage), fallback: null, since: take.from });
    if (last && !turned) this.waiting.unshift(last);
    this.kept = last;
  }

  get isReady() { return this.waiting.length === 0; }

  // Tries a few places more; the first one from where he is always seen, however he leans, is taken.
  searchOn(stage, tries = tune.candidatesPerPicture) {
    for (let tried = 0; tried < tries && this.waiting.length; tried++) this.tryPlace(stage, this.waiting.shift());
  }

  tryPlace(stage, place) {
    const { upright, leaning } = sharesSeen(stage, { place, take: this.take }), { fallback } = this;
    if (upright === 1 && (leaning === 1 || place === this.kept)) { Object.assign(this, { place, waiting: [] }); return; }
    if (!fallback || upright > fallback.upright || upright === fallback.upright && leaning > fallback.leaning) this.fallback = { place, upright, leaning };
    if (!this.waiting.length) this.place = this.fallback.place;
  }

  // Where it is now. Whatever was not foreseen does not come before him: then it is another place from where he can be seen.
  shot(stage) {
    this.searchOn(stage, this.place ? 0 : Infinity);
    if (!isSeen(stage, eyeAt(stage, this.place, this.since))) this.place = this.otherPlace(stage) ?? this.place;
    this.clearTheWay(stage);
    const eye = eyeAt(stage, this.place, this.since), { x, z } = stage.scorer;
    return { position: new Vector3(eye.x, eye.y, eye.z), look: new Vector3(x, lookHeight(stage), z), fov: this.aspect < tune.tallAspect ? tune.tallFov : tune.wideFov };
  }

  // One cut is enough: of the places from where he is seen now it is the one from where he will be seen for longest.
  otherPlace(stage) {
    const take = { ...this.take, from: stage.time }, open = placesAround(stage).filter(place => isSeen(stage, eyeAt(stage, place, this.since))).slice(0, tune.othersCompared);
    const shares = open.map(place => sharesSeen(stage, { place, take }).upright);
    return open[shares.indexOf(Math.max(...shares))];
  }

  /* Everybody leaves the way between the two as soon as it is known where the camera will be. Until then it is the best place so far: what
     was foreseen for it only comes true if they do. */
  clearTheWay(stage) {
    const { since } = this, place = this.place ?? this.fallback?.place;
    if (place) stage.look(now => eyeAt(now, place, since));
  }
}

function placesAround({ way, kind }) {
  const straight = bearingOf(way), sides = acts[kind].seenFromSide ? tune.azimuths.toReversed() : tune.azimuths, at = (distance, height) => sides.map(azimuth => ({ azimuth: straight + azimuth, distance, height }));
  return [...tune.heights.flatMap(height => tune.distances.flatMap(distance => at(distance, height))), ...at(tune.steepLook.distance, tune.steepLook.height)];
}

const bearingOf = ({ x, z }) => Math.atan2(x, z);

// It goes along with him, and slowly nearer.
function eyeAt({ scorer, time }, { azimuth, distance, height }, since) {
  const near = distance - tune.pushIn * Math.max(0, Math.min(1, (time - since) / tune.pushInSeconds));
  return { x: scorer.x + Math.sin(azimuth) * near, y: height, z: scorer.z + Math.cos(azimuth) * near };
}

const kneesShare = ({ scorer }) => scorer.gesture?.onKnees ?? 0;

const lookHeight = stage => tune.lookHeight - bodies.kneelsMetres * kneesShare(stage) / 2;

/* In how much of the time he is to be seen he really is, from a place, if all goes on as it will: as long as he stands upright, and with his
   head as far from his feet as it is when he brakes or has just struck the ball. The very moment of the cut is one of those looked at. */
function sharesSeen(stage, { place, take }) {
  const ahead = stage.foresee(), { from, actsAt, until, kind } = take, seconds = tune.checksEverySeconds;
  const seen = { upright: 0, leaning: 0 };
  let checks = 0;
  ahead.look(now => eyeAt(now, place, from));
  const before = Math.max(0, Math.floor((from - ahead.time) / seconds));
  for (let check = -before, time = from - before * seconds; time < until; check++, time = from + check * seconds) {
    if (time >= actsAt && ahead.actsAt == null) ahead.celebrate(kind);
    ahead.advance(Math.max(time, ahead.time));
    if (check < 0) continue;
    const eye = eyeAt(ahead, place, from);
    checks++;
    seen.upright += isSeen(ahead, eye, tune.marginMetres);
    seen.leaning += isSeen(ahead, eye, tune.leaningMetres);
  }
  return checks ? { upright: seen.upright / checks, leaning: seen.leaning / checks } : { upright: 1, leaning: 1 };
}

function isSeen(stage, eye, margin = 0) {
  if (Math.abs(eye.x) > tune.inside.x || Math.abs(eye.z) > tune.inside.z) return false;
  const men = stage.walkers.filter(walker => walker !== stage.scorer).map(walker => ({ x: walker.x, z: walker.z, height: stage.isLow(walker) ? bodies.lyingHeight : bodies.height }));
  if (men.some(({ x, z }) => Math.hypot(x - eye.x, z - eye.z) < tune.nearMetres)) return false;
  return bodies.scorerHeights.every(height => {
    const point = { x: stage.scorer.x, y: height - bodies.kneelsMetres * kneesShare(stage), z: stage.scorer.z };
    return !isHidden(eye, point, { men, margin }) && !isBehindNet(eye, point);
  });
}
