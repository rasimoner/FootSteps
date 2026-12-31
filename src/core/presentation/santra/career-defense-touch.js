import SANTRA_DATA from '../../../data/santra.json';

const { holdMilliseconds } = SANTRA_DATA.careerDefenseTouch;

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
  return now - press.start < holdMilliseconds ? { action:'tackle', footOnly:true, secondsAgo:(now - press.start) / 1000 } : null;
}
