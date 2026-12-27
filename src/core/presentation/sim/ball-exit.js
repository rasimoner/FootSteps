import MATCH_SIM_DATA from '../../../data/match-sim.json';
import BALL_DATA from '../../../data/ball-physics.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ballOnWay, wayBetweenWalls } from '../../sim/ball-walls.js';
import { simulationWorldPoint } from './scene-frame.js';

const boards = SIM_VIEW_DATA.advertisingBoards, settings = SIM_VIEW_DATA.ballExit, { radius } = MATCH_SIM_DATA.ball, { length, width } = MATCH_SIM_DATA.pitch;

// A ball that has gone out is no longer moved by the match, which has laid it down for the restart: the picture lets it run on and fade.
export function sampleBallExit(previous, frame, time) {
  const ball = frame.ball, restart = ball.restart;
  if (!restart || restart.stage !== 'positioning' || ball.heldBy != null) return null;
  const event = frame.contacts.findLast(contact => contact.ballExit && contact.restartKind === restart.kind);
  if (!event || event.time < restart.sinceTick * MATCH_SIM_DATA.clock.stepSeconds - MATCH_SIM_DATA.clock.stepSeconds) return null;
  const age = time - event.time;
  if (age < 0) return approachExit(previous, event, time);
  if (age >= settings.seconds + settings.fadeInSeconds) return null;
  if (age >= settings.seconds) return { opacity: (age - settings.seconds) / settings.fadeInSeconds };
  const { position, height, spin } = ballOnWay(wayOut(event), age);
  return { position: simulationWorldPoint(position, height), spin, opacity: Math.min(1, (settings.seconds - age) / (settings.seconds - settings.fadeOutStart)) };
}

function approachExit(previous, event, time) {
  const span = event.time - previous.physicsTime;
  if (span <= 0) return null;
  const alpha = (time - previous.physicsTime) / span;
  const { position, height } = previous.ball;
  const x = position.x + (event.toPos.x - position.x) * alpha;
  const y = position.y + (event.toPos.y - position.y) * alpha;
  return { position: simulationWorldPoint({ x, y }, height + (event.ballExit.height - height) * alpha), opacity: 1 };
}

const waysOut = new WeakMap();

function wayOut(event) {
  if (!waysOut.has(event)) waysOut.set(event, wayBetweenWalls({ ...event.ballExit, position: event.toPos }, WALLS, settings.seconds));
  return waysOut.get(event);
}

/* The advertising boards throw it back as long as it is below their top and has not flown over them already. Farther out nobody follows
   it: somebody there stops it. */
const board = ({ along, line, half, normal }) => ({ ...BALL_DATA.boards, normal, beyond(ball) {
  const metres = -(ball.position.x * normal.x + ball.position.y * normal.y) - line + radius;
  return ball.height <= boards.height && Math.abs(ball.position[along]) <= half && metres < settings.boardDepthMetres ? metres : 0;
} });

const stop = ({ line, normal }) => ({ restitution: 0, friction: 0, normal, beyond: ({ position }) => -(position.x * normal.x + position.y * normal.y) - line });

const WALLS = [
  ...[-1, 1].map(end => board({ along: 'y', line: boards.goalLine, half: boards.goalLineLength / 2, normal: { x: -end, y: 0, up: 0 } })),
  board({ along: 'x', line: -boards.farTouchline, half: boards.touchlineLength / 2, normal: { x: 0, y: 1, up: 0 } }),
  ...[-1, 1].map(end => stop({ line: length / 2 + settings.unboardedRunout, normal: { x: -end, y: 0, up: 0 } })),
  ...[-1, 1].map(side => stop({ line: width / 2 + settings.unboardedRunout, normal: { x: 0, y: -side, up: 0 } })),
];
