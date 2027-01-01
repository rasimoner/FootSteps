import { MathUtils, Quaternion, Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { frameClearOfButtons } from './frame-clear-of-buttons.js';
import { createWayRoundTheArea } from './way-round-the-area.js';

const settings = SIM_VIEW_DATA.farCornerFlight, { portraitAspect } = SIM_VIEW_DATA.cornerCamera, { pitch } = MATCH_SIM_DATA, { lerp, smoothstep } = MathUtils, STRAIGHT = new Quaternion();

/* His own corner from the far flag, while the ball is in the air. Every chosen camera stands on the other side of the pitch, and the way there turns the picture
   round just when he has to time his header. So the camera stays on his side until somebody has touched the ball: it rises from behind the flag to where it has
   the goal, the ball and the man he controls before it, as the broadcast has them at a corner from the near flag. */
export function createFarCornerFlight() {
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
      fly(flight, frame, { control, view });
      // The way back begins wherever the flight ends, and the chosen camera is where it wants to be by then.
      broadcast.cut();
      wayBack.setOut(camera);
      return 'flight';
    },
  };
}

function fly(flight, frame, { control, view: { camera, aspect, seconds } }) {
  const framing = aspect < portraitAspect ? settings.portrait : settings.landscape;
  camera.position.copy(flight.from).lerp(placeOnHisSide(flight, framing), smoothstep(flight.seconds, 0, settings.moveSeconds));
  turnToPlay(flight, { camera, framing, wanted: frameClearOfButtons(camera.position, whatHeNeeds(flight, frame, { control, seconds }), { aspect, ...framing }) });
}

function startOfFlight({ players, ball: { restart: { takerId } } }, { position, quaternion, fov }) {
  const { direction } = players.find(({ id }) => id === takerId);
  return { takerId, seconds: 0, goalLine: direction * pitch.length / 2, direction, from: position.clone(), behindFlag: { turn: quaternion.clone(), fov }, offWanted: null, man: null };
}

// A corner that is touched at once does not stop the camera halfway up.
function isOver({ seconds, takerId }, { phase, ball: { lastTouchId, restart } }) {
  const isPlayedOn = lastTouchId !== takerId || !!restart || phase !== 'playing';
  return seconds >= (isPlayedOn ? settings.moveSeconds : settings.longestSeconds);
}

const placeOnHisSide = ({ goalLine, direction }, { back, height, aside }) => new Vector3(goalLine - direction * back, height, -aside);

function whatHeNeeds(flight, { players, ball }, { control, seconds }) {
  const feet = manToWatch(flight, players.find(({ id }) => id === control.selectedId), seconds), { goalLine } = flight;
  const goal = [-pitch.goalWidth / 2, pitch.goalWidth / 2].flatMap(z => [0, pitch.goalHeight].map(y => new Vector3(goalLine, y, z)));
  return { must: [new Vector3().copy(ball.position), feet, feet.clone().setY(settings.manHeight)], wish: goal };
}

// The man may change while the ball is on its way, and the eye goes over to the next one. Until he has one in the area it looks at the area.
function manToWatch(flight, man, seconds) {
  const place = man && man.id !== flight.takerId ? new Vector3().copy(man.position) : new Vector3(flight.goalLine - flight.direction * settings.areaFromLine, 0, 0);
  flight.man = flight.man?.lerp(place, 1 - Math.exp(-settings.turnsToManPerSecond * seconds)) ?? place;
  return flight.man.clone();
}

// What the waiting picture was turned away from the wanted one fades, quickly at first: the ball is off at once, and the man may stand at the edge of that picture.
function turnToPlay(flight, { camera, framing, wanted }) {
  const { behindFlag } = flight, left = (1 - Math.min(1, flight.seconds / settings.turnSeconds)) ** 2;
  flight.offWanted ??= { turn: wanted.turn.clone().invert().multiply(behindFlag.turn), fov: behindFlag.fov - wanted.fov };
  camera.quaternion.copy(wanted.turn).multiply(STRAIGHT.clone().slerp(flight.offWanted.turn, left));
  camera.fov = Math.min(framing.fov.most, lerp(wanted.fov, wanted.fov + flight.offWanted.fov, left));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
