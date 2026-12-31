import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';

const { spots, short, starts, markedGoalSideMetres } = AERIAL.cross, HALF_LENGTH = MATCH_SIM_DATA.pitch.length / 2;

export const CROSS_SPOTS = Object.keys(spots);

/* The places that a ball into the area is headed from: at the near post, before the goal and at the far post. `side` is the one it comes from, `direction`
   the way the attacking team plays. */
export const crossSpot = (name, { direction, side }) => placeOf(spots[name], { direction, side });

// Where a man offers himself for a short corner: as near to the ball as nobody of the others may come.
export const shortCornerPlace = ({ direction, side }) => placeOf(short, { direction, side });

// Where the man who is to head it there begins his run.
export const runBegins = (name, { direction, side }) => placeOf(starts[name], { direction, side });

// Where a defender stands who keeps with the man at `place`: between him and the middle of the goal.
export function goalSide(place, { direction }) {
  const goal = { x: direction * HALF_LENGTH, y: 0 }, share = markedGoalSideMetres / pointDistance(place, goal);
  return { x: place.x + (goal.x - place.x) * share, y: place.y + (goal.y - place.y) * share };
}

const placeOf = ({ goalMetres, aside }, { direction, side }) => ({ x: direction * (HALF_LENGTH - goalMetres), y: side * aside });
