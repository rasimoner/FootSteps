import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sampleSceneBall } from './ball-sample.js';
import { simulationWorldPoint } from './scene-frame.js';

/* The next touch with the boot that the motor has already made and the picture has not reached yet: who touches the
   ball, when and where. The boot can then be on its way instead of appearing at the ball. */
export function sceneTouchCue(previous, current, time) {
  const [next] = [carryTouch(current.ball.carry), ...current.contacts.map(receivingTouch), ...current.contacts.map(winningTackle)]
    .filter(touch => touch && touch.time > time && touch.time <= current.physicsTime)
    .sort((left, right) => left.time - right.time);
  return next ? { ...next, position: sampleSceneBall(previous, current, next.time) } : comingTouch(current);
}

// The other team's man is on his way to the ball, and the motor says already where his boot will meet it.
function comingTouch({ ball: { taking, height } }) {
  return taking ? { playerId: taking.playerId, time: taking.time, position: simulationWorldPoint(taking.position, height) } : null;
}

function carryTouch(carry) {
  if (carry?.touchTick == null || carry.skill?.kind === 'juggle') return null;
  return { playerId: carry.playerId, time: carry.touchTick * MATCH_SIM_DATA.clock.stepSeconds };
}

function receivingTouch({ type, toId, time, height }) {
  return type === 'firstTouch' && height < SIM_VIEW_DATA.pose.chestControlHeight ? { playerId: toId, time } : null;
}

const winningTackle = ({ type, kind, contact, fromId, time }) => type === 'tackle' && kind === 'standing' && contact === 'ball' ? { playerId: fromId, time } : null;
