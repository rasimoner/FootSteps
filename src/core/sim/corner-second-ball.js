import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';

const { attackerMetres, defenderMetres, aside } = AERIAL.cross.outsideArea, HALF_LENGTH = MATCH_SIM_DATA.pitch.length / 2;

/* One man of each team waits outside the area at a corner for a ball that is headed away: the crowd before the goal gets thinner by them, and the ball is
   not lost each time that it comes out. */
export const placesOutsideArea = way => ({ attacker: outsideArea(attackerMetres, way), defender: outsideArea(defenderMetres, way) });

const outsideArea = (goalMetres, { direction, side }) => ({ x: direction * (HALF_LENGTH - goalMetres), y: side * aside });
