import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { menBeatenInARow } from '../../match/beaten-men.js';

const { saidFrom } = SIM_VIEW_DATA.atmosphere.dribbling;

/* Tells the player that his move has worked the moment the other one puts his weight on the wrong foot, and how many men he has left behind
   in this attack. */
export function createBeatenMenCall(say) {
  let known = 0, sentAt = -1;
  return {
    draw(_, { simulation, team }) {
      const men = menBeatenInARow(simulation, team), lastSent = lastSentWrongWay(simulation, team);
      if (lastSent > sentAt) say('Ters ayak!');
      if (men > known && men >= saidFrom) say(`${men} adam geçildi!`);
      known = men;
      sentAt = Math.max(sentAt, lastSent);
    },
    clear() { known = 0; },
  };
}

// The moment the last of the other team lost his footing to a feint, -1 while nobody is on the wrong foot.
function lastSentWrongWay({ teams }, team) {
  const opponents = teams.filter(({ id }) => id !== team.id).flatMap(({ players }) => players);
  return Math.max(-1, ...opponents.map(({ duel: { unsteady } }) => unsteady?.kind === 'wrongFooted' ? unsteady.sinceTick : -1));
}
