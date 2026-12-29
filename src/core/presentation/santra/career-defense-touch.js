import SANTRA_DATA from '../../../data/santra.json';

const { holdMilliseconds, callMilliseconds } = SANTRA_DATA.careerDefenseTouch;

export function combinedDefenseTouch(context, id, event) {
  return context.actions.compactDefense && context.layout === 'defense' && id === 'run' && event?.pointerId != null;
}

export function combinedDefenseHold(context, now) {
  const press = context.active.get('run');
  if (!press?.defenseCombo || now - press.start < holdMilliseconds) return null;
  const { x, y } = context.pad;
  const directed = Math.hypot(x, y) > SANTRA_DATA.stick.deadZone;
  return { action: directed ? null : 'press', run: directed };
}

export function quickDefensePoke(press, now) {
  return now - press.start < holdMilliseconds ? { action:'tackle', footOnly:true } : null;
}

/* A tap on the button gives the player another man; held, it sends a team-mate to the ball for as long as it is down, and coming up then changes
   nothing. */
export const hasCalledSecondMan = ({ career, layout }, press, now) => career && layout === 'defense' && now - press.start >= callMilliseconds;

export function secondManCall(context, now) {
  const press = context.active.get('pass');
  return press && hasCalledSecondMan(context, press, now) ? { help: true } : null;
}
