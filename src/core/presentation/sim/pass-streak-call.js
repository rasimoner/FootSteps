import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { passesInARow } from '../../match/pass-streak.js';

const { saidAt } = SIM_VIEW_DATA.atmosphere.passing;

/* Tells the player how long his team has kept the ball going from man to man, each time it gets worth telling. */
export function createPassStreakCall(say) {
  let known = 0;
  return {
    draw(_, { simulation, team }) {
      const passes = passesInARow(simulation, team);
      if (passes > known && saidAt.includes(passes)) say(`${passes} pas üst üste`);
      known = passes;
    },
    clear() { known = 0; },
  };
}
