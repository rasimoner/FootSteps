import PLAYER_DEFENCE from '../../../data/player-defence.json';
import { defendingOf } from '../../match/won-balls.js';

const WORDS = { standing: 'Temiz aldın!', sliding: 'Kayarak aldın!', interception: 'Pası kestin!' }, { saidFrom } = PLAYER_DEFENCE.wonInARow;

/* Tells the player that he has won the ball cleanly the moment his man does, and how many he has won one after the other without a foot put in for
   nothing or a foul in between. */
export function createWonBallCall(say) {
  let match = null, seen = 0, inARow = 0;
  function answer(event, sameStep, manId) {
    const won = defendingOf(event, manId);
    if (!won) return;
    const isClean = won !== 'lost' && !sameStep.some(other => defendingOf(other, manId) === 'lost');
    inARow = isClean ? inARow + 1 : 0;
    if (isClean) say(inARow >= saidFrom ? `${inARow} temiz top üst üste!` : WORDS[won]);
  }
  return {
    draw(_, { simulation, selectedId }) {
      const { events } = simulation;
      if (match !== simulation || seen > events.length) { match = simulation; seen = events.length; inARow = 0; }
      const fresh = events.slice(seen);
      seen = events.length;
      for (const event of fresh) answer(event, fresh.filter(({ tick }) => tick === event.tick), selectedId);
    },
    clear() {},
  };
}
