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
export const hasCalledSecondMan = (press, now) => now - press.start >= callMilliseconds;

export function secondManCall({ career, layout, active }, now, press = active.get('pass')) {
  return career && layout === 'defense' && press && hasCalledSecondMan(press, now) ? { help: true } : null;
}
