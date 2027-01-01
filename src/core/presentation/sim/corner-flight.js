import { MathUtils, Quaternion, Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { frameClearOfButtons } from './frame-clear-of-buttons.js';
import { createWayRoundTheArea } from './way-round-the-area.js';

const settings = SIM_VIEW_DATA.cornerFlight, { portraitAspect } = SIM_VIEW_DATA.cornerCamera, { pitch } = MATCH_SIM_DATA, { lerp, smoothstep } = MathUtils, STRAIGHT = new Quaternion();

/* His own corner from either flag, while the ball is in the air. The way to the chosen camera would take the ball or his man out of the picture, and from the far
   flag turn it round, just when he has to time his header. So the camera stays on his side until somebody has touched the ball: it rises from behind the flag to
   where it has the goal, the ball and the man he controls before it. As long as he still controls the taker, as he does when the ball goes to nobody of his, it
   rises behind the taker instead. */
export function createCornerFlight() {
  const wayBack = createWayRoundTheArea();
  let flight = null;
  return {
    // It sets out from behind the ball.
    wait(frame, camera) { flight = startOfFlight(frame, camera); },
    clear() { flight = null; wayBack.clear(); },
    /* Takes the camera from where the chosen view has it, and says what is seen: the 'flight', or the 'return' from it. */
    follow(frame, control, view) {
      const { camera, broadcast, seconds } = view;
      if (flight) flight.seconds += seconds;
      if (!flight || isOver(flight, frame)) { flight = null; return wayBack.follow(camera, seconds) ? 'return' : ''; }
      fly(flight, frame, { man: frame.players.find(({ id }) => id === control.selectedId), view });
      // The way back begins wherever the flight ends, and the chosen camera is where it wants to be by then.
      broadcast.cut();
      wayBack.setOut(camera);
      return 'flight';
    },
  };
}

function fly(flight, { ball }, { man, view: { camera, aspect, seconds } }) {
  const framing = aspect < portraitAspect ? settings.portrait : settings.landscape, isTaker = man.id === flight.takerId;
  if (flight.leg?.isTaker !== isTaker) flight.leg = { isTaker, seconds: 0, from: flight.seen, offWanted: null, man: null };
  const { leg } = flight, place = isTaker ? flight.behindTaker : placeOverTheFlag(flight, framing);
  leg.seconds += seconds;
  camera.position.copy(leg.from.position).lerp(place, smoothstep(leg.seconds, 0, settings.moveSeconds));
  turnToPlay(leg, { camera, framing, wanted: frameClearOfButtons(camera.position, whatHeNeeds(flight, { ball, man, seconds }), { aspect, ...framing }) });
  flight.seen = seenBy(camera);
}

function startOfFlight({ players, ball: { restart: { takerId, position } } }, camera) {
  const { direction } = players.find(({ id }) => id === takerId), seen = seenBy(camera), { back, height } = settings.behindTaker;
  const behindTaker = new Vector3(0, 0, 1).applyQuaternion(seen.turn).setY(0).setLength(back).add(seen.position).setY(height);
  return { takerId, seconds: 0, goalLine: direction * pitch.length / 2, direction, side: Math.sign(position.y), behindTaker, seen, leg: null };
}

const seenBy = ({ position, quaternion, fov }) => ({ position: position.clone(), turn: quaternion.clone(), fov });

// A corner that is touched at once does not stop the camera halfway up.
function isOver({ seconds, takerId }, { phase, ball: { lastTouchId, restart } }) {
  const isPlayedOn = lastTouchId !== takerId || !!restart || phase !== 'playing';
  return seconds >= (isPlayedOn ? settings.moveSeconds : settings.longestSeconds);
}

const placeOverTheFlag = ({ goalLine, direction, side }, { back, height, aside }) => new Vector3(goalLine - direction * back, height, side * aside);

// Over the taker the ball flies away from the camera: with him and the area in the picture it is there as well, and the camera keeps still.
function whatHeNeeds({ goalLine, direction, leg }, { ball, man, seconds }) {
  const feet = manToWatch(leg, man, seconds), { areaFromLine, ballHeight } = settings.behindTaker;
  const goal = [-pitch.goalWidth / 2, pitch.goalWidth / 2].flatMap(z => [0, pitch.goalHeight].map(y => new Vector3(goalLine, y, z)));
  const play = leg.isTaker ? new Vector3(goalLine - direction * areaFromLine, ballHeight, 0) : new Vector3().copy(ball.position);
  return { must: [play, feet, feet.clone().setY(settings.manHeight)], wish: goal };
}

// The man may change while the ball is on its way, and the eye goes over to the next one.
function manToWatch(leg, { position }, seconds) {
  const place = new Vector3().copy(position);
  leg.man = leg.man?.lerp(place, 1 - Math.exp(-settings.turnsToManPerSecond * seconds)) ?? place;
  return leg.man.clone();
}

// What the picture was turned away from the wanted one fades, quickly at first: the ball is off at once, and the man may stand at the edge of that picture.
function turnToPlay(leg, { camera, framing, wanted }) {
  const { from } = leg, left = (1 - Math.min(1, leg.seconds / settings.turnSeconds)) ** 2;
  leg.offWanted ??= { turn: wanted.turn.clone().invert().multiply(from.turn), fov: from.fov - wanted.fov };
  camera.quaternion.copy(wanted.turn).multiply(STRAIGHT.clone().slerp(leg.offWanted.turn, left));
  camera.fov = Math.min(framing.fov.most, lerp(wanted.fov, wanted.fov + leg.offWanted.fov, left));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
