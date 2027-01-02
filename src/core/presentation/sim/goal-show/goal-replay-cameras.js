import { Vector3 } from 'three';
import GOAL_SHOW from '../../../../data/goal-show.json';
import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import { isBehindGoalFrame, isBehindMan, isInPicture } from './sight-lines.js';

const { replay: { camera: tune }, camera: { inside }, bodies } = GOAL_SHOW, LINE = MATCH_SIM_DATA.pitch.length / 2;

/* Where a shot of a replay is seen from: a view that suits the kind of goal and in which neither the ball nor the scorer is behind another
   man, a post or the bar. `cast` says who is who, the `keys` of everybody, the `scorer` and the `end` of the pitch he scored at, and how
   wide the picture is. There are some hundred places to try: a few of them at a time, while something else is on. */
export function searchShotPlace(shot, kind, cast) { return new ShotPlaceSearch(shot, kind, cast); }

class ShotPlaceSearch {
  constructor(shot, kind, cast) {
    const pictures = picturesOf(shot, cast);
    Object.assign(this, { shot, cast, pictures, waiting: PLACES[shot.name]({ shot, kind, cast, pictures }).filter(isOnPitch), best: null });
    if (shot.name === 'net') this.nearestFirst();
  }

  // From far away the ball in the net is only a dot: such a place has to make up for it by what else is to be seen.
  nearestFirst() {
    const { ball } = this.pictures.at(-1);
    for (const place of this.waiting) place.missed = Math.max(0, ball.distanceTo(place.eye) - tune.net.nearMetres) * tune.missed.perMetre;
    this.waiting.sort((one, other) => one.missed - other.missed);
  }

  searchOn(tries = tune.triesPerPicture) {
    for (let tried = 0; tried < tries && this.waiting.length; tried++) this.tryPlace(this.waiting.shift());
  }

  tryPlace(place) {
    const missed = this.missedFrom(place, this.best?.missed ?? Infinity);
    if (!this.best || missed < this.best.missed) this.best = { ...place, missed };
    if (this.best.missed <= (this.waiting[0]?.missed ?? 0)) this.waiting = [];
  }

  // How much of it is not to be seen from there. From `most` on it does not matter any more.
  missedFrom(place, most) {
    let missed = place.missed ?? 0;
    for (const picture of this.pictures) {
      missed += missedIn(picture, viewFrom(place, { shot: this.shot, ...picture, aspect: this.cast.aspect }), this.cast.aspect);
      if (missed >= most) break;
    }
    return missed;
  }

  // The best place so far. Whoever wants to see it before there was time to look for one waits for a few more tries only.
  get place() {
    if (!this.best) this.searchOn(tune.triesAtOnce);
    return this.best;
  }
}

// The camera of a shot at one moment of it.
export function shotCameraAt(place, { shot, cast, time }) {
  return viewFrom(place, { shot, time, aspect: cast.aspect, target: TARGETS[shot.name]({ shot, cast, time }), lastTarget: TARGETS[shot.name]({ shot, cast, time: shot.to }) });
}

/* Only the strike is so close that it goes along with the man; the others glide past what they show, by `glides` metres from one end of
   the shot to the other. */
function viewFrom({ eye, lookHeight, lift, fov, pictureMetres, follows = 0, glides = 0 }, { shot, time, aspect, target, lastTarget }) {
  const position = new Vector3(eye.x, eye.y, eye.z), across = new Vector3(eye.z - lastTarget.z, 0, lastTarget.x - eye.x).normalize(), share = (time - shot.from) / (shot.to - shot.from);
  position.addScaledVector(target.clone().sub(lastTarget).setY(0), follows).addScaledVector(across, glides * (share - 1 / 2));
  const look = new Vector3(target.x, lookHeight + target.y * lift, target.z), ofScreen = aspect < tune.tallAspect ? 1 : 0;
  return { position, look, fov: lensFor(position.distanceTo(look), { widest: fov[ofScreen], pictureMetres: pictureMetres?.[ofScreen] }) };
}

