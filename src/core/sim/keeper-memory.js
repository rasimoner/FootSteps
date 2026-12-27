import SAVES from '../../data/match-sim-keeper-saves.json';

const { memory: settings } = SAVES;

/* A keeper remembers where a man has aimed at him in this match. After the same corner time and again he waits for it: he is there
   sooner when it comes once more, and later when the man has thought of something else. */
export function expectationSeconds({ events }, { fromId, corner }) {
  const corners = events.filter(event => event.fromId === fromId && event.keeper?.corner).map(({ keeper }) => keeper.corner).slice(-settings.shots);
  if (corners.length < settings.shots || corners.some(earlier => earlier !== corners[0])) return 0;
  return corner === corners[0] ? -settings.soonerSeconds : settings.laterSeconds;
}

// Which corner a shot goes to, seen from the goal, so that it is the same one after the teams have changed ends; none down the middle.
export function cornerOf({ y }, fieldSide) {
  if (Math.abs(y) < settings.cornerFromMetres) return null;
  return y * fieldSide > 0 ? 'left' : 'right';
}