// A corner kick is taken far from everybody: the camera looks at it through a longer lens, so that nothing it shows is smaller than `pictureMetres` allows.
function lensFor(metres, { widest, pictureMetres = Infinity }) {
  return Math.min(widest, 2 * Math.atan2(pictureMetres / 2, metres) * 180 / Math.PI);
}

// What each of them looks at. A kick sends the ball off within a moment: the camera turns after it as a man would turn it.
const TARGETS = {
  build: ({ shot, time }) => aroundTime(shot, time, tune.build.turnSeconds),
  strike({ shot, cast, time }) {
    const ball = shot.reel.ballAt(time), man = shot.reel.posOf(cast.scorer, time) ?? ball.clone().setY(0), towards = ball.clone().sub(man).setY(0);
    return man.addScaledVector(towards.clampLength(0, tune.strike.ballWithinMetres), 1 / 2).setY(ball.y);
  },
  net: ({ shot, cast, time }) => aroundTime(shot, time, tune.net.turnSeconds).lerp(shot.reel.ballAt(shot.to), 1 - tune.net.follows[cast.aspect < tune.tallAspect ? 1 : 0]),
};

function aroundTime(shot, time, seconds) {
  const { turnSteps } = tune, sum = new Vector3();
  for (let step = -turnSteps; step <= turnSteps; step++) sum.add(shot.reel.ballAt(Math.max(shot.from, Math.min(shot.to, time + seconds * step / turnSteps))));
  return sum.divideScalar(2 * turnSteps + 1);
}

// Who and what is where at moments of it. The scorer himself is not in the way of the ball he plays, only of one that is on its way into the net.
function picturesOf(shot, cast) {
  const last = tune.checksPerShot - 1, moments = Array.from({ length: last + 1 }, (_, index) => shot.from + (shot.to - shot.from) * index / last), lastTarget = TARGETS[shot.name]({ shot, cast, time: shot.to });
  return moments.map(time => {
    const men = cast.keys.map(key => ({ key, place: shot.reel.posOf(key, time) })).filter(({ place }) => place).map(({ key, place: { x, z } }) => ({ key, x, z, height: bodies.height }));
    const others = men.filter(({ key }) => key !== cast.scorer), scorer = men.find(({ key }) => key === cast.scorer), ball = shot.reel.ballAt(time);
    return { time, ball, others, beforeBall: shot.name === 'net' ? men : others, scorer, isBallDue: isBallDue(shot, { ball, scorer }), isPortrait: shot.name === 'strike', isWide: shot.name === 'build', target: TARGETS[shot.name]({ shot, cast, time }), lastTarget };
  });
}

// One that comes to him through the air may fly into the picture of the strike.
const isBallDue = ({ name }, { ball, scorer }) => name !== 'strike' || !scorer || Math.hypot(ball.x - scorer.x, ball.y - bodies.hipsHeight, ball.z - scorer.z) < tune.strike.ballDueMetres;

/* A tall picture is too narrow for a ball that crosses it: there the way the ball goes is looked along, from behind the one who plays it or
   the one who gets it. */
const PLACES = {
  build({ pictures, cast }) {
    const [{ ball: from }, { ball: to }] = [pictures[0], pictures.at(-1)], middle = from.clone().lerp(to, 1 / 2), isTall = cast.aspect < tune.tallAspect, { lookHeight, lift, fov, pictureMetres, glides } = tune.build;
    const { azimuths, distances, heights } = isTall ? tune.build.tall : tune.build, straight = isTall ? bearingTo(from, to) : bearingOfGoal(middle, cast), nearest = isTall ? from.distanceTo(to) / 2 : 0;
    return glides.flatMap(glide => heights.flatMap(height => distances.flatMap(distance => azimuths.map(azimuth => ({ eye: placeAround(middle, { bearing: straight + azimuth, distance: nearest + distance, height }), lookHeight, lift, fov, pictureMetres, glides: glide })))));
  },
  strike({ kind, pictures, cast }) {
    const { kinds, distances, higherMetres, fov, follows } = tune.strike, { azimuths, height, farther = 0, lookHeight, lift = 0 } = kinds[kind], { lastTarget: centre } = pictures[0], straight = bearingOfGoal(centre, cast);
    return higherMetres.flatMap(higher => distances.flatMap(distance => azimuths.map(azimuth => ({ eye: placeAround(centre, { bearing: straight + azimuth, distance: distance + farther, height: height + higher }), lookHeight, lift, fov, follows }))));
  },
  net({ kind, pictures, cast }) {
    const { back, kinds, otherwise, glides, lookHeight, lift, fov } = tune.net, z = behindNet(pictures, cast);
    return [kinds[kind], otherwise].flatMap(({ heights, asides }) => glides.flatMap(glide => heights.flatMap(height => asides.map(aside => ({ eye: { x: cast.end * (LINE + back), y: height, z: z + aside }, lookHeight, lift, fov, glides: glide })))));
  },
};

// Where the ball would come out behind the net: from there it is seen to come straight on.
function behindNet(pictures, { end }) {
  const [{ ball: from }, { ball: to }] = [pictures[0], pictures.at(-1)], run = end * (to.x - from.x), beyond = LINE + tune.net.back - end * to.x;
  return to.z + (run > 0 ? (to.z - from.z) / run * beyond : 0);
}

const bearingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

const bearingOfGoal = (place, { end }) => bearingTo(place, { x: end * LINE, z: 0 });

const placeAround = ({ x, z }, { bearing, distance, height }) => ({ x: x + Math.sin(bearing) * distance, y: height, z: z + Math.cos(bearing) * distance });

const isOnPitch = ({ eye }) => Math.abs(eye.x) <= inside.x && Math.abs(eye.z) <= inside.z;

/* How bad a picture is: a man before the ball or the scorer, or one who stands at the camera, spoils it; worse than a ball that has left
   it, and much worse than a post that is passed or a scorer who strikes it with his head cut off. */
function missedIn(picture, view, aspect) {
  const { ball, scorer } = picture, points = scorer && isInPicture(view, { ...scorer, y: bodies.hipsHeight }, aspect) ? bodies.scorerHeights.map(height => ({ x: scorer.x, y: height, z: scorer.z })) : [];
  if (isSpoiled(picture, view.position, points)) return 1;
  if (picture.isBallDue && !isInPicture(view, ball, aspect)) return tune.missed.outside;
  if (picture.isPortrait && scorer && !isInPicture(view, { ...scorer, y: bodies.height + tune.marginMetres }, aspect)) return tune.missed.headless;
  return hardToSee(picture, view.position, [ball, ...points]);
}

// Neither a post that is passed nor a stand behind the ball takes it out of the picture, but both make it harder to see.
function hardToSee({ ball, isWide }, eye, points) {
  if (points.some(point => isBehindGoalFrame(eye, point, tune.marginMetres))) return tune.missed.behindFrame;
  return isWide && isBeforeStand(eye, ball) ? tune.missed.beforeStand : 0;
}

// Before all the colours of a stand a ball that is far away is lost, over the grass it is not: how far the line of sight gets until it is on the ground.
function isBeforeStand(eye, { x, y, z }) {
  const reach = eye.y / (eye.y - y);
  return reach < 0 || !isOnPitch({ eye: { x: eye.x + (x - eye.x) * reach, z: eye.z + (z - eye.z) * reach } });
}

function isSpoiled({ ball, others, beforeBall }, eye, points) {
  const margin = tune.marginMetres;
  return others.some(({ x, z }) => Math.hypot(x - eye.x, z - eye.z) < tune.nearMetres) || isBehindMan(eye, ball, { men: beforeBall, margin })
    || points.some(point => isBehindMan(eye, point, { men: others, margin }));
}
